import { withTempo } from '../apps/web/src/ai/tempo';
import { capital } from './solo-capital';
import { fork, type ChildProcess } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { staticsFor, rulesetFor, hiddenPossible } from '../packages/content/src/game';
import { mulberry } from '../packages/content/src/randomPlay';
import { SK_S7 } from '../packages/content/src/scenarios/skFree';
import { hexesWhere } from '../packages/content/src/scenarios/areas';
import { redactState } from '../packages/rules/src/sk1/known';
import { controlState, achieved, casualtyVp } from '../packages/rules/src/sk1/scenario';
import { makeExpectation } from '../apps/web/src/ai/expectation';
import { chooseChallenger, propose } from '../apps/web/src/ai/challenger';

import { Engine } from '../packages/engine/src/index';
let terrain: ReturnType<typeof staticsFor> | undefined;
const los = 'pixel';
const budget = { steps: 6000, msPerPick: 5000, msPerMatch: 6000 * 5000 + 300000, rngPerPick: 4096 };
const goals = hexesWhere('z', { rows: ['H', 'R'], terrain: 'building-stone' });
const digest = (label: string) => createHash('sha256').update(label).digest('hex');
type Job = { seed: string; ge: number; am: number };
type Times = { am: number[]; ge: number[] };
function stats(sample: number[]) {
  const values = sample.slice().sort((a, b) => a - b);
  const at = (p: number) => values[Math.ceil(values.length * p) - 1] ?? null;
  return { n: values.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1),
    over250ms: values.filter(t => t > 250).length };
}
type Result = {
  times?: Times;
  endToEnd?: Times;
  status: 'finished' | 'timeout' | 'stall' | 'illegal' | 'error';
  steps: number;
  winner?: string | null;
  amControl?: number;
  side?: string;
  detail?: string;
  hash?: string;
};
type Pick = typeof chooseChallenger;

