import { choosePhase2V16 } from '../apps/web/src/ai/phase2v16';
import { choosePhase2V15 } from '../apps/web/src/ai/phase2v15';
import { choosePhase2V14B } from '../apps/web/src/ai/phase2v14b';
import { proposePhase2 } from '../apps/web/src/ai/phase2';
import { fork, type ChildProcess } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { staticsFor, rulesetFor, hiddenPossible } from '../packages/content/src/game';
import { mulberry } from '../packages/content/src/randomPlay';
import { SK_S7, SK_S8, SK_S19 } from '../packages/content/src/scenarios/skFree';
import { hexesOf, hexrowIndex } from '../packages/content/src/scenarios/areas';
import { redactState } from '../packages/rules/src/sk1/known';
import { controlState, achieved, casualtyVp, exitedPieces, infantryCount } from '../packages/rules/src/sk1/scenario';
import { makeExpectation } from '../apps/web/src/ai/expectation';

import { Engine } from '../packages/engine/src/index';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { windowEngine } from './entry-window';
import { chooseS19Entry, entryMode, windowProtocol, type EntryPick } from './solo-s19-entry';
import { chooseArm, parseArm } from './solo-triple-arm';
import { advanceGateBankTrace, type GateBankTrace } from './solo-triple-handoff';
import type { RendezvousRecord } from '../apps/web/src/ai/phase3v20c';
import type { AllocationRecord } from '../apps/web/src/ai/phase3v20d';
import { directExitShape, type BankingRecord } from '../apps/web/src/ai/phase3v20e';
import { statics } from '../packages/rules/src/common/pieces';
import type { ReserveRecord } from '../apps/web/src/ai/phase3v20b';
import { reactionTargets, tripleTempo } from '../apps/web/src/ai/phase3View';
import { adaptBuildingObjective, buildingObjective } from '../apps/web/src/ai/buildingAdapter';
import { checkParity, checkRow, digest, fixtures } from './solo-triple-parity';
import { qualification, sourceIdentity, type GateGame } from './solo-triple-qualification';
import { baseline, budget, candidate, contrast, maps, parse, prefix, protocol, references,
  schedule, type Job, type MapKey, type Seat } from './solo-triple-plan';

