import { hiddenPossible } from '@asl/content';
import type { Action, Engine, Piece, QueryEnv } from '@asl/engine';
import { isGroundLoc } from '../../../../packages/rules/src/common/location';
import { statics, swHeldBy } from '../../../../packages/rules/src/common/pieces';
import { gameTurns } from '../../../../packages/rules/src/common/turn';
import { advanceTerms } from '../../../../packages/rules/src/sk1/advance';
import { exitHexes, exitedPieces, infantryCount } from '../../../../packages/rules/src/sk1/scenario';
import { isGoodOrder, isPinned, mmc, smc } from '../../../../packages/rules/src/sk1/status';
import { inPlay, terrainOf } from '../../../../packages/rules/src/sk1/terrain';
import { comparePhase3V20 } from './phase3v20';

type View = Parameters<typeof comparePhase3V20>[3];
type Reader = Pick<Engine,'validate'>;
type Menu = readonly Action[];
type Witness = { before: Menu; after: Menu };
export type GateBankRecord = {
  gate: string; departed: string; offeredHs: number; priorHs: number; raisesQuotaBy: number;
  approaches: { index: number; unit: string; from: string }[];
};
type Decision = { action: Action; gateBank?: GateBankRecord };
const MAX_MENU=180, MAX_PIECES=100, MAX_CHECKS=36;
const ground=(p:Piece|undefined)=>p?.loc.kind==='hex' && !p.loc.level && !p.loc.sub ? p.loc.hex:undefined;
const ordinary=(a:Action)=>a.type==='advance'&&Array.isArray(a.units)&&a.units.length===1&&
  typeof a.to==='string'&&isGroundLoc(a.to)&&
  Object.keys(a).every(k=>['type','units','to','side','decisionId'].includes(k));

/** One bank only; supporting offers are checked now, not reserved. The next
 * call runs A1 normally and cannot command the original group to follow up. */
