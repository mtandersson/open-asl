import assert from 'node:assert/strict';
import test from 'node:test';
import {forcePieceIds,OFFBOARD_SETUP_DECISION,PHASE_DECISION,redactState,SETUP_DECISION,statics} from '@asl/rules';
import type {GameState} from '@asl/engine';
import {fourMapEngine,fourMaps,seats} from './solo-four-compat';
import {pickFourMapCandidate} from './solo-four-chooser-preflight';
import {comparisonRefs,detachedAdvance,unsupportedS29} from './solo-four-support';
import {assertAttempt,parseMode,pack,unpack,validateRelease} from './solo-four-qualification';
import {assertL20MirrorPair,budget,other,protocol,schedule,summarize,validSmoke,type Match,type Row} from './solo-four-schedule';

test('96 immutable prospective slots, four paired repetitions per map/reference, no choices after results',()=>{
  const plan=schedule();
  assert.equal(plan.length,96);
  for(const ref of comparisonRefs)for(const map of fourMaps){
    const same=plan.filter(r=>r.ref===ref&&r.map===map);
    assert.deepEqual(same.map(x=>[x.repeat,x.as]),[[0,'am'],[0,'ge'],[1,'am'],[1,'ge'],[2,'am'],[2,'ge'],[3,'am'],[3,'ge']]);
  }
});
test('all six exact frozen objectives fail a native S29 advance; not a mode bypass',()=>{
  for(const ref of comparisonRefs)for(const side of seats)assert.equal(unsupportedS29(ref,side),true);
  for(const args of [[],['worker'],['next','1'],['probe','next']])assert.throws(()=>parseMode(args));
  assert.equal(parseMode(['describe']),'describe');
});
const native=(map:Match['map'],winner:Match['winner']):Match=>({
  kind:'played',map,winner,endReason:'scenario end',steps:2,events:5,chain:'a'.repeat(64),
  counts:{am:1,ge:1},peakMs:{am:8,ge:11},
  witness:{geSetup:true,amOrder:true,amEntry:true,nativeFinish:true},
  nativeFacts:{result:{winner,reason:'scenario end'},conditions:[{kind:'all',side:'am',satisfied:winner==='am',components:[
    {kind:'controlBuildings',side:'am',satisfied:winner==='am'},{kind:'controlBuildings',side:'am',satisfied:true}]}]},
});
test('WO separate from played, all maps count equally, strict win vs every reference, no per-map veto',()=>{
  const wins=schedule().map(slot=>({slot,result:slot.map==='s29'?{
    kind:'walkover',reason:'frozen-unsupported-native-building-conjunction'}:native(slot.map,slot.ref===20?'am':slot.map==='s7'?other(slot.as):slot.as)} satisfies Row));
  const result=summarize(wins,()=>false);
  assert.equal(result.qualifies,true);
  for(const r of result.references){
    assert.equal(r.walkovers,8);
    assert.equal(r.playedCandidateWins,r.ref===20?12:16);
    assert.equal(r.playedReferenceWins,r.ref===20?12:8);
    assert.equal(r.candidateWins,r.ref===20?20:24);
    assert.equal(r.referenceWins,r.ref===20?12:8);
    assert.equal(r.maps.find(x=>x.map==='s29')!.played,0);
  }
  const tied=wins.map(r=>r.slot.ref===16&&r.slot.map==='s8'?{...r,result:native(r.slot.map,other(r.slot.as))}:r);
  assert.equal(summarize(tied,()=>false).qualifies,false);
  assert.throws(()=>summarize(wins.slice(0,-1),()=>false),/Incomplete/);
  const duplicate=wins.slice();duplicate[1]=duplicate[0]!;
  assert.throws(()=>summarize(duplicate,()=>false),/Wrong order/);
  assert.throws(()=>summarize(wins,()=>true),/Unexpected WO/);
  const falseWO=wins.slice();falseWO[0]={slot:falseWO[0]!.slot,result:wins.find(r=>r.result.kind==='walkover')!.result};
  assert.throws(()=>summarize(falseWO,()=>false),/Unexpected WO/);
});
test('same-policy L20 mirrored labels are irrelevant; native winner/action history drift stops scoring',()=>{
  const [a,b]=schedule().filter(x=>x.ref===20&&x.map==='s7');
  const left={slot:a!,result:native('s7','am')},right={slot:b!,result:native('s7','am')};
  assert.doesNotThrow(()=>assertL20MirrorPair(left,right));
  assert.throws(()=>assertL20MirrorPair(left,{...right,result:native('s7','ge')}),/parity drift/);
  assert.throws(()=>assertL20MirrorPair(left,{...right,result:{...right.result,chain:'f'.repeat(64)}}),/parity drift/);
  assert.throws(()=>assertL20MirrorPair(undefined,right),/parity drift/);
});
test('worker custody matches coordinator PID, exact frozen hashes and canonical next job',()=>{
  const exact={pid:123,source:'a'.repeat(40),tree:'b'.repeat(40),bundle:'c'.repeat(64),
    job:{kind:'slot' as const,slot:schedule()[0]!}};
  assert.doesNotThrow(()=>assertAttempt(structuredClone(exact),exact));
  for(const changed of [{...exact,pid:124},{...exact,bundle:'f'.repeat(64)},{...exact,source:'f'.repeat(40)},
    {...exact,tree:'f'.repeat(40)},{...exact,job:{kind:'smoke'}},{...exact,job:{kind:'slot',slot:schedule()[1]}},
    {...exact,unknown:true},undefined])assert.throws(()=>assertAttempt(changed,exact),/Unregistered/);
});
test('native smoke gate refuses synthetic absence, mismatched terminal result, and ticks over 5 seconds',()=>{
  const r=native('s29','am');
  assert.doesNotThrow(()=>validSmoke(r)); // Receipt validator only: no game ran.
  assert.throws(()=>validSmoke({...r,witness:{...r.witness,amEntry:false}}),/witness|completion/);
  assert.throws(()=>validSmoke({...r,peakMs:{am:budget.decisionMs+0.001,ge:0}}),/receipt/);
  assert.throws(()=>validSmoke({...r,winner:'ge'}),/receipt/);
  assert.throws(()=>validSmoke({...r,nativeFacts:{...r.nativeFacts,conditions:[{...r.nativeFacts.conditions[0]!,components:[
    {kind:'controlBuildings',side:'am',satisfied:false},{kind:'controlBuildings',side:'am',satisfied:true}]}]}}),/completion/);
});
test('explicit local release requires three unique same-source/tree/bundle approvals; records bind exact canonical bytes',()=>{
  const id={bundle:'a'.repeat(64),source:'b'.repeat(40),tree:'c'.repeat(40)};
  // Fabricated inert literals only; no actual seeds or release artifacts.
  const r={...id,protocol,seedCommitment:'d'.repeat(64),approvals:['scope','code','risk'].map(reviewer=>
    ({...id,reviewer,decision:'APPROVE' as const}))};
  assert.doesNotThrow(()=>validateRelease(r,id));
  assert.throws(()=>validateRelease({...r,approvals:r.approvals.slice(1)},id));
  assert.throws(()=>validateRelease({...r,approvals:[r.approvals[0]!,r.approvals[0]!,r.approvals[2]!]},id));
  assert.throws(()=>validateRelease(r,{...id,bundle:'5'.repeat(64)}));
  const is='e'.repeat(64),x=JSON.stringify(pack(is,{clock:4}))+'\n';
  assert.deepEqual(unpack(is,x),{clock:4});
  assert.throws(()=>unpack(is,x.replace('"clock":4','"clock":5')));
  assert.throws(()=>unpack(is,x+'\n'));
  assert.throws(()=>unpack('f'.repeat(64),x));
});
test('S29 detached full native GE setup and AM north entry order preserve exact roster, flags and legality',()=>{
  const c=fourMapEngine('s29'),base=detachedAdvance(c,'ge');
  const pieces:GameState['pieces']={};
  c.scenario.forces.forEach((f,fi)=>f.units.forEach((u,ui)=>forcePieceIds(f.side,fi,ui,u.def,u.count).forEach(id=>{
    const loc=f.setup.kind==='enter'?{kind:'offboard' as const,edge:f.setup.edge}:{kind:'offboard' as const,edge:'setup'};
    const tags:GameState['pieces'][string]['tags']=f.setup.kind==='enter'?{force:fi,entryTurn:f.setup.turn,entryEdge:f.setup.edge}:{force:fi};
    pieces[id]={id,defId:u.def,side:f.side,loc,tags};
    (u.withSw??[]).forEach((def,i)=>{
      const sw=id+'.sw'+(i+1);pieces[sw]={id:sw,defId:def,side:f.side,loc:{kind:'held',by:id},tags:{}};
    });
  })));
  const make=(phase:string,side:'am'|'ge',kind:string):GameState=>({
    ...base,pieces,turn:1,phase,attacker:'am',decisions:[{id:'detached-'+kind,kind,owner:side,deadlineClass:'turn',data:{phase,stage:'first'}}],
  });
  const ge=make('setup','ge',SETUP_DECISION), am=make('RPh','am',OFFBOARD_SETUP_DECISION);
  for(const [s,side,kind] of [[ge,'ge','setup.place'],[am,'am','setup.offboard']] as const){
    const a=pickFourMapCandidate(c,s,()=>0.5).chosen;
    assert.equal(a.type,kind);
    assert.equal(c.engine.validate(s,a),null);
    const cells=Object.values(a.placements as Record<string,string>);
    assert.equal(cells.length,side==='ge'?14:15);
    const map=statics(c.engine.env(s)).map;
    if(side==='ge')assert.ok(cells.every(x=>map.hex(x)&&Number(x.match(/\d+$/)?.[0])<=8));
    else {
      const north=new Set(map.offboard('N').map(x=>x.id));
      assert.ok(cells.every(x=>north.has(x)));
      assert.ok(map.edge('N').includes('wG10')&&!map.edge('N').includes('wG1'));
    }
  }
});
test('S29 detached SK2 ordinary and ordnance menus are real and full-state valid before a pick',()=>{
  const c=fourMapEngine('s29'),base=detachedAdvance(c,'am');
  const map=statics(c.engine.env(base)).map;
  const n=detachedAdvance(c,'am');
  let witness=false;
  for(const hex of ['wO3','wP1','wP2'])for(const from of map.neighbors(hex)){
    const state:GameState={...n,phase:'PFPh',pieces:{
      hero:{id:'hero',side:'am',defId:'am.747',loc:{kind:'hex',hex:from},tags:{}},
      baz:{id:'baz',side:'am',defId:'am.BAZ44',loc:{kind:'held',by:'hero'},tags:{}},
      guard:{id:'guard',side:'ge',defId:'ge.447',loc:{kind:'hex',hex},tags:{}},
    },decisions:[{id:'detached-fire',owner:'am',kind:PHASE_DECISION,deadlineClass:'turn',data:{phase:'PFPh'}}]};
    const legal=c.engine.legalActions(redactState(c.engine,state,'am'),'am');
    const baz=legal.find(a=>a.type==='fire.ordnance'&&(a.shot as {weapon:string}).weapon==='baz');
    if(!baz||!legal.some(a=>a.type==='fire'))continue;
    assert.equal(c.engine.validate(state,baz),null);
    assert.equal(c.engine.validate(state,pickFourMapCandidate(c,state,()=>0.5).chosen),null);
    witness=true;break;
  }
  assert.ok(witness);
});
