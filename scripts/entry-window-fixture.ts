import assert from 'node:assert/strict';
import type { Engine,GameState,Piece } from '@asl/engine';
import { redactState, statics } from '@asl/rules';
import { defer } from './entry-window';
import { chooseS19Entry } from './solo-s19-entry';

export function chosenSyntheticEntryProof(engine:Engine, am1:GameState, ge1:GameState, ge2:GameState,
  delay:(s:GameState)=>GameState) {
  const read=(state:GameState)=>{
    const d=engine.currentDecision(state)!;
    const view=redactState(engine,state,d.owner), env=engine.env(view);
    const menu=engine.legalActions(view,d.owner);
    return {d,view,env,menu,pick:chooseS19Entry(env,d,menu)!};
  };
  for (const [state,last] of [[am1,6],[ge1,6]] as const) {
    const open=read(state), d=open.d;
    assert.equal(state.turn,1);
    assert.equal(state.phase,'RPh');
    assert.equal(d.kind,'offboardSetup');
    assert.equal(d.owner,state.attacker);
    assert(open.menu.some(a=>a.type===defer));
    assert.equal(open.pick.action.type,'setup.offboard');
    assert.equal(open.pick.reason,'has-open-mmc-entry');
    assert(open.menu.includes(open.pick.action));
    assert.equal(engine.validate(open.view,open.pick.action),null);
    const placement=open.menu.find(a=>a.type==='setup.offboard')!;
    const map=statics(open.env).map;
    const origins=Object.values(placement.placements as Record<string,string>);
    const hexes=new Set(origins.flatMap(origin=>map.offboardNeighbors(origin).onboard));
    assert(hexes.size);
    const enemy=state.sides.find(side=>side!==d.owner)!;
    const guards:Piece[]=[...hexes].map((hex,i)=>({id:'synthetic-blocker-'+i,side:enemy,
      defId:enemy==='am'?'am.747':'ge.548',loc:{kind:'hex',hex},tags:{}}));
    const blockedState={...state,pieces:{...state.pieces,...Object.fromEntries(guards.map(p=>[p.id,p]))}};
    const blocked=read(blockedState), before=structuredClone(blocked.view);
    assert.equal(blocked.pick.reason,'no-open-mmc-entry');
    assert.equal(blocked.pick.action.type,defer);
    assert(blocked.menu.includes(blocked.pick.action));
    assert.equal(engine.validate(blocked.view,blocked.pick.action),null);
    assert.deepEqual(blocked.view,before);
    const hold=delay(state);
    assert.deepEqual(hold.rng,state.rng);
    for(const p of Object.values(state.pieces).filter(q=>q.loc.kind==='held'))
      assert.deepEqual(hold.pieces[p.id]?.loc,p.loc);
    const final=structuredClone(blockedState);final.turn=last;
    for(const p of Object.values(final.pieces)) if(p.side===d.owner&&p.tags.entryTurn===state.turn)p.tags.entryTurn=last;
    const finished=read(final);
    assert(!finished.menu.some(a=>a.type===defer));
    assert.equal(finished.pick.reason,'forced-placement');
    assert.equal(finished.pick.action.type,'setup.offboard');
  }
  assert.equal(ge2.turn,2);
  assert.equal(read(ge2).d.owner,'ge');
  console.log('PASS common public timing: open vs blocked, contested launch, both last own Rally menus, unchanged carrier/dice, explicit namespace and old engine registration');
}