export function firstGateBank(engine: Reader, env: QueryEnv, menu: Menu, v: View,
  a1: Pick<ReturnType<typeof comparePhase3V20>,'action'|'incumbent'>, w?: Witness): Decision {
  const {state}=env,{scenario,map}=statics(env),own=state.attacker;
  const keep={action:a1.action};
  if(state.rulesetId!=='asl-sk1'||scenario.ssr.length!==0||hiddenPossible(scenario)||
      state.phase!=='APh'||state.result||state.sides.length!==2||menu.length>MAX_MENU||
      state.decisions.length!==1||state.decisions[0]?.kind!=='phase'||state.decisions[0].owner!==own||
      own!==v.side||v.phase!==state.phase||v.turn!==state.turn||
      a1.action!==a1.incumbent||a1.action.type!=='endPhase'||!menu.includes(a1.action)||
      !w||!w.after.includes(a1.action)) return keep;
  const pieces=Object.values(state.pieces);
  if(pieces.length>MAX_PIECES) return keep;
  const ourExited=exitedPieces(env,own);
  // Only an actual APh exit sets advanced on the off-board exited counter;
  // the existing APh cleanup clears it. No pending action is stored or used.
  if(ourExited.some(p=>p.tags.advanced===true)) return keep;
  const [goal]=scenario.victory,[seen]=v.victory;
  if(scenario.victory.length!==1||v.victory.length!==1||
      goal?.kind!=='exitForce'||seen?.kind!=='exitForce'||goal.side===own||!state.sides.includes(goal.side)||
      goal.immediate||seen.immediate||seen.side!==goal.side||seen.hsEquivalents!==goal.hsEquivalents||
      seen.smc!==goal.smc||seen.perEnemyHsExit!==goal.perEnemyHsExit||
      !Number.isSafeInteger(goal.hsEquivalents)||goal.hsEquivalents<0||
      !Number.isSafeInteger(goal.smc)||goal.smc<0||!Number.isSafeInteger(goal.perEnemyHsExit)||(goal.perEnemyHsExit??0)<=0)
    return keep;
  const rate=goal.perEnemyHsExit!, enemy=goal.side, {turns}=gameTurns(env);
  if(state.turn>=turns) return keep;
  const ours=infantryCount(env,ourExited), theirs=infantryCount(env,exitedPieces(env,enemy));
  const quota=goal.hsEquivalents+rate*ours.hs;
  if(!Number.isSafeInteger(quota)||theirs.hs>=quota&&theirs.smc>=goal.smc||
      v.exits[own]?.hs!==ours.hs||v.exits[own]?.smc!==ours.smc||
      v.exits[enemy]?.hs!==theirs.hs||v.exits[enemy]?.smc!==theirs.smc) return keep;

  // The declared rules supply one common ground gate; no scenario name or
  // literal board cell is consulted. Dynamic/alternate routes stay with A1.
  const gateRules=(scenario.exits??[]).filter(r=>r.side===own||r.side===enemy);
  const ownRule=gateRules.find(r=>r.side===own), otherRule=gateRules.find(r=>r.side===enemy);
  const gate=ownRule?.hexes?.[0];
  if(gateRules.length!==2||!gate||ownRule?.hexes?.length!==1||otherRule?.hexes?.length!==1||
      otherRule.hexes[0]!==gate||ownRule.edge||otherRule.edge||!isGroundLoc(gate)||
      !exitHexes(env,own)?.has(gate)||!exitHexes(env,enemy)?.has(gate)||!map.hex(gate)||!inPlay(env,gate))
    return keep;
  const active=(p:Piece)=>isGoodOrder(env,p)&&!isPinned(p)&&!p.tags.advanced;
  const ring=new Set([gate,...map.neighbors(gate)]);
  if(state.hexMarkers[gate]?.cc||state.hexMarkers[gate]?.melee||
      pieces.some(p=>p.side===enemy&&p.loc.kind==='hex'&&ring.has(p.loc.hex)&&
        (mmc(env,p)||smc(env,p))&&(p.loc.hex===gate||isGoodOrder(env,p)&&!isPinned(p)))) return keep;
  if(pieces.some(p=>p.side===own&&p.loc.kind==='offboard'&&p.loc.edge!=='exited'&&
      typeof p.tags.entryTurn==='number'&&p.tags.entryTurn<=state.turn)||
      menu.some(a=>a.type==='advance'&&Array.isArray(a.units)&&a.units.some(id=>{
        const p=state.pieces[String(id)];return p?.side===own&&p.loc.kind==='offboard'&&p.loc.edge!=='exited';
      }))) return keep;
  const noDuty=(p:Piece,from:string)=>!state.hexMarkers[from]?.cc&&!state.hexMarkers[from]?.melee&&
    swHeldBy(state,p.id).length===0&&!pieces.some(q=>q.side===own&&ground(q)===from&&q.tags.broken&&
      (mmc(env,q)||smc(env,q)));
  const residents=pieces.filter(p=>p.side===own&&p.loc.kind==='hex'&&p.loc.hex===gate&&(mmc(env,p)||smc(env,p)));
  if(residents.length!==1) return keep;
  const departure=residents[0]!;
  if(!mmc(env,departure)||ground(departure)!==gate||!active(departure)||!noDuty(departure,gate)||
      !exitHexes(env,own,departure.id)?.has(gate)) return keep;
  const offeredHs=infantryCount(env,[departure]).hs, raisesQuotaBy=offeredHs*rate;
  if(raisesQuotaBy<=0||!Number.isSafeInteger(quota+raisesQuotaBy)) return keep;
  const before=new Set(w.before), after=new Set(w.after);
  const exits=menu.filter(a=>ordinary(a)&&String((a.units as string[])[0])===departure.id&&
    !map.hex(String(a.to))&&map.offboardHex(String(a.to))&&
    map.offboardNeighbors(String(a.to)).onboard.includes(gate)&&before.has(a)&&!after.has(a));
  if(exits.length!==1||engine.validate(state,exits[0]!)!==null) return keep;

  const approachOffers=menu.flatMap((a,index)=>ordinary(a)&&a.to===gate?[{a,index}]:[]);
  if(approachOffers.length>MAX_CHECKS) return keep;
  const approaches=new Map<string,GateBankRecord['approaches'][number]>();
  for(const {a,index} of approachOffers) {
    const unit=String((a.units as string[])[0]), p=state.pieces[unit], from=ground(p);
    if(!p||!from||from===gate||p.side!==own||!mmc(env,p)||!active(p)||!noDuty(p,from)||
        !inPlay(env,from)||!Number.isFinite(terrainOf(env,from).mf)||!map.neighbors(gate).includes(from)||
        engine.validate(state,a)!==null||advanceTerms(env,[unit],gate).some(x=>x.cx||!Number.isFinite(x.cost))) continue;
    if(!approaches.has(unit)) approaches.set(unit,{index,unit,from});
  }
  if(new Set([...approaches.values()].map(x=>x.from)).size<2) return keep;
  return { action:exits[0]!, gateBank:{gate,departed:departure.id,offeredHs,priorHs:ours.hs,
    raisesQuotaBy,approaches:[...approaches.values()]} };
}

export function comparePhase3V20F(version:number, menu:Menu, draw:()=>number, v:View,
  engine:Reader, env:QueryEnv): ReturnType<typeof comparePhase3V20> & {gateBank?:GateBankRecord} {
  if(v.phase!=='APh') return comparePhase3V20(version,menu,draw,v);
  let witnessed:Witness|undefined;
  const base=comparePhase3V20(version,menu,draw,{...v,observeNonurgentExitCover(before,after){
    witnessed={before,after};
  }});
  const replacement=firstGateBank(engine,env,menu,v,base,witnessed);
  return replacement.gateBank ? {...base,...replacement,priced:true} : base;
}