const arm = parseArm(process.env.TRIPLE_ARM);
const s19Rule = entryMode(process.env.TRIPLE_S19_RULE);
if (s19Rule !== 'fixed-t1' && arm !== 'L20A1') throw Error('Entry window uses A1 and frozen references only');
const scenarios = { s7: SK_S7, s8: SK_S8, s19: SK_S19 };
function reference(version: number) {
  switch (version) {
    case 16: return choosePhase2V16;
    case 15: return choosePhase2V15;
    case 14: return choosePhase2V14B;
    default: throw Error('Unknown reference version: ' + version);
  }
}
function counter() { return { decisions: 0, priced: 0, changed: 0, unchanged: 0 }; }
const terrain: Partial<Record<MapKey, ReturnType<typeof staticsFor>>> = {};
function controlGoals(vc: typeof SK_S7.victory[number]): string[] {
  if(vc.kind==='controlHexes')return vc.hexes;
  if(vc.kind==='all'||vc.kind==='any')return vc.of.flatMap(controlGoals);
  return [];
}
const los = 'pixel';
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
  changes?: ReturnType<typeof counter>;
  rendezvous?: (RendezvousRecord & { step: number; turn: number; side: string; phase: string;
    priorIndex: number; selectedIndex: number; prefix: string })[];
  rendezvousTimes?: { step: number; ms: number }[];
  allocation?: (AllocationRecord & { step: number; turn: number; side: string; phase: string;
    priorIndex: number; selectedIndex: number; prefix: string })[];
  allocationTimes?: { step: number; ms: number }[];
  banking?: (BankingRecord & { step: number; turn: number; side: string; phase: string;
    priorIndex: number; selectedIndex: number; prefix: string })[];
  bankingTimes?: { step: number; ms: number }[];
  handoffs?: GateBankTrace[];
  bankingChecks?: { step: number; prefix: string; selectedIndex: number }[];
  prefixChecks?: { step: number; prefix: string; selectedIndex: number }[];
  reserve?: (ReserveRecord & { step: number; turn: number; side: string; phase: string;
    priorIndex: number; selectedIndex: number })[];
  reserveTimes?: { step: number; ms: number }[];
  entry?: { step:number; turn:number; side:Seat; type:string; reason:EntryPick['reason']; declaredPieces:number; entryHexes:number }[];
  buildings?: { held: number; quota: number; exitedMmc: number; margin: number };
  objective?: {
    am: {hs:number;smc:number}; ge: {hs:number;smc:number};
    side:string; hsMargin:number; smcMargin:number;
  };
  side?: string;
  detail?: string;
  hash?: string;
};
function play(job: Job): Result {
  const changes = counter();
  const entry: NonNullable<Result['entry']> = [];
  const rendezvous: NonNullable<Result['rendezvous']> = [];
  const rendezvousTimes: NonNullable<Result['rendezvousTimes']> = [];
  const allocation: NonNullable<Result['allocation']> = [];
  const allocationTimes: NonNullable<Result['allocationTimes']> = [];
  const prefixChecks: NonNullable<Result['prefixChecks']> = [];
  const banking: NonNullable<Result['banking']> = [];
  const bankingTimes: NonNullable<Result['bankingTimes']> = [];
  const bankingChecks: NonNullable<Result['bankingChecks']> = [];
  const handoffs: GateBankTrace[] = [];
  let pendingHandoff: GateBankTrace | undefined;
  const reserve: NonNullable<Result['reserve']> = [];
  const reserveTimes: NonNullable<Result['reserveTimes']> = [];
  const endToEnd: Times = { am: [], ge: [] };
  const times: Times = { am: [], ge: [] };
  let steps = 0,
    side = '';
  try {
    const scenario = scenarios[job.map];
    if (hiddenPossible(scenario)) throw Error('Hidden state not audited');
    const goals = scenario.victory.flatMap(controlGoals);
    const {board,columns}=scenario.boards[0]!;
    const allHexes=hexesOf(board).filter(({col})=> !columns ||
      col>=hexrowIndex(columns[0]) && col<=hexrowIndex(columns[1])).map(({id})=>id);
    const newS19 = job.map === 's19' && s19Rule === 'group-window-v1';
    const engine = newS19 ? windowEngine() :
      new Engine(rulesetFor(scenario), (terrain[job.map] ??= staticsFor(scenario, { los })));
    if (newS19 && !job.seed.startsWith(windowProtocol + '/'))
      throw Error('Historical fixed-T1 seeds cannot run under the new S19 rules');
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
      const options = structuredClone(legal);
      const env=engine.env(view);
      const timing = newS19 ? chooseS19Entry(env,d,options) : undefined;
      if(timing) {
        const index=options.indexOf(timing.action);
        if(index<0||!isDeepStrictEqual(legal[index],timing.action)||engine.validate(view,timing.action)!==null)
          return {status:'illegal',steps,side,detail:'invalid original S19 timing choice'};
        const elapsed=performance.now()-decisionStart;
        times[actor].push(elapsed);endToEnd[actor].push(elapsed);
        if(elapsed>budget.msPerPick)return {status:'timeout',steps,side,times,endToEnd};
        const {reason,declaredPieces,entryHexes}=timing;
        entry.push({step:steps+1,turn:view.turn,side:actor,type:timing.action.type,reason,declaredPieces,entryHexes});
        history.update(JSON.stringify(timing.action) + '\n');
        state=engine.submit(state,legal[index]!).state;
        steps++;
        continue; // timing/placement consume neither an ordinary chooser ordinal nor a random draw
      }
      // Common random numbers by side + decision ordinal. Never expose the dice stream or original state.
      const random = mulberry(
        parseInt(
          digest('choices/' + job.seed + '/' + actor + '/' + clocks[actor]++).slice(0, 8),
          16,
        ),
      );
      let calls = 0;
      const count=(s:string)=>infantryCount(env,exitedPieces(env,s));
      const context = {
        scenarioId:scenario.id, board, allHexes:allHexes.slice(),
        turns:scenario.turns, victory:structuredClone(scenario.victory),
        moving:[...((view.ext['sk1.move'] as {units?:string[]}|undefined)?.units??[])],
        exitHexes:scenario.exits?.filter(e=>e.side===actor).flatMap(e=>e.hexes ?? [])??[],
        exits:{am:count('am'),ge:count('ge')},
        met: view.turn === scenario.turns && achieved(engine.env(view), scenario.victory[0]!),
        amCvp: casualtyVp(engine.env(view), 'am'),
        expectation: makeExpectation(engine, view, side, options, true),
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
      if (options[0]?.type === 'setup.place') {
        const proposed = proposePhase2(options[0],actor,structuredClone(scenario));
        if(proposed && engine.validate(view,proposed))
          return {status:'illegal',steps,side,detail:'invalid setup proposal'};
        if (proposed) {
          legal.push(proposed);
          options.push(structuredClone(proposed));
        }
      }
      const adapted = adaptBuildingObjective(env, context, options);
      const draw = () => {
        if (++calls > budget.rngPerPick) throw Error('draw limit');
        return random();
      };
      const version = job[actor];
      const trial = version === candidate
        ? chooseArm(arm, version, adapted.options, draw,
            { ...adapted.context, reactionTargets: reactionTargets(env) }, engine, env)
        : undefined;
      const action = trial ? trial.action :
        reference(version)(version, adapted.options, draw, adapted.context);
      const chosen = tripleTempo(version, engine, view, actor, action, !!adapted.context.buildings);
      if (trial) {
        changes.decisions++;
        if (trial.priced) changes.priced++;
        // Relative to L16; the B/C/D breakdown below is relative to A1.
        if (isDeepStrictEqual(action, trial.incumbent)) changes.unchanged++;
        else changes.changed++;
      }
      const elapsed = performance.now() - start;
      times[actor].push(elapsed);
      const index = options.indexOf(action);
      if (index < 0 || !adapted.options.includes(action) || !isDeepStrictEqual(action, legal[index]))
        return { status: 'illegal', steps, side };
      const invalid=engine.validate(view,chosen);
      if(invalid)return {status:'illegal',steps,side,detail:String(invalid)};
      const total = performance.now() - decisionStart;
      endToEnd[actor].push(total);
      if (total > budget.msPerPick || calls > budget.rngPerPick)
        return { status: 'timeout', steps, side, times, endToEnd };
      // Only public previously chosen actions, never raw dice or private state.
      // Compare a C/D divergence against an A1 run on the identical job, not
      // against a baseline control or against a later, already divergent state.
      if (trial && arm === 'L20A1' && ((context.moving.length === 1 &&
          (action.type === 'move.end' || action.type === 'move.step')) ||
          (view.phase === 'APh' && (action.type === 'advance' || action.type === 'endPhase'))))
        prefixChecks.push({ step: steps + 1, prefix: history.copy().digest('hex'), selectedIndex: index });
      const [exitGoal] = scenario.victory;
      if (trial && arm === 'L20A1' && scenario.victory.length === 1 && exitGoal?.kind === 'exitForce' &&
          (exitGoal.perEnemyHsExit ?? 0) > 0 && exitGoal.side !== actor && view.attacker === actor &&
          (view.phase === 'MPh' || view.phase === 'APh') &&
          options.some(a => directExitShape(a,statics(env).map))) {
        bankingChecks.push({ step: steps + 1, prefix: history.copy().digest('hex'), selectedIndex: index });
      }
      if (trial?.banking) {
        const priorIndex = options.indexOf(trial.incumbent);
        if (arm !== 'L20E' || chosen !== action || priorIndex < 0 ||
            isDeepStrictEqual(action, trial.incumbent) || !directExitShape(action,statics(env).map))
          throw Error('Inconsistent exit banking comparison');
        banking.push({ ...trial.banking, step: steps + 1, turn: view.turn, phase: view.phase,
          side: actor, priorIndex, selectedIndex: index, prefix: history.copy().digest('hex') });
        bankingTimes.push({step: steps + 1, ms:total});
      }
      if (trial?.allocation) {
        const priorIndex = options.indexOf(trial.incumbent);
        if (arm !== 'L20D' || priorIndex < 0 || chosen !== action ||
            view.phase !== 'APh' || isDeepStrictEqual(action, trial.incumbent))
          throw Error('Inconsistent allocation comparison');
        allocation.push({ ...trial.allocation, step: steps + 1, turn: view.turn, phase: view.phase,
          side: actor, priorIndex, selectedIndex: index, prefix: history.copy().digest('hex') });
        allocationTimes.push({ step: steps + 1, ms: total });
      }
      if (trial?.rendezvous) {
        const priorIndex = options.indexOf(trial.incumbent);
        if (arm !== 'L20C' || priorIndex < 0 || chosen !== action ||
            trial.rendezvous.changed !== !isDeepStrictEqual(action, trial.incumbent))
          throw Error('Inconsistent rendezvous comparison');
        rendezvous.push({ ...trial.rendezvous, step: steps + 1, turn: view.turn, phase: view.phase,
          side: actor, priorIndex, selectedIndex: index, prefix: history.copy().digest('hex') });
        rendezvousTimes.push({ step: steps + 1, ms: total });
      }
      if (trial?.reserve) {
        // This overlay only prices own movement. A1 and L16 coincide on
        // these menus, and the building lens disables the tempo checkbox.
        if (trial.reserve.changed !== !isDeepStrictEqual(action, trial.incumbent) ||
            chosen !== action || !adapted.context.buildings)
          throw Error('Inconsistent reserve comparison');
        reserve.push({ ...trial.reserve, step: steps + 1, turn: view.turn, phase: view.phase,
          side: actor, priorIndex: options.indexOf(trial.incumbent), selectedIndex: index });
        reserveTimes.push({ step: steps + 1, ms: total });
      }
      const f = trial?.gateBank;
      const trace = f || pendingHandoff ? {step:steps+1,index,prefix:history.copy().digest('hex')} : undefined;
      if(f && trace) {
        const priorIndex=options.indexOf(trial.incumbent);
        if(arm!=='L20F'||chosen!==action||priorIndex<0||pendingHandoff||view.phase!=='APh'||
          trial.incumbent.type!=='endPhase'||!directExitShape(action,statics(env).map))
          throw Error('Inconsistent L20F gate bank');
        pendingHandoff={...f,...trace,turn:view.turn,side:actor,priorIndex,
          actualHs:0,actualDepartureMarked:false,bankStayedInPhase:false,outcome:'pending'};
        handoffs.push(pendingHandoff);
      } else if(pendingHandoff && trace && !pendingHandoff.followup &&
          view.phase==='APh'&&view.turn===pendingHandoff.turn&&actor===pendingHandoff.side) {
        // Count fresh single-unit gate offers as shapes. Only the original
        // engine-submitted action and occupancy make an actual refill.
        const gate=pendingHandoff.gate;
        pendingHandoff.followup={...trace,chosenType:chosen.type,offeredSingleApproaches:
          options.filter(a=>a.type==='advance'&&a.to===gate&&Array.isArray(a.units)&&a.units.length===1).length};
      }
      history.update(JSON.stringify(chosen) + '\n');
      state = engine.submit(state, chosen === action ? legal[index]! : chosen).state;
      if(pendingHandoff && trace) {
        const seen=redactState(engine,state,pendingHandoff.side);
        if(!advanceGateBankTrace(pendingHandoff,engine.env(seen),chosen,trace,
            !!trial&&trial.incumbent===action&&chosen===action&&!f,!!f)) pendingHandoff=undefined;
      }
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
    const sites = buildingObjective(engine.env(state));
    const held = sites?.sites.filter(s => s.owner === sites.side).length ?? 0;
    return {
      status: 'finished', times, endToEnd,
      changes: changes.decisions ? changes : undefined,
      ...(prefixChecks.length ? { prefixChecks } : {}),
      ...(rendezvous.length ? { rendezvous, rendezvousTimes } : {}),
      ...(allocation.length ? { allocation, allocationTimes } : {}),
      ...(banking.length ? { banking, bankingTimes } : {}),
      ...(bankingChecks.length ? { bankingChecks } : {}),
      ...(handoffs.length ? { handoffs } : {}),
      ...(entry.length ? { entry } : {}),
      ...(reserve.length ? { reserve, reserveTimes } : {}),
      buildings: sites ? { held, quota: sites.quota, exitedMmc: sites.exitedMmc,
        margin: held - sites.quota } : undefined,
      steps,
      winner: state.result.winner,
      amControl: sites ? undefined : goals.filter((h) => ctl.hexes[h] === 'am').length,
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
let single: ChildProcess | undefined;
function match(job: Job): Promise<Result> {
  const worker = (single ??= fork(fileURLToPath(import.meta.url), ['worker', arm]));
  return new Promise((resolve) => {
    const finish = (result: Result) => {
      clearTimeout(timer);
      worker.off('message', finish).off('exit', crash).off('error', crash);
      if (result.status !== 'finished') {
        single = undefined;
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

function counts() { return { wins: 0, losses: 0, draws: 0 }; }
function cell() {
  return { ...counts(), changes: counter(), control: counts(),
    paired: { gained: 0, lost: 0, equal: 0, trajectoriesChanged: 0 } };
}
function seats() { return { am: cell(), ge: cell() }; }

async function run(job: Job, as: Seat, sample: 'trial' | 'control' | 'replay') {
  const { times, endToEnd, reserveTimes, rendezvousTimes, allocationTimes, bankingTimes, ...game } = await match(job);
  const row = { job, as, sample, ...game };
  console.log(JSON.stringify(row));
  if (times && endToEnd) console.error(JSON.stringify({
    telemetry: { job, as, sample, unit: 'ms', reserveTimes, rendezvousTimes, allocationTimes, bankingTimes, am: stats(times.am), ge: stats(times.ge),
      endToEnd: { am: stats(endToEnd.am), ge: stats(endToEnd.ge) } },
  }));
  if (row.status !== 'finished' || !row.hash || !['am', 'ge', null].includes(row.winner!) ||
      !times || !endToEnd || !!row.buildings !== (job.map === 's19'))
    throw Error('Invalid game; stop without scoring this block');
  return row;
}
function score(result: Result, as: Seat, tally: ReturnType<typeof counts>) {
  if (result.winner === null) { tally.draws++; return 0; }
  if (result.winner === as) { tally.wins++; return 1; }
  tally.losses++; return -1;
}

function legacyFixtures() {
  const raw=gunzipSync(readFileSync('docs/solo-eval/fresh20c/fc-L20A1-16.jsonl.gz')).toString('utf8');
  if(digest(raw)!=='1e8a08eb29b16825c74418830889ccc36f004b9313b88609d97dd09a2708db1d')
    throw Error('Legacy S19 fixture file changed');
  const rows=raw.trim().split('\n').map(l=>JSON.parse(l)).filter(r=>r.job?.map==='s19').slice(0,2);
  if(rows.length!==2||rows[0].as!=='am'||rows[1].as!=='ge'||rows[0].job.seed!==rows[1].job.seed)
    throw Error('Legacy S19 fixture pair changed');
  return rows;
}
function verifyLegacy(log:string,bundle:string) {
  const lines=log.trim().split('\n').map(l=>JSON.parse(l));
  const header=lines.shift(), summary=lines.pop()?.summary, expected=legacyFixtures();
  if(header?.mode!=='legacy-s19-parity'||header.bundle!==bundle||header.protocol!==protocol||
      header.arm!=='L20A1'||header.s19Rule!=='fixed-t1'||summary?.mode!=='legacy-s19-parity'||
      summary.verified!==true||summary.matched!==2||lines.length!==2)
    throw Error('Missing matching legacy S19 verification');
  expected.forEach((row,i)=>{
    const actual=lines[i];
    checkRow(actual,row);
    if(!isDeepStrictEqual(actual.buildings,row.buildings)||actual.entry!==undefined)
      throw Error('Legacy S19 terminal scoring or rules differed');
  });
  return digest(log);
}
async function gateGame(job:Job,as:Seat):Promise<GateGame> {
  const r=await match(job);
  if(r.status!=='finished'||!r.hash||!['am','ge',null].includes(r.winner!)||
      !r.changes||!r.times||!r.endToEnd)
    throw Error(job.map+':'+as+': '+r.status+' '+(r.detail??'missing finished evidence'));
  const peaks=(t:Times)=>{
    const r=(a:number[])=>{
      if(a.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<0||n>budget.msPerPick))
        throw Error('Invalid formal wall-clock measurement');
      return {count:a.length,max:a.length?Math.max(...a):null};
    };
    return {am:r(t.am),ge:r(t.ge)};
  };
  return {status:'finished',steps:r.steps,winner:r.winner as GateGame['winner'],hash:r.hash,
    pick:peaks(r.times),total:peaks(r.endToEnd),changes:r.changes,
    ...(r.amControl!==undefined?{amControl:r.amControl}:{}),
    ...(r.objective?{objective:r.objective}:{}),...(r.buildings?{buildings:r.buildings}:{}),
    ...(r.entry?{entry:r.entry}:{})};
}

async function main() {
  if (process.env.SOLO_REPLAY_ONLY !== undefined) throw Error('Legacy replay namespace not supported');
  const argv = process.argv.slice(2);
  const legacyOnly=argv.length===1 && argv[0]==='legacy-s19-parity';
  if(argv[0]?.startsWith('qualification-')) {
    if(process.env.TRIPLE_S19_RULE!=='group-window-v1'||arm!=='L20A1'||
        process.env.TRIPLE_REPLAY_ONLY!==undefined)
      throw Error('Formal qualification requires explicit group-window-v1, L20A1 and no replay mode');
    const path=fileURLToPath(import.meta.url);
    if(!path.endsWith('.mjs'))throw Error('Use a frozen, self-contained ESM bundle');
    const bundle=digest(readFileSync(path,'utf8'));
    const parityFile=process.env.TRIPLE_PARITY_FILE, legacyFile=process.env.TRIPLE_LEGACY_S19_PARITY_FILE;
    if(!parityFile||!legacyFile)throw Error('Exact S7/S8 and legacy S19 parity logs are required');
    const report=readFileSync(parityFile,'utf8'), header=JSON.parse(report.split('\n')[0]!);
    if(header.arm!==arm||header.s19Rule!==s19Rule)throw Error('Wrong formal parity policy');
    const parity=checkParity(report,bundle,fixtures(),windowProtocol);
    const legacyS19Parity=verifyLegacy(readFileSync(legacyFile,'utf8'),bundle);
    const {dir,...source}=sourceIdentity();
    await qualification(argv,{...source,bundle,parity,legacyS19Parity},dir,gateGame);
    return;
  }
  if (legacyOnly && (process.env.TRIPLE_S19_RULE!=='fixed-t1' || arm!=='L20A1' || process.env.TRIPLE_REPLAY_ONLY!==undefined))
    throw Error('Legacy S19 replay requires explicit fixed-t1 and L20A1');
  const args = parse(legacyOnly ? ['parity'] : argv, process.env.TRIPLE_REPLAY_ONLY);
  const path = fileURLToPath(import.meta.url);
  if (!path.endsWith('.mjs')) throw Error('Use a frozen, self-contained ESM bundle');
  const bundle = digest(readFileSync(path, 'utf8'));
  const { mode } = args;
  if (mode === 'gate') throw Error('Diagnostic arms only; formal qualification suspended');
  const header = { mode:legacyOnly?'legacy-s19-parity':mode, arm,
    protocol:s19Rule==='group-window-v1'?windowProtocol:protocol, s19Rule, bundle, los, budget, maps, references, baseline,
    adaptedReferences: { s19: 'common building adapter for all seats' } };
  if(legacyOnly) {
    const rows=legacyFixtures();
    console.log(JSON.stringify(header));
    for(const expected of rows) {
      const row=await run(expected.job,expected.as,'replay');
      checkRow(row,expected);
      if(!isDeepStrictEqual(row.buildings,expected.buildings)||row.entry)
        throw Error('Legacy S19 terminal scoring or rules differed');
    }
    console.log(JSON.stringify({summary:{mode:'legacy-s19-parity',verified:true,matched:2}}));
    return;
  }
  if (mode === 'parity') {
    const archived = fixtures();
    console.log(JSON.stringify(header));
    for (const expected of archived)
      checkRow(await run(expected.job, expected.as, 'replay'), expected);
    console.log(JSON.stringify({ summary: { mode, verified: true, matched: archived.length } }));
    return;
  }
  const { incumbent, attempt, limit, replayOnly } = args;
  const parityFile = process.env.TRIPLE_PARITY_FILE;
  if (!parityFile) throw Error('Set TRIPLE_PARITY_FILE to verified output of this bundle in parity mode');
  const text = readFileSync(parityFile, 'utf8');
  const parity = checkParity(text, bundle, fixtures(), header.protocol);
  const validatedHeader=JSON.parse(text.split('\n')[0]!);
  if (validatedHeader.arm !== arm || validatedHeader.s19Rule!==s19Rule) throw Error('Parity arm or S19 rules mismatch');
  const salt = args.salt ?? randomBytes(16).toString('hex');
  const legacyLabel = prefix(mode, incumbent, attempt, salt);
  const label = s19Rule==='group-window-v1'?windowProtocol+legacyLabel.slice(protocol.length):legacyLabel;
  const alpha = attempt ? 0.005 / (attempt * (attempt + 1)) : 0;
  const comparison = { version: candidate, arm, incumbent, attempt, alpha, replayOnly, parity, label };
  console.log(JSON.stringify({ ...header, ...comparison, limit }));
  const scores = { s7: seats(), s8: seats(), s19: seats() };
  const wins = { am: 0, ge: 0 }, losses = { am: 0, ge: 0 };
  let draws = 0;
  const update = contrast(attempt, replayOnly);
  for (let block = 1; block <= limit; block++) {
    const results: number[] = [];
    // One worker. Await every verified result before submitting the next.
    for (const { job, as, control } of schedule(label, block, incumbent)) {
      const row = await run(job, as, 'trial');
      const current = scores[job.map][as];
      const changes = row.changes;
      if (!changes || changes.changed + changes.unchanged !== changes.decisions ||
          changes.changed > changes.priced) throw Error('Inconsistent decision counters');
      for (const key of ['decisions', 'priced', 'changed', 'unchanged'] as const)
        current.changes[key] += changes[key];
      const value = score(row, as, current);
      results.push(value);
      if (value === 1) wins[as]++;
      else if (value === -1) losses[as]++;
      else draws++;
      if (mode === 'paired') {
        const previous = await run(control, as, 'control');
        const diff = value - score(previous, as, current.control);
        current.paired[diff > 0 ? 'gained' : diff < 0 ? 'lost' : 'equal']++;
        if (row.hash !== previous.hash) current.paired.trajectoriesChanged++;
        if (!changes.changed && (row.hash !== previous.hash || row.winner !== previous.winner ||
            row.steps !== previous.steps)) throw Error('Baseline diverged without a changed choice');
      }
    }
    const progress = update(results);
    const summary = { ...comparison, mode, bundle, ...progress, scores, wins, losses, draws };
    if (block === limit || progress.stopped) {
      console.log(JSON.stringify({ summary }));
      console.error(JSON.stringify(summary));
      break;
    }
    if (block % 16 === 0) console.error(JSON.stringify(summary));
  }
}
if (process.argv[2] === 'worker') {
  if (process.argv[3] !== arm) throw Error('Worker arm mismatch');
  process.on('message', (job: Job) => process.send!(play(job)));
} else main().finally(() => single?.kill());
