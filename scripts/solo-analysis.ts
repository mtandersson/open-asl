/** Replay only: no policy, timing, rating or results-table dependencies. */
import { createHash } from 'node:crypto';
import type { Action, GameState, QueryEnv } from '../packages/engine/src/index';
import { hiddenPossible, newGame } from '../packages/content/src/game';
import { SK_S7, SK_S8, SK_S19 } from '../packages/content/src/scenarios/skFree';
import { statics, otherSide } from '../packages/rules/src/common/pieces';
import { achieved, controlState, casualtyVp, infantryCount, exitedPieces } from '../packages/rules/src/sk1/scenario';
import { isBroken, mmc } from '../packages/rules/src/sk1/status';

const maps = {s7: SK_S7, s8: SK_S8, s19: SK_S19};
type Job = {map:keyof typeof maps; seed:string; am:number; ge:number};
type Result = {status:string; steps:number; winner?:string|null; hash?:string};
export type Archive = Result & {job:Job};
const digest = (s:string) => createHash('sha256').update(s).digest('hex');
export function checkReplay(original: Archive, result: Result) {
  if (original.status !== 'finished' || result.status !== 'finished' ||
      original.steps !== result.steps || original.winner !== result.winner ||
      !original.hash || original.hash !== result.hash) throw Error('Replay mismatch');
}

// Convert engine predicates into numeric progress as well as a real boolean.
// A positive gap means still short; a negative gap is surplus.
export function objective(env: QueryEnv) {
  const {scenario,map} = statics(env);
  if (hiddenPossible(scenario) || scenario.victory.length !== 1) throw Error('Unsupported game');
  const root=scenario.victory[0]!, side=root.side, rival=otherSide(env.state,side);
  const met=achieved(env,root), ctl=controlState(env);
  if(root.kind==='controlBuildings') {
    const exitedMmc=exitedPieces(env,rival).filter(p=>mmc(env,p)).length;
    const quota=root.atLeast+(root.perEnemyExit??0)*exitedMmc;
    const held=root.buildings.filter(b=>ctl.buildings[b]===side).length;
    return {side,met,held,quota,exitedMmc,gap:quota-held,route:met?'buildings':'quota-short'};
  }
  if(root.kind==='exitForce') {
    const own=infantryCount(env,exitedPieces(env,side));
    const other=infantryCount(env,exitedPieces(env,rival));
    const quota=root.hsEquivalents+(root.perEnemyHsExit??0)*other.hs;
    const gap=quota-own.hs, leaderGap=root.smc-own.smc;
    return {side,met,own,other,quota,gap,leaderGap,route:met?'exit':
      gap>0&&leaderGap>0?'both-short':gap>0?'groups-short':'leader-short'};
  }
  if(root.kind!=='all') throw Error('Unsupported victory route');
  const limit=root.of.find(c=>c.kind==='cvpBelow'), routes=root.of.find(c=>c.kind==='any');
  const control=routes?.of.find(c=>c.kind==='controlHexes');
  const clearance=routes?.of.find(c=>c.kind==='noGoodOrderEnemyIn');
  if(!limit||!control||!clearance||!clearance.unbroken||!clearance.mmcOnly||clearance.buildings)
    throw Error('Unsupported combined objective');
  const canonical=(h:string)=>map.hex(h)?.id??h;
  const zone=new Set(clearance.hexes.map(canonical));
  const remaining=Object.values(env.state.pieces).filter(p=>p.side===rival&&p.loc.kind==='hex'&&
    zone.has(p.loc.hex)&&mmc(env,p)&&!isBroken(p)).length;
  const held=control.hexes.filter(h=>ctl.hexes[canonical(h)]===side).length;
  const cvp=casualtyVp(env,side), below=achieved(env,limit), heldOK=achieved(env,control), clear=achieved(env,clearance);
  return {side,met,held,quota:control.atLeast,gap:control.atLeast-held,remaining,
    clearGap:remaining-(clearance.atMost??0),cvp,cvpLimit:limit.cvp,below,heldOK,clear,
    route:!below?'cvp-limit':heldOK&&clear?'both':heldOK?'control':clear?'clear':'neither'};
}

type Counts=Record<string,number>;
function inc(counts:Counts,key:string){counts[key]=(counts[key]??0)+1;}
export function transitions(before:GameState,after:GameState,counts:Counts) {
  for(const p of Object.values(before.pieces)) {
    const q=after.pieces[p.id];
    // Disappearance, replacement and exit do not imply recovery.
    if(!q||q.defId!==p.defId||p.side!==q.side||p.loc.kind!=='hex'||q.loc.kind!=='hex') continue;
    if(isBroken(p)!==isBroken(q)) inc(counts,p.side+(isBroken(q)?'.broken':'.recovered'));
  }
}
function category(a:Action) {
  const k=a.type.split('.')[0]!;
  return ['rally','setup','advance','move','rout','fire','defFire','defPass','endPhase','cc'].includes(k)?k:'other';
}

/** Rebuild the isolated game from the captured chosen-action JSON lines.
 * No record is released until the source replay AND fresh engine agree. */
export function analyzeReplay(original:Archive, replay:Result, lines:string[], source:string) {
  checkReplay(original,replay);
  const {job}=original, scenario=maps[job.map];
  if(!scenario||hiddenPossible(scenario)||lines.length!==original.steps||
      digest(lines.join(''))!==original.hash) throw Error('Invalid capture');
  let {engine,state}=newGame(scenario,digest('dice/'+job.seed),{los:'pixel'});
  const id=digest(JSON.stringify([job.map,job.seed,job.am,job.ge,original.hash]));
  const rows:object[]=[];
  const emit=(kind:string,data:object)=>rows.push({v:1,id,kind,...data});
  const phase=(s:GameState)=>({turn:s.turn,actor:s.attacker,phase:s.phase});
  const read=(s:GameState)=>objective(engine.env(s));
  emit('start',{job,source,ruleset:state.rulesetId,los:'pixel',...phase(state),objective:read(state)});
  let actions:Counts={},changes:Counts={},from=0;
  for(const [index,line] of lines.entries()) {
    const a=JSON.parse(line) as Action, before=state;
    if(before.result || engine.validate(before,a)) throw Error('Invalid replay action '+index);
    inc(actions,a.side+'.'+category(a));
    state=engine.submit(before,a).state;
    transitions(before,state,changes);
    if(before.turn!==state.turn||before.phase!==state.phase||before.attacker!==state.attacker||state.result) {
      emit('phase',{...phase(before),from:from+1,to:index+1,actions,changes,objective:read(state)});
      actions={};changes={};from=index+1;
    }
  }
  if(!state.result||state.result.winner!==original.winner) throw Error('Terminal mismatch');
  const final=read(state);
  if (!!state.result.winner && (state.result.winner===final.side)!==final.met)
    throw Error('Terminal route inconsistent with winner');
  emit('end',{steps:lines.length,hash:original.hash,winner:original.winner,reason:state.result.reason,objective:final});
  return rows;
}
