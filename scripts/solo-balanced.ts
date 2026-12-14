import { choosePhase2V17F, proposePhase2V17F } from '../apps/web/src/ai/phase2v17f';
import { choosePhase2V16 } from '../apps/web/src/ai/phase2v16';
import { choosePhase2V15 } from '../apps/web/src/ai/phase2v15';
import { choosePhase2V14B } from '../apps/web/src/ai/phase2v14b';
import { choosePhase2V13 } from '../apps/web/src/ai/phase2v13';
import { choosePhase2V12 } from '../apps/web/src/ai/phase2v12';
import { withTempo } from '../apps/web/src/ai/tempo';
import { capital } from './solo-balanced-capital';
import { choosePhase2, proposePhase2 } from '../apps/web/src/ai/phase2';
import { fork, type ChildProcess } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { staticsFor, rulesetFor, hiddenPossible } from '../packages/content/src/game';
import { mulberry } from '../packages/content/src/randomPlay';
import { SK_S7, SK_S8 } from '../packages/content/src/scenarios/skFree';
import { hexesOf, hexrowIndex } from '../packages/content/src/scenarios/areas';
import { redactState } from '../packages/rules/src/sk1/known';
import { controlState, achieved, casualtyVp, exitedPieces, infantryCount } from '../packages/rules/src/sk1/scenario';
import { makeExpectation } from '../apps/web/src/ai/expectation';
import { chooseChallenger, propose } from '../apps/web/src/ai/challenger';

import { Engine } from '../packages/engine/src/index';
type MapKey = 's7' | 's8';
const terrain: Partial<Record<MapKey, ReturnType<typeof staticsFor>>> = {};
function controlGoals(vc: typeof SK_S7.victory[number]): string[] {
  if(vc.kind==='controlHexes')return vc.hexes;
  if(vc.kind==='all'||vc.kind==='any')return vc.of.flatMap(controlGoals);
  return [];
}
const los = 'pixel';
const budget = { steps: 6000, msPerPick: 5000, msPerMatch: 6000 * 5000 + 300000, rngPerPick: 4096 };

