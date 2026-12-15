import assert from 'node:assert/strict';
import test from 'node:test';
import {Engine,type GameState} from '@asl/engine';
import {SK_S19,SK_S29,S29_P1,S29_OTHER_BUILDINGS,rulesetFor,staticsFor} from '@asl/content';
import {PHASE_DECISION,redactState,statics,type VictoryCondition} from '@asl/rules';
import {adaptBuildingObjective,buildingObjective} from '../apps/web/src/ai/buildingAdapter';
import {candidateBuildingObjective} from '../apps/web/src/ai/candidateBuildingAdapter';
import {fourMapEngine,fourMapNativeFacts,fourMapSeats,type FourContext,type FrozenSeat} from './solo-four-compat';
import {frozenVersions,pickFourMapFrozen,pickFourMapCandidate} from './solo-four-chooser-preflight';

const menuState=(c:FourContext,side:FrozenSeat):GameState=>{
  const id='detached-piece',hex=c.allHexes[Math.floor(c.allHexes.length/2)]!;
  return {rulesetId:c.engine.ruleset.id,scenarioId:c.scenario.id,seq:0,turn:3,phase:'APh',attacker:side,
    sides:c.scenario.sides.map(s=>s.side),pieces:{[id]:{id,side,defId:side==='am'?'am.747':'ge.447',loc:{kind:'hex',hex},tags:{}}},
    hexMarkers:{},decisions:[{id:'detached-decision',kind:PHASE_DECISION,owner:side,deadlineClass:'turn',data:{phase:'APh'}}],
    rng:{s:[0,0,0,0]},result:null,ext:{}};
};
const owned=(c:FourContext,state:GameState,am:readonly string[])=>{
  const collect=(g:VictoryCondition):string[]=>g.kind==='controlBuildings'?g.buildings:
    g.kind==='all'||g.kind==='any'?g.of.flatMap(collect):[];
  return {...state,ext:{...state.ext,'sk1.control':{hexes:{},buildings:Object.fromEntries(
    c.scenario.victory.flatMap(collect).map(id=>[id,am.includes(id)?'am':'ge']))}}};
};
test('S29 native board w, precise playable cells, SK2 counters, both seats, unchanged local S19 engine',()=>{
  const s=fourMapEngine('s29'),local=fourMapEngine('s19');
  assert.equal(s.scenario,SK_S29);assert.equal(s.board,'w');assert.equal(s.engine.ruleset.id,'asl-sk2');
  const boardView=statics(s.engine.env(menuState(s,'am')));
  assert.equal(s.allHexes.length,189);assert.equal(Array.from(boardView.map.hexes()).length,189);
  assert.deepEqual(new Set(s.allHexes),new Set(Array.from(boardView.map.hexes(),h=>h.id)));
  for(const force of s.scenario.forces)for(const u of force.units){
    assert.ok(boardView.counters[u.def]);
    for(const id of u.withSw??[])assert.ok(boardView.counters[id]);
  }
  assert.equal(local.scenario,SK_S19);assert.equal(local.engine.ruleset.id,'offline-s19-group-window-v2');
  assert.deepEqual(fourMapSeats().filter(x=>x.map==='s29').map(x=>x.seat),['am','ge']);
  assert.equal(fourMapSeats().length,8);
});
test('native terminal truth table: P1 + 5 wins; P1 + 4 and no P1 + 6 fail',()=>{
  const c=fourMapEngine('s29'),n=menuState(c,'am');
  const end={...n,turn:c.scenario.turns,phase:'CCPh',decisions:[]};
  const cases=[
    {mine:[S29_P1,...S29_OTHER_BUILDINGS.slice(0,5)],held:[1,5],met:true,focus:0},
    {mine:[S29_P1,...S29_OTHER_BUILDINGS.slice(0,4)],held:[1,4],met:false,focus:1},
    {mine:S29_OTHER_BUILDINGS.slice(0,6),held:[0,6],met:false,focus:0},
  ];
  assert.ok(S29_OTHER_BUILDINGS.length>=6);
  for(const x of cases){
    const state=owned(c,end,x.mine);
    const facts=fourMapNativeFacts(c,state);
    assert.deepEqual(facts.conditions.map(o=>o.satisfied),[x.met]);
    assert.deepEqual(facts.conditions[0]!.components?.map(o=>o.satisfied),[x.held[0]!==0,x.held[1]!>=5]);
    assert.equal(facts.result,null); // Inspection does not adjudicate or fabricate a terminal event.
    for(const side of ['am','ge'] as const){
      const lens=candidateBuildingObjective(c.engine.env(redactState(c.engine,state,side)),side)!;
      assert.deepEqual(lens.conjunction.components.map(o=>o.quota),[1,5]);
      assert.deepEqual(lens.conjunction.components.map(o=>o.held),x.held);
      assert.equal(lens.conjunction.focus,x.focus);
      assert.equal(lens.conjunction.satisfied,x.met);
      assert.equal(lens.original[0]?.kind,'all');
      assert.deepEqual(lens.conjunction.components[0]!.sites.map(s=>s.id),[S29_P1]);
      assert.deepEqual(lens.conjunction.components[1]!.sites.map(s=>s.id),S29_OTHER_BUILDINGS);
    }
    assert.equal(buildingObjective(c.engine.env(state)),undefined); // incumbent untouched.
  }
});
test('same native compound lens on renamed scenario, no S29-ID preference or engine rule mutation',()=>{
  const c=fourMapEngine('s29'),s=owned(c,menuState(c,'am'),S29_OTHER_BUILDINGS.slice(0,6));
  const clone={...c.scenario,id:'unrelated-native-card'};
  const other=new Engine(rulesetFor(clone),staticsFor(clone,{los:'pixel'}));
  const r={...s,scenarioId:clone.id};
  assert.deepEqual(candidateBuildingObjective(c.engine.env(s)),candidateBuildingObjective(other.env(r)));
  assert.deepEqual(statics(c.engine.env(s)).scenario.victory,SK_S29.victory);
});
test('new candidate admits detached native multichoice on S29; unchanged references visibly do not',()=>{
  const c=fourMapEngine('s29');
  for(const seat of ['am','ge'] as const){
    const s=menuState(c,seat);
    const legal=c.engine.legalActions(redactState(c.engine,s,seat),seat);
    assert.ok(legal.length>1,'must exercise a genuine native multichoice');
    for(const version of frozenVersions)assert.throws(()=>pickFourMapFrozen(c,s,version,()=>0.5),/Unsupported objective/);
    const a=pickFourMapCandidate(c,s,()=>0.5);
    assert.equal(a.chosen.side,seat);
    assert.ok(a.legal.includes(a.chosen)); // building lens never synthesizes a native action.
    assert.equal(c.engine.validate(s,a.chosen),null);
  }
});
test('unchanged L20 on existing maps, both seats: candidate pick, menu and draw counts exactly agree',()=>{
  for(const map of ['s7','s8','s19'] as const){
    const c=fourMapEngine(map);
    for(const seat of ['am','ge'] as const){
      const s=menuState(c,seat),e=c.engine.env(s);
      assert.equal(candidateBuildingObjective(e),undefined);
      if(map==='s19'){
        assert.equal(buildingObjective(e)?.quota,6);assert.equal(buildingObjective(e)?.perEnemyExit,1);
      }else assert.equal(buildingObjective(e),undefined);
      for(const draw of [0,0.61,0.99]){
        let a=0,b=0;
        assert.deepEqual(pickFourMapCandidate(c,s,()=>{a++;return draw;}),pickFourMapFrozen(c,s,20,()=>{b++;return draw;}));
        assert.equal(a,b);
      }
    }
  }
});
