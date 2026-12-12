/** Offline S7 proxy only. Run at repo root: node --import tsx scripts/solo-eval.ts train */
import { fork, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { newGame, hiddenPossible } from '../packages/content/src/game';
import { mulberry } from '../packages/content/src/randomPlay';
import { SK_S7 } from '../packages/content/src/scenarios/skFree';
import { hexesWhere } from '../packages/content/src/scenarios/areas';
import { redactState } from '../packages/rules/src/sk1/known';
import { controlState } from '../packages/rules/src/sk1/scenario';
import { chooseCandidate } from '../apps/web/src/ai/candidates';

const los = process.env.SOLO_LOS === 'pixel' ? 'pixel' : 'grid';
const namespace = los === 'pixel' ? 'solo-pixel-v1/' : 'solo-v1/';
const budget = { steps: 6000, msPerPick: 250, msPerMatch: 30000, rngPerPick: 4096 };
const goals = hexesWhere('z', { rows: ['H', 'R'], terrain: 'building-stone' });
const digest = (label: string) => createHash('sha256').update(label).digest('hex');
type Job = { seed: string; ge: number; am: number };
type Result = {
  status: 'finished' | 'timeout' | 'stall' | 'illegal' | 'error';
  steps: number;
  winner?: string | null;
  amControl?: number;
  side?: string;
  detail?: string;
  hash?: string;
};
type Pick = typeof chooseCandidate;

function play(job: Job, pick: Pick = chooseCandidate): Result {
  let steps = 0,
    side = '';
  try {
    if (hiddenPossible(SK_S7)) throw Error('S7 now allows hidden pieces; audit before continuing');
    const game = newGame(SK_S7, digest('dice/' + job.seed), { los });
    const { engine } = game;
    const history = createHash('sha256');
    let state = game.state;
    const clocks = { ge: 0, am: 0 };
    while (!state.result) {
      if (steps >= budget.steps) return { status: 'stall', steps, side };
      const d = engine.currentDecision(state);
      if (!d || (d.owner !== 'am' && d.owner !== 'ge'))
        return { status: 'stall', steps, detail: 'missing decision' };
      const actor = d.owner;
      side = actor;
      const view = redactState(engine, state, actor);
      const legal = engine.legalActions(view, actor);
      if (!legal.length) return { status: 'stall', steps, side, detail: d.kind };
      // Common random numbers by side + decision ordinal. Never expose the dice stream or original state.
      const random = mulberry(
        parseInt(
          digest('choices/' + job.seed + '/' + actor + '/' + clocks[actor]++).slice(0, 8),
          16,
        ),
      );
      let calls = 0;
      const options = structuredClone(legal);
      const context = {
        side: actor,
        phase: view.phase,
        goals: goals.slice(),
        pieces: structuredClone(view.pieces),
      };
      const start = performance.now();
      const action = pick(
        job[actor],
        options,
        () => {
          if (++calls > budget.rngPerPick) throw Error('draw limit');
          return random();
        },
        context,
      );
      if (performance.now() - start > budget.msPerPick || calls > budget.rngPerPick)
        return { status: 'timeout', steps, side };
      const index = options.indexOf(action);
      if (index < 0 || !isDeepStrictEqual(action, legal[index]))
        return { status: 'illegal', steps, side };
      history.update(JSON.stringify(action) + '\n');
      state = engine.submit(state, legal[index]!).state;
      steps++;
    }
    const ctl = controlState(engine.env(state));
    return {
      status: 'finished',
      steps,
      winner: state.result.winner,
      amControl: goals.filter((h) => ctl.hexes[h] === 'am').length,
      hash: history.digest('hex'),
    };
  } catch (e) {
    return {
      status: e instanceof Error && e.message === 'draw limit' ? 'timeout' : 'error',
      steps,
      side,
      detail: String(e),
    };
  }
}

// A wall-clock watchdog runs outside the policy process so a synchronous loop cannot block it.
let child: ChildProcess | undefined;
function match(job: Job): Promise<Result> {
  const worker = (child ??= fork(fileURLToPath(import.meta.url), ['worker']));
  return new Promise((resolve) => {
    const finish = (result: Result) => {
      clearTimeout(timer);
      worker.off('message', finish).off('exit', crash).off('error', crash);
      if (result.status !== 'finished') {
        child = undefined;
        worker.kill('SIGKILL');
      }
      resolve(result);
    };
    const crash = () => finish({ status: 'error', steps: 0, detail: 'worker failed' });
    const timer = setTimeout(
      () => finish({ status: 'timeout', steps: 0, detail: 'match watchdog' }),
      budget.msPerMatch,
    );
    worker.once('message', finish).once('error', crash).once('exit', crash);
    worker.send(job);
  });
}

async function round(split: string, version: number, incumbent: number, pairs: number) {
  const counts = { finished: 0, illegal: 0, timeout: 0, stall: 0, error: 0 };
  let wins = 0,
    losses = 0,
    draws = 0,
    amWins = 0,
    controlDelta = 0,
    positive = 0,
    negative = 0;
  for (let i = 0; i < pairs; i++) {
    const seed = namespace + split + '/' + version + '/' + i;
    let net = 0;
    for (const as of ['am', 'ge'] as const) {
      const job = {
        seed,
        am: as === 'am' ? version : incumbent,
        ge: as === 'ge' ? version : incumbent,
      };
      const r = await match(job);
      console.log(JSON.stringify({ job, as, ...r }));
      counts[r.status]++;
      if (r.status !== 'finished') continue;
      if (r.winner === 'am') amWins++;
      if (r.winner === null) draws++;
      else if (r.winner === as) {
        wins++;
        net++;
      } else {
        losses++;
        net--;
      }
      controlDelta += (as === 'am' ? 1 : -1) * r.amControl!;
    }
    if (net > 0) positive++;
    if (net < 0) negative++;
  }
  const valid = counts.finished === 2 * pairs;
  const better = valid && wins > losses;
  const summary = {
    split,
    version,
    incumbent,
    pairs,
    counts,
    wins,
    losses,
    draws,
    amWins,
    positive,
    negative,
    meanAmControlDelta: valid ? controlDelta / pairs : null,
    better,
  };
  console.log(JSON.stringify({ summary }));
  console.error(JSON.stringify(summary));
  if (!valid) throw Error('Incomplete round; no promotion');
  return better;
}

async function main() {
  const mode = process.argv[2];
  console.log(JSON.stringify({ scenario: SK_S7.id, proxy: true, los, budget, mode }));
  if (mode === 'smoke') {
    const job = { seed: 'checks', am: 0, ge: 0 };
    const a = await match(job),
      b = await match(job);
    if (a.status !== 'finished' || !isDeepStrictEqual(a, b)) throw Error(JSON.stringify({ a, b }));
    if (play(job, () => ({ type: 'oops', side: '', decisionId: '' })).status !== 'illegal')
      throw Error('legality');
    if (
      play(job, (_, actions, r) => {
        for (let i = 0; i <= budget.rngPerPick; i++) r();
        return actions[0]!;
      }).status !== 'timeout'
    )
      throw Error('budget');
    console.log(JSON.stringify(a));
  } else if (mode === 'train') {
    let champion = 0;
    for (let v = 1; v <= 10; v++) if (await round('train', v, champion, 12)) champion = v;
    console.log(JSON.stringify({ champion }));
  } else if (mode === 'holdout') {
    const v = Number(process.argv[3]);
    if (!Number.isInteger(v) || v < 1 || v > 10) throw Error('Expected frozen finalist 1..10');
    const opponent = Number(process.argv[4] ?? '0');
    if (!Number.isInteger(opponent) || opponent < 0 || opponent >= v)
      throw Error('Expected earlier opponent');
    await round('holdout-vs-' + opponent, v, opponent, 48);
  } else throw Error('Expected smoke | train | holdout <version> [opponent]');
}

if (process.argv[2] === 'worker') process.on('message', (job: Job) => process.send!(play(job)));
else main().finally(() => child?.kill());
