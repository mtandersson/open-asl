/** All live game creation is confined to the gated four-map worker. */
import {createHash} from 'node:crypto';
import {mulberry} from '../packages/content/src/randomPlay';
import type {GameState,Action} from '@asl/engine';
import {moveState,hexOfLoc,statics} from '@asl/rules';
import {fourMapEngine,fourMapNativeFacts,seats,type FourMap,type FrozenSeat} from './solo-four-compat';
import {pickFourMapCandidate,pickFourMapFrozen} from './solo-four-chooser-preflight';
import {budget,protocol,type Slot,type Match} from './solo-four-schedule';
export const sha=(s:string|Buffer)=>createHash('sha256').update(s).digest('hex');
export type Job={kind:'smoke'}|{kind:'slot';slot:Slot};
type SeatCounts=Record<FrozenSeat,number>;
type Failure='deadline'|'illegal'|'step-limit'|'native-or-policy';
export class GameFault extends Error {constructor(readonly reason:Failure){super(reason);}}
const now=()=>process.hrtime.bigint();
const cap=BigInt(budget.decisionMs)*1_000_000n;
const mapFor=(job:Job):FourMap=>job.kind==='smoke'?'s29':job.slot.map;
function gameKey(job:Job,source:string,fresh:string){
  // Seat flip intentionally omitted; distinct domains for smoke and each
  // fixed matchup cell repetition. Worker never sends this key back.
  return [protocol,source,fresh,job.kind==='smoke'?'smoke':`${job.slot.map}/${job.slot.ref}/${job.slot.repeat}`].join('/');
}
function arm(job:Job,a:FrozenSeat){
  return job.kind==='smoke'||a===job.slot.as?'candidate':job.slot.ref;
}
export function runFourGame(job:Job,source:string,fresh:string,pulse:BigInt64Array):Match {
  const map=mapFor(job), c=fourMapEngine(map),{engine,scenario}=c;
  const key=gameKey(job,source,fresh);
  const init=engine.createGame({scenarioId:scenario.id,sides:scenario.sides.map(x=>x.side),
    attacker:scenario.firstSide,seed:sha('engine/'+key)});
  const chain=createHash('sha256'), counts:SeatCounts={am:0,ge:0}, peakMs:SeatCounts={am:0,ge:0};
  const ordinals:SeatCounts={am:0,ge:0};
  const witness={geSetup:false,amOrder:false,amEntry:false,nativeFinish:false};
  chain.update(JSON.stringify(init.events)+'\n');
  let steps=0, events=init.events.length, state=init.state;
  while(!state.result){
    if(steps>=budget.steps)throw new GameFault('step-limit');
    const t0=now();
    Atomics.store(pulse,0,t0);
    const d=engine.currentDecision(state);
    if(!d||!seats.includes(d.owner as FrozenSeat))throw new GameFault('native-or-policy');
    const actor=d.owner as FrozenSeat, who=arm(job,actor);
    let used=0, random:(()=>number)|undefined;
    const draw=()=>{
      if(++used>budget.draws)throw new GameFault('step-limit');
      random??=mulberry(Number.parseInt(sha('choices/'+key+'/'+actor+'/'+ordinals[actor]).slice(0,8),16));
      return random();
    };
    const picked=who==='candidate'?pickFourMapCandidate(c,state,draw):pickFourMapFrozen(c,state,who,draw);
    if(!picked.timing)ordinals[actor]++;
    const action=picked.chosen;
    if(engine.validate(state,action)!==null)throw new GameFault('illegal');
    const entry=map==='s29'&&actor==='am'&&state.turn===1&&action.type==='move.step'&&
      s29EntryCandidate(state,action,c);
    const next=engine.submit(state,action); // validate + native resolution + automatic actions, before time stops
    const elapsed=now()-t0;
    if(elapsed<0||elapsed>cap)throw new GameFault('deadline');
    Atomics.store(pulse,0,0n);
    if(next.state.seq<=state.seq||!next.events.length)throw new GameFault('illegal');
    if(map==='s29'){
      witness.geSetup||=actor==='ge'&&action.type==='setup.place';
      witness.amOrder||=actor==='am'&&state.turn===1&&action.type==='setup.offboard';
      if(entry){
        const units=moveState(engine.env(state))?.units??[];
        witness.amEntry||=units.some(id=>next.state.pieces[id]?.loc.kind==='hex');
      }
    }
    const ms=Number(elapsed)/1_000_000;
    counts[actor]++;peakMs[actor]=Math.max(peakMs[actor],ms);
    steps++;events+=next.events.length;
    chain.update(JSON.stringify(action)+'\n'+JSON.stringify(next.events)+'\n');
    state=next.state;
  }
  if(![...seats,null].includes(state.result.winner as FrozenSeat|null))throw new GameFault('illegal');
  witness.nativeFinish=true;
  return {kind:'played',map,winner:state.result.winner as FrozenSeat|null,
    endReason:state.result.reason,steps,events,chain:chain.digest('hex'),counts,peakMs,witness,nativeFacts:fourMapNativeFacts(c,state)};
}

function s29EntryCandidate(state:GameState,action:Action,c:ReturnType<typeof fourMapEngine>){
  const env=c.engine.env(state),ms=moveState(env);
  return !!ms?.units.some(id=>state.pieces[id]?.loc.kind==='offboard')&&
    typeof action.to==='string'&&statics(env).map.edge('N').includes(hexOfLoc(action.to));
}
