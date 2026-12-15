import {fourMaps,seats,type FourMap,type FrozenSeat} from './solo-four-compat';
import {comparisonRefs,type ComparisonRef} from './solo-four-support';

export const protocol='offline-asl-four-map-wo-v1';
export const repetitions=4;
export const budget=Object.freeze({decisionMs:5000,steps:6000,draws:4096});
export type Slot={index:number;repeat:number;ref:ComparisonRef;map:FourMap;as:FrozenSeat};
export const other=(side:FrozenSeat):FrozenSeat=>side==='am'?'ge':'am';
export const schedule=()=>Array.from({length:repetitions},(_,repeat)=>fourMaps.flatMap(map=>
  comparisonRefs.flatMap(ref=>seats.map(as=>({repeat,ref,map,as})))))
  .flat().map((s,index)=>({...s,index}));
export type Match={
  kind:'played'; map:FourMap; winner:FrozenSeat|null; endReason:string; steps:number; events:number;
  chain:string; nativeFacts:ReturnType<typeof import('./solo-four-compat').fourMapNativeFacts>;
  counts:Record<FrozenSeat,number>; peakMs:Record<FrozenSeat,number>;
  witness:{geSetup:boolean;amOrder:boolean;amEntry:boolean;nativeFinish:boolean};
};
export type Walkover={kind:'walkover';reason:'frozen-unsupported-native-building-conjunction'};
export type Row={slot:Slot;result:Match|Walkover};
export const hex64=/^[a-f0-9]{64}$/;
export function validMatch(r:Match,map:FourMap){
  if(r.kind!=='played'||r.map!==map||!['am','ge',null].includes(r.winner)||!r.endReason||
     !Number.isSafeInteger(r.steps)||r.steps<1||r.steps>budget.steps||!Number.isSafeInteger(r.events)||
     r.events<r.steps||!hex64.test(r.chain)||r.nativeFacts?.result?.winner!==r.winner||
     r.nativeFacts.result.reason!==r.endReason||!r.nativeFacts.conditions.length||r.witness?.nativeFinish!==true||
     !seats.every(s=>Number.isSafeInteger(r.counts[s])&&r.counts[s]>=0&&Number.isFinite(r.peakMs[s])&&
       r.peakMs[s]>=0&&r.peakMs[s]<=budget.decisionMs&&(r.counts[s]>0||r.peakMs[s]===0))||
     r.counts.am+r.counts.ge!==r.steps)throw Error('Invalid completed-match receipt');
}
export function validSmoke(r:Match){
  validMatch(r,'s29');
  const goal=r.nativeFacts.conditions[0];
  if(!seats.every(s=>r.counts[s]>0)||!r.witness.geSetup||!r.witness.amOrder||!r.witness.amEntry||
     r.endReason!=='scenario end'||goal?.kind!=='all'||goal.side!=='am'||goal.components?.length!==2||
     !goal.components.every(g=>g.kind==='controlBuildings'&&g.side==='am')||
     goal.satisfied!==goal.components.every(x=>x.satisfied)||r.winner!==(goal.satisfied?'am':'ge'))
    throw Error('S29 smoke did not reach defensible native completion with both seats');
}
/** On all three old maps L20 vs the unmodified L20 policy must be a
 * same-native-play parity pair, not a measure of increased strength. */
export function assertL20MirrorPair(left:Row|undefined,right:Row){
  const b=right.slot;
  if(b.ref!==20||b.as!=='ge'||b.map==='s29')return;
  const a=left?.slot, x=left?.result, y=right.result;
  if(!a||a.ref!==20||a.map!==b.map||a.as!=='am'||a.repeat!==b.repeat||a.index!==b.index-1||
     x?.kind!=='played'||y.kind!=='played'||x.winner!==y.winner||x.chain!==y.chain||
     x.steps!==y.steps||x.events!==y.events||x.endReason!==y.endReason)
    throw Error('L20 same-policy native mirror parity drift');
}
export function summarize(rows:readonly Row[],supports:(ref:ComparisonRef,seat:FrozenSeat)=>boolean){
  const plan=schedule();
  if(rows.length!==plan.length)throw Error('Incomplete fixed schedule');
  const summary=comparisonRefs.map(ref=>({ref, candidateWins:0, referenceWins:0, playedCandidateWins:0,
    playedReferenceWins:0, draws:0, walkovers:0, maps:fourMaps.map(map=>({map, played:0, candidateWins:0, referenceWins:0, draws:0, walkovers:0}))}));
  for(const [i,row] of rows.entries()){
    if(!row||Object.keys(row.slot).length!==5||Object.entries(plan[i]!).some(([k,v])=>row.slot[k as keyof Slot]!==v))
      throw Error('Wrong order or coverage in fixed schedule');
    const {result,slot:{map,as,ref}}=row;
    const rowSummary=summary.find(x=>x.ref===ref)!,mapSummary=rowSummary.maps.find(x=>x.map===map)!;
    const wo=map==='s29'&&!supports(ref,other(as));
    if(wo){
      if(result.kind!=='walkover'||result.reason!=='frozen-unsupported-native-building-conjunction')throw Error('Missing exact S29 WO');
      rowSummary.candidateWins++;rowSummary.walkovers++;mapSummary.walkovers++;continue;
    }
    if(result.kind!=='played')throw Error('Unexpected WO');
    validMatch(result,map);assertL20MirrorPair(rows[i-1],row);mapSummary.played++;
    if(result.winner===as){rowSummary.candidateWins++;rowSummary.playedCandidateWins++;mapSummary.candidateWins++;}
    else if(result.winner===other(as)){rowSummary.referenceWins++;rowSummary.playedReferenceWins++;mapSummary.referenceWins++;}
    else {rowSummary.draws++;mapSummary.draws++;}
  }
  return {qualifies:summary.every(x=>x.candidateWins>x.referenceWins),references:summary};
}
