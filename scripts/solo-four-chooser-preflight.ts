/** Exact L20-era policy boundary. No game initialization or action submission. */
import type {GameState} from '@asl/engine';
import type {FourContext} from './solo-four-compat';
import {adaptCandidateBuildingObjective} from '../apps/web/src/ai/candidateBuildingAdapter';
import {protocol as localRule} from './entry-window';
/** Seedless scope and native-menu compatibility for the prospective four-map
 * series. No game creation, submits, clocks, schedule seeds or data files. */
import {isDeepStrictEqual as eq} from 'node:util';
import {achieved,casualtyVp,controlState,exitedPieces,infantryCount,redactState,type VictoryCondition} from '@asl/rules';
import {adaptBuildingObjective} from '../apps/web/src/ai/buildingAdapter';
import {makeExpectation} from '../apps/web/src/ai/expectation';
import {proposePhase2} from '../apps/web/src/ai/phase2';
import {choosePhase2V14B} from '../apps/web/src/ai/phase2v14b';
import {choosePhase2V15} from '../apps/web/src/ai/phase2v15';
import {choosePhase2V16} from '../apps/web/src/ai/phase2v16';
import {reactionTargets,tripleTempo} from '../apps/web/src/ai/phase3View';
import {comparePhase3V20} from '../apps/web/src/ai/phase3v20';
import {chooseS19Entry} from './solo-s19-entry';
import {SK_S29} from '@asl/content';

export const frozenVersions=[20,16,15,14] as const;
export type FrozenVersion=(typeof frozenVersions)[number];
function controlGoals(v:VictoryCondition):string[]{
  if(v.kind==='controlHexes')return v.hexes;
  return v.kind==='all'||v.kind==='any'?v.of.flatMap(controlGoals):[];
}
/** Exact plain objective error from the old policies, never from the game runner. */
export class FrozenObjectiveUnsupported extends Error {
  constructor(readonly version:FrozenVersion,readonly seat:'am'|'ge'){super('Unsupported objective');}
}
/** The caller owns the sole native submit and inclusive timing/approval gate. */
function pick(context:FourContext,state:GameState,version:FrozenVersion,draw:()=>number,kind:'frozen'|'candidate'){
  const {engine,scenario,board,allHexes,localEntry}=context;
  if(!frozenVersions.includes(version)||state.scenarioId!==scenario.id||
    state.rulesetId!==engine.ruleset.id||localEntry!==(engine.ruleset.id===localRule))
    throw Error('wrong frozen policy/scenario/rules');
  const d=engine.currentDecision(state);
  if(!d||(d.owner!=='am'&&d.owner!=='ge'))throw Error('missing open seat decision');
  const actor=d.owner,view=redactState(engine,state,actor),env=engine.env(view);
  const legal=engine.legalActions(view,actor);
  if(!legal.length)throw Error('missing native actions');
  const options=structuredClone(legal);
  const timing=localEntry?chooseS19Entry(env,d,options):undefined;
  if(timing){
    const i=options.indexOf(timing.action);
    if(i<0||!eq(legal[i],timing.action)||engine.validate(view,legal[i]!)!==null)
      throw Error('unsupported local entry action');
    return { chosen:legal[i]!,legal,timing:true };
  }
  const count=(s:string)=>infantryCount(env,exitedPieces(env,s));
  const ctx={
    scenarioId:scenario.id,board,allHexes:allHexes.slice(),turns:scenario.turns,victory:structuredClone(scenario.victory),
    moving:[...((view.ext['sk1.move'] as {units?:string[]}|undefined)?.units??[])],
    exitHexes:scenario.exits?.filter(e=>e.side===actor).flatMap(e=>e.hexes??[])??[],
    exits:{am:count('am'),ge:count('ge')},met:view.turn===scenario.turns&&achieved(env,scenario.victory[0]!),
    amCvp:casualtyVp(env,'am'),expectation:makeExpectation(engine,view,actor,options,true),
    side:actor,phase:view.phase,turn:view.turn,control:structuredClone(controlState(env).hexes),
    current:(view.ext['sk1.move'] as {hex?:string}|undefined)?.hex,goals:scenario.victory.flatMap(controlGoals),
    pieces:structuredClone(view.pieces),
  };
  if(options[0]?.type==='setup.place'){
    const proposed=proposePhase2(options[0],actor,structuredClone(scenario));
    if(proposed&&engine.validate(view,proposed)!==null)throw Error('invalid original setup proposal');
    if(proposed){legal.push(proposed);options.push(structuredClone(proposed));}
  }
  const adapted=(kind==='candidate'?adaptCandidateBuildingObjective:adaptBuildingObjective)(env,ctx,options);
  const refs=(version===16?choosePhase2V16:version===15?choosePhase2V15:choosePhase2V14B);
  let stock: (typeof legal)[number];
  const view20=version===20?{...adapted.context,reactionTargets:reactionTargets(env)}:undefined;
  try {
    stock=view20?comparePhase3V20(version,adapted.options,draw,view20).action:
      refs(version,adapted.options,draw,adapted.context);
  } catch(e) {
    // All maps except the exact published S29, every non-objective error, and
    // every candidate failure remain fail-closed. No one can score this error
    // directly: only the fixed detached support witness may certify a WO.
    if(kind==='frozen'&&scenario===SK_S29&&state.phase==='APh'&&
       options.length>1&&options.some(a=>a.type==='advance')&&e instanceof Error&&
       Object.getPrototypeOf(e)===Error.prototype&&e.message==='Unsupported objective')
      throw new FrozenObjectiveUnsupported(version,actor);
    throw e;
  }
  const index=options.indexOf(stock);
  if(index<0||!adapted.options.includes(stock)||!eq(stock,legal[index]))
    throw Error('frozen pick not from original adapted menu');
  const chosen=tripleTempo(version,engine,view,actor,stock,!!adapted.context.buildings);
  if(engine.validate(view,chosen)!==null)throw Error('invalid frozen engine choice');
  return { chosen:chosen===stock?legal[index]!:chosen,legal,timing:false };
}
/** Failures are compatibility blockers, not forfeits or credited wins. */
export function pickFourMapFrozen(context:FourContext,state:GameState,version:FrozenVersion,draw:()=>number){
  return pick(context,state,version,draw,'frozen');
}
/** Only the new candidate may select the independent-component lens. On
 * S7/S8/local S19 it delegates identically to the frozen L20 service. */
export function pickFourMapCandidate(context:FourContext,state:GameState,draw:()=>number){
  return pick(context,state,20,draw,'candidate');
}