function play(job: Job, pick: Pick = chooseChallenger): Result {
  const endToEnd: Times = { am: [], ge: [] };
  const times: Times = { am: [], ge: [] };
  let steps = 0,
    side = '';
  try {
    if (hiddenPossible(SK_S7)) throw Error('S7 now allows hidden pieces; audit before continuing');
    const engine = new Engine(rulesetFor(SK_S7), (terrain ??= staticsFor(SK_S7, { los })));
    const game = engine.createGame({
      scenarioId: SK_S7.id,
      sides: SK_S7.sides.map((s) => s.side),
      attacker: SK_S7.firstSide,
      seed: digest('dice/' + job.seed),
    });
    const history = createHash('sha256');
    let state = game.state;
    const clocks = { ge: 0, am: 0 };
    while (!state.result) {
      if (steps >= budget.steps) return { status: 'stall', steps, side };
      const decisionStart = performance.now();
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
        met: job[actor] >= 7 && view.turn === 6 && achieved(engine.env(view), SK_S7.victory[0]!),
        amCvp: casualtyVp(engine.env(view), 'am'),
        expectation: makeExpectation(engine, view, side, options, job[actor] >= 5),
        side: actor,
        phase: view.phase,
        turn: view.turn,
        control: structuredClone(controlState(engine.env(view)).hexes),
        current: (view.ext['sk1.move'] as { hex?: string } | undefined)?.hex,
        goals: goals.slice(),
        pieces: structuredClone(view.pieces),
      };
      const start = performance.now();
      // Human setup allows manual layouts which legalActions does not enumerate.
      // Charge the proposal and public validation to the challenger's time budget.
      if (job[actor] >= 6 && options[0]?.type === 'setup.place') {
        const proposed = propose(options[0], actor, goals, job[actor]);
        if (proposed && !engine.validate(view, proposed)) {
          legal.push(proposed);
          options.push(structuredClone(proposed));
        }
      }
      const action = pick(
        job[actor],
        options,
        () => {
          if (++calls > budget.rngPerPick) throw Error('draw limit');
          return random();
        },
        context,
      );
      const chosen = withTempo(job[actor], engine, view, actor, action);
      const elapsed = performance.now() - start;
      times[actor].push(elapsed);
      const index = options.indexOf(action);
      if (index < 0 || !isDeepStrictEqual(action, legal[index]))
        return { status: 'illegal', steps, side };
      const total = performance.now() - decisionStart;
      endToEnd[actor].push(total);
      if (total > budget.msPerPick || calls > budget.rngPerPick)
        return { status: 'timeout', steps, side, times, endToEnd };
      history.update(JSON.stringify(chosen) + '\n');
      state = engine.submit(state, chosen === action ? legal[index]! : chosen).state;
      steps++;
    }
    const ctl = controlState(engine.env(state));
    return {
      status: 'finished', times, endToEnd,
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
const workers: (ChildProcess | undefined)[] = [];
function match(job: Job, lane: number): Promise<Result> {
  const worker = (workers[lane] ??= fork(fileURLToPath(import.meta.url), ['worker']));
  return new Promise((resolve) => {
    const finish = (result: Result) => {
      clearTimeout(timer);
      worker.off('message', finish).off('exit', crash).off('error', crash);
      if (result.status !== 'finished') {
        workers[lane] = undefined;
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

async function main() {
  const [mode, v, b, n, id] = process.argv.slice(2);
  const version = Number(v),
    incumbent = Number(b),
    pairs = mode === 'train' ? Number(n) : 1536;
  const attempt = mode === 'train' ? 0 : Number(n);
  if (
    !['train', 'gate'].includes(mode!) ||
    ![version, incumbent, pairs, attempt].every((x) => Number.isSafeInteger(x) && x >= 0) ||
    !pairs ||
    (mode === 'gate' && (!attempt || id || version === incumbent))
  )
    throw Error(
      'train <version> <incumbent> <pairs> [seedId] | gate <version> <incumbent> <attempt>',
    );
  const salt = id ?? randomBytes(16).toString('hex');
  const alpha = attempt ? 0.005 / (attempt * (attempt + 1)) : 0;
  const update = capital();
  const label = 'solo-strict-v2/' + mode + '/' + salt + '/';
  console.log(
    JSON.stringify({
      version,
      incumbent,
      mode,
      label,
      attempt,
      alpha,
      pairs,
      budget,
      protocol: 'paired-1536-5s-serial-v4',
      los,
      proxy: 'sk-s7',
    }),
  );
  const wins = { am: 0, ge: 0 },
    losses = { am: 0, ge: 0 };
  let positive = 0,
    negative = 0,
    draws = 0,
    delta = 0;
  for (let i = 1; i <= pairs; i++) {
    const seed = label + i;
    let net = 0;
    // Finish both seats in order on one worker, without speculative execution.
    const pair = [];
    for (const as of ['am', 'ge'] as const) {
      const job = {
        seed,
        am: as === 'am' ? version : incumbent,
        ge: as === 'ge' ? version : incumbent,
      };
      pair.push({ job, as, r: await match(job, 0) });
    }
    for (const { job, as, r } of pair) {
      const { times, endToEnd, ...game } = r;
      console.log(JSON.stringify({ job, as, ...game }));
      if (times && endToEnd) console.error(JSON.stringify({
        telemetry: {
          job, as, unit: 'ms', am: stats(times.am), ge: stats(times.ge),
          endToEnd: { am: stats(endToEnd.am), ge: stats(endToEnd.ge) },
        },
      }));
      if (r.status !== 'finished' || !['am', 'ge', null].includes(r.winner!))
        throw Error('Invalid game; gate failed');
      if (r.winner === null) draws++;
      else if (r.winner === as) {
        net++;
        wins[as]++;
      } else {
        net--;
        losses[as]++;
      }
      delta += (as === 'am' ? 1 : -1) * r.amControl!;
    }
    if (net > 0) positive++;
    if (net < 0) negative++;
    const { evidence, crossed } = update(net, attempt);
    const ahead = wins.am + wins.ge > losses.am + losses.ge;
    const passes =
      mode === 'gate' && ahead && wins.am >= losses.ge && wins.ge >= losses.am && crossed;
    const futile = mode === 'gate' && ((i === 48 && !positive) || (i === 96 && !ahead));
    const summary = {
      mode,
      version,
      incumbent,
      attempt,
      pairs: i,
      wins,
      losses,
      positive,
      negative,
      draws,
      evidence,
      alpha,
      passes,
      futile,
      controlDelta: delta / i,
    };
    if (i === pairs || passes || futile) {
      console.log(JSON.stringify({ summary }));
      console.error(JSON.stringify(summary));
      break;
    }
    if (i % 16 === 0) console.error(JSON.stringify(summary));
  }
}
if (process.argv[2] === 'worker') process.on('message', (job: Job) => process.send!(play(job)));
else main().finally(() => workers.forEach((child) => child?.kill()));