const digest = (label: string) => createHash('sha256').update(label).digest('hex');
type Job = { map: MapKey; seed: string; ge: number; am: number };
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
  objective?: {
    am: {hs:number;smc:number}; ge: {hs:number;smc:number};
    side:string; hsMargin:number; smcMargin:number;
  };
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
    const scenario = job.map==='s7'?SK_S7:SK_S8;
    if (hiddenPossible(scenario)) throw Error('Hidden state not audited');
    const goals = scenario.victory.flatMap(controlGoals);
    const {board,columns}=scenario.boards[0]!;
    const allHexes=hexesOf(board).filter(({col})=> !columns ||
      col>=hexrowIndex(columns[0]) && col<=hexrowIndex(columns[1])).map(({id})=>id);
    const engine = new Engine(rulesetFor(scenario), (terrain[job.map] ??= staticsFor(scenario, { los })));
    const game = engine.createGame({
      scenarioId: scenario.id,
      sides: scenario.sides.map((s) => s.side),
      attacker: scenario.firstSide,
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
      const env=engine.env(view);
      const count=(s:string)=>infantryCount(env,exitedPieces(env,s));
      const context = {
        scenarioId:scenario.id, board, allHexes:allHexes.slice(),
        turns:scenario.turns, victory:structuredClone(scenario.victory),
        moving:[...((view.ext['sk1.move'] as {units?:string[]}|undefined)?.units??[])],
        exitHexes:scenario.exits?.filter(e=>e.side===actor).flatMap(e=>e.hexes ?? [])??[],
        exits:{am:count('am'),ge:count('ge')},
        met: job[actor] >= 7 && view.turn === scenario.turns && achieved(engine.env(view), scenario.victory[0]!),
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
      if (job[actor] >= 6 && (options[0]?.type === 'setup.place' || (job[actor] === 17 && options[0]?.type === 'setup.offboard'))) {
        const proposed = job[actor] > 10
          ? (job[actor] === 17 ? proposePhase2V17F : proposePhase2)(options[0],actor,structuredClone(scenario))
          : goals.length ? propose(options[0], actor, goals, job[actor]) : undefined;
        if(proposed && engine.validate(view,proposed))
          return {status:'illegal',steps,side,detail:'invalid setup proposal'};
        if (proposed) {
          legal.push(proposed);
          options.push(structuredClone(proposed));
        }
      }
      const action = (job[actor] === 17 ? choosePhase2V17F : job[actor] === 16 ? choosePhase2V16 : job[actor] === 15 ? choosePhase2V15 : job[actor] === 14 ? choosePhase2V14B : job[actor] === 13 ? choosePhase2V13 : job[actor] === 12 ? choosePhase2V12 : job[actor] > 10 ? choosePhase2 : pick)(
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
      const invalid=engine.validate(view,chosen);
      if(invalid)return {status:'illegal',steps,side,detail:String(invalid)};
      const total = performance.now() - decisionStart;
      endToEnd[actor].push(total);
      if (total > budget.msPerPick || calls > budget.rngPerPick)
        return { status: 'timeout', steps, side, times, endToEnd };
      history.update(JSON.stringify(chosen) + '\n');
      state = engine.submit(state, chosen === action ? legal[index]! : chosen).state;
      steps++;
    }
    const ctl = controlState(engine.env(state));
    // Post-terminal telemetry only; never fed back into a decision or gate.
    const exit = scenario.victory.find(vc => vc.kind === 'exitForce');
    let objective: Result['objective'];
    if (exit?.kind === 'exitForce') {
      const env = engine.env(state);
      const am = infantryCount(env, exitedPieces(env, 'am'));
      const ge = infantryCount(env, exitedPieces(env, 'ge'));
      const [mine, other] = exit.side === 'am' ? [am, ge] as const : [ge, am] as const;
      objective = { am, ge, side: exit.side,
        hsMargin: mine.hs - exit.hsEquivalents - (exit.perEnemyHsExit ?? 0) * other.hs,
        smcMargin: mine.smc - exit.smc };
    }
    return {
      status: 'finished', times, endToEnd,
      steps,
      winner: state.result.winner,
      amControl: goals.filter((h) => ctl.hexes[h] === 'am').length,
      objective,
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
    !pairs || version<8 || incumbent<8 ||
    (mode === 'gate' && (!attempt || id || version<11 || incumbent>=version || incumbent<version-3))
  )
    throw Error(
      'train <version> <incumbent> <pairs> [seedId] | gate <version> <incumbent> <attempt>',
    );
  const replay = mode === "gate" ? process.env.SOLO_REPLAY_ONLY : undefined;
  if(replay !== undefined && !/^[a-f0-9]{32}$/.test(replay)) throw Error("Bad replay salt");
  const salt = replay ?? id ?? randomBytes(16).toString("hex");
  const alpha = attempt ? 0.005 / (attempt * (attempt + 1)) : 0;
  const update = capital();
  const label = 'solo-balanced-v1/' + mode + '/' + salt + '/';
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
      replayOnly: Boolean(replay),
      protocol: 'balanced-1536-5s-serial-v1',
      los,
      maps: ['s7','s8'],
    }),
  );
  const wins = { am: 0, ge: 0 },
    losses = { am: 0, ge: 0 };
  const seats=()=>({am:{wins:0,losses:0,draws:0},ge:{wins:0,losses:0,draws:0}});
  const scores={s7:seats(),s8:seats()};
  let positive = 0,
    negative = 0,
    draws = 0;
  for (let i = 1; i <= pairs; i++) {
    const seed = label + i;
    let net = 0;
    // Finish both seats in order on one worker, without speculative execution.
    const pair = [];
    for (const map of ['s7','s8'] as const) for (const as of ['am', 'ge'] as const) {
      const job = {
        map,seed:seed+'/'+map,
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
      scores[job.map][as][r.winner===null?'draws':r.winner===as?'wins':'losses']++;
      if (r.winner === null) draws++;
      else if (r.winner === as) {
        net++;
        wins[as]++;
      } else {
        net--;
        losses[as]++;
      }

    }
    if (net > 0) positive++;
    if (net < 0) negative++;
    const { evidence, crossed } = update(net, attempt);
    const ahead = wins.am + wins.ge > losses.am + losses.ge;
    const passes =
      mode === 'gate' && ahead && crossed;
    const futile = mode === 'gate' && ((i === 48 && !positive) || (i === 96 && !ahead));
    const summary = {
      mode,
      version,
      incumbent,
      attempt,
      blocks: i, scores,
      wins,
      losses,
      positive,
      negative,
      draws,
      evidence,
      alpha,
      passes,
      futile,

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
