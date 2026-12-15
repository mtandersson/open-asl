/** Detached fixture only; no setup hook, seed, submit, clock or game start. */
import type {GameState} from '@asl/engine';
import {PHASE_DECISION,redactState} from '@asl/rules';
import {fourMapEngine,type FrozenSeat} from './solo-four-compat';
import {FrozenObjectiveUnsupported,pickFourMapFrozen} from './solo-four-chooser-preflight';

export const comparisonRefs=[20,16,15] as const;
export type ComparisonRef=(typeof comparisonRefs)[number];

export function detachedAdvance(c:ReturnType<typeof fourMapEngine>,seat:FrozenSeat):GameState {
  const id='detached-piece', hex=c.allHexes[Math.floor(c.allHexes.length/2)]!;
  return {rulesetId:c.engine.ruleset.id,scenarioId:c.scenario.id,seq:0,turn:3,phase:'APh',attacker:seat,
    sides:c.scenario.sides.map(s=>s.side),pieces:{[id]:{id,side:seat,defId:seat==='am'?'am.747':'ge.447',loc:{kind:'hex',hex},tags:{}}},
    hexMarkers:{},decisions:[{id:'detached-decision',kind:PHASE_DECISION,owner:seat,deadlineClass:'turn',data:{phase:'APh'}}],
    rng:{s:[0,0,0,0]},result:null,ext:{}};
}
export function unsupportedS29(ref:ComparisonRef,referenceSeat:FrozenSeat){
  const c=fourMapEngine('s29'),s=detachedAdvance(c,referenceSeat);
  const menu=c.engine.legalActions(redactState(c.engine,s,referenceSeat),referenceSeat);
  if(menu.length<2||!menu.some(a=>a.type==='advance'&&c.engine.validate(s,a)===null))
    throw Error('No actual detached native advance multichoice');
  try {
    const {chosen}=pickFourMapFrozen(c,s,ref,()=>0.5);
    if(c.engine.validate(s,chosen)!==null)throw Error('Invalid detached reference choice');
    return false;
  } catch(e) {
    if(!(e instanceof FrozenObjectiveUnsupported)||e.version!==ref||e.seat!==referenceSeat)throw e;
    return true;
  }
}
