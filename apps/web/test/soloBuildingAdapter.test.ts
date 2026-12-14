import { expect, test } from 'vitest';
import { newGame, SK_S7, SK_S8, SK_S19 } from '@asl/content';
import { achieved, controlState, redactState, statics } from '@asl/rules';
import type { Action } from '@asl/engine';
import { adaptBuildingObjective, buildingObjective } from '../src/ai/buildingAdapter';

const fixture = (scenario = SK_S19) => {
  const { engine, state } = newGame(scenario, 'building-unit');
  const view = redactState(engine,state,'ge');
  const env = engine.env(view);
  const options = engine.legalActions(view,'ge');
  const context = {
    scenarioId:scenario.id, victory:scenario.victory, control:{...controlState(env).hexes},
    board:'y', allHexes:[...statics(env).map.hexes()].map(h=>h.id), moving:[], exits:{},
    exitHexes:[], side:'ge', phase:view.phase, turn:view.turn, turns:scenario.turns, pieces:view.pieces,
  };
  return {env,engine,options,context};
};
test('existing objectives retain the identical menu and view',()=>{
  for (const s of [SK_S7,SK_S8]) {
    const {env,context,options}=fixture(s);
    const out=adaptBuildingObjective(env,context,options);
    expect(out.context).toBe(context);
    expect(out.options).toBe(options);
  }
});
test('one waypoint per building; exact control and every footprint cell remain visible',()=>{
  const {env,context,options}=fixture();
  const out=adaptBuildingObjective(env,context,options);
  const b=out.context.buildings!;
  expect(b.original).toEqual(SK_S19.victory);
  expect(b.quota).toBe(6);
  expect(out.context.goals).toHaveLength(b.sites.length);
  for (const [i,s] of b.sites.entries()) {
    expect(s.hexes).toEqual([...statics(env).map.hexes()].filter(h=>h.buildingId===s.id).map(h=>h.id).sort());
    expect(out.context.control[out.context.goals![i]!]).toBe(controlState(env).buildings[s.id]);
  }
  expect(b.sites.filter(s=>s.owner===b.side).length>=b.quota).toBe(achieved(env,SK_S19.victory[0]!));
  expect(out.options).toBe(options);
});
test('same board and rules with a renamed scenario give identical scoring data',()=>{
  expect(buildingObjective(fixture({...SK_S19,id:'alias'}).env)).toEqual(buildingObjective(fixture().env));
});
test('a squad and half squad count once each; leader is not a third MMC',()=>{
  const {env,engine}=fixture();
  const state=structuredClone(env.state);
  for(const id of ['ge.548','ge.238h','ge.L80']) {
    const p=Object.values(state.pieces).find(p=>p.defId===id)!;
    p.loc={kind:'offboard',edge:'exited'};
  }
  expect(buildingObjective(engine.env(state))).toMatchObject({quota:8,exitedMmc:2});
});
test('fallback retains offered scoring object identity and ignores non-scoring exits',()=>{
  const {env,engine,context}=fixture();
  const state=structuredClone(env.state);
  const menu:Action[]=['ge.L80','ge.238h'].map(id=>{
    const p=Object.values(state.pieces).find(p=>p.defId===id)!;
    p.loc={kind:'hex',hex:'yL5'};
    return {type:'move.exit',side:'ge',decisionId:'fixture',unit:p.id};
  });
  const result=adaptBuildingObjective(engine.env(state),context,menu);
  expect(result.options).toHaveLength(1);
  expect(result.options[0]).toBe(menu[1]);
});
test('incoming activation, real board step and Advance outrank pass on either side',()=>{
  const {env,context}=fixture();
  const pass={type:'endPhase',side:'ge',decisionId:'fixture'};
  for (const side of ['am','ge']) {
    const id=Object.values(env.state.pieces).find(p=>p.side===side&&p.loc.kind==='offboard'&&p.tags.entryTurn===1)!.id;
    const c={...context,side,moving:[id]};
    for (const type of ['move.start','move.step','advance']) {
      const offer={type,side,decisionId:'fixture',units:[id],to:'yL5'};
      const menu=[{...pass,side},offer];
      const result=adaptBuildingObjective(env,c,menu);
      expect(result.options).toHaveLength(1);
      expect(result.options[0]).toBe(offer);
    }
  }
});
test('exit start only when enabled; possible later surcharge does not change current quota',()=>{
  const {env,context,engine}=fixture();
  for (const turn of [3,4,6]) {
    const state=structuredClone(env.state);
    state.turn=turn;
    const p=Object.values(state.pieces).find(p=>p.defId==='ge.548')!;
    p.loc={kind:'hex',hex:'yL5'};
    const menu=[{type:'move.start',decisionId:'fixture',side:'ge',units:[p.id]},
      {type:'endPhase',decisionId:'fixture',side:'ge'}];
    expect(adaptBuildingObjective(engine.env(state),{...context,turn},menu).options.length).toBe(turn>=4?1:2);
    const v=adaptBuildingObjective(engine.env(state),{...context,side:'am',turn},[]).context;
    expect(v.boardRules?.pressure).toBe(turn>=4);
    expect(v.buildings?.quota).toBe(6);
  }
});
test('effective public overrides, not original printed features, drive projected graph',()=>{
  const {env,context}=fixture();
  const b=adaptBuildingObjective(env,context,[]).context.boardRules!;
  expect(b.impassable.has('yS8')).toBe(true);
  expect(b.terrain.yCC6).toBe('open');
});
test('CC and even a broken opposing participant block control across the entire footprint',()=>{
  const {env,context,engine}=fixture();
  const {map}=statics(env);
  const id=buildingObjective(env)!.sites[0]!.id;
  const h=[...map.hexes()].find(h=>!h.buildingId)!;
  // Synthetic second cell added only to the fixture projection; never alter engine statics.
  const proxy={...env,statics:{...statics(env),map:{...map,hex:map.hex.bind(map),hexes:()=>[...map.hexes()].map(x=>x.id===h.id?{...x,buildingId:id}:x)}}};
  const state=structuredClone(env.state);
  const p=Object.values(state.pieces).find(p=>p.defId==='ge.238h')!;
  p.loc={kind:'hex',hex:h.id};
  p.tags.broken=true;
  const scoring=buildingObjective({...engine.env(state),statics:proxy.statics},'am')!.sites[0]!;
  expect(scoring.hexes).toContain(h.id);
  expect(scoring.blocked).toBe(true);
  expect(buildingObjective({...engine.env(state),statics:proxy.statics},context.side)!.sites[0]!.blocked).toBe(false);
  state.hexMarkers[h.id]={cc:true};
  expect(buildingObjective({...engine.env(state),statics:proxy.statics},context.side)!.sites[0]!.blocked).toBe(true);
});
