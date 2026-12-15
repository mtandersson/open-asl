import type { Action, QueryEnv } from '@asl/engine';
import { exitedPieces, infantryCount, isGoodOrder, isPinned, mmc } from '@asl/rules';
import type { GateBankRecord } from '../apps/web/src/ai/phase3v20f';

type Observation = { step:number; index:number; prefix:string };
export type GateBankTrace=GateBankRecord & Observation & {
  turn:number; side:string; priorIndex:number;
  actualHs: number; actualDepartureMarked: boolean; bankStayedInPhase:boolean;
  outcome:'pending'|'native-A1-reoccupied'|'other-occupation'|'not-reoccupied';
  followup?: Observation & { offeredSingleApproaches: number; chosenType: string };
  fill?: Observation & { occupants:string[]; actionUnits:string[]; nativeA1:boolean };
};

export function advanceGateBankTrace(t:GateBankTrace,after:QueryEnv,chosen:Action,evt:Observation,
  nativeA1:boolean,isBank:boolean) {
  const {state}=after;
  const same=!state.result&&state.phase==='APh'&&state.attacker===t.side&&state.turn===t.turn;
  if(isBank){
    const departed=exitedPieces(after,t.side);
    t.actualHs=infantryCount(after,departed).hs-t.priorHs;
    t.actualDepartureMarked=departed.some(p=>p.id===t.departed&&p.tags.advanced===true);
    t.bankStayedInPhase=same;
  }
  if(!same){t.outcome='not-reoccupied';return false;}
  const occupants=Object.values(state.pieces).filter(p=>p.side===t.side&&p.loc.kind==='hex'&&p.loc.hex===t.gate&&
    !p.loc.level&&!p.loc.sub&&mmc(after,p)&&isGoodOrder(after,p)&&!isPinned(p)).map(p=>p.id);
  if(!occupants.length)return true;
  const actionUnits=Array.isArray(chosen.units)?chosen.units.map(String):[];
  const byNative=!isBank&&nativeA1&&chosen.type==='advance'&&chosen.side===t.side&&chosen.to===t.gate&&
    occupants.some(id=>actionUnits.includes(id));
  t.fill={...evt,occupants,actionUnits,nativeA1:byNative};
  t.outcome=byNative?'native-A1-reoccupied':'other-occupation';
  return false;
}
