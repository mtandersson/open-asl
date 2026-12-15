import { expect, test, vi } from 'vitest';
import { newGame, SK_S8, SK_S19 } from '@asl/content';
import type { Action, GameState, Piece } from '@asl/engine';
import { controlState, exitedPieces, infantryCount, redactState, statics, type ScenarioDef } from '@asl/rules';
import { chooseArm, parseArm } from '../../../scripts/solo-triple-arm';
import { comparePhase3V20 } from '../src/ai/phase3v20';
import { comparePhase3V20E, crossesThreshold, directExitShape } from '../src/ai/phase3v20e';

const gate = 'yQ10', near = ['yQ9','yR9','yP9'] as const;
const infantry = (id: string, defId: string, hex: string, tags: Piece['tags'] = {}): Piece =>
  ({ id, defId, side: defId.split('.')[0]!, loc: { kind: 'hex', hex }, tags });
const exited = (p:Piece):Piece => ({...p,loc:{kind:'offboard',edge:'exited'}});
const squad=infantry('counter','ge.447',gate), half=infantry('cover','ge.237h',gate);
const amSquad=infantry('staged','am.747',near[0]);
const amHalf=infantry('extra','am.337h',near[1]);
const amLeader=exited(infantry('leader','am.L81',gate));
const all=[squad,half,amSquad,amHalf,amLeader];
const no = { hs:0, smc:0 };
function fixture(lineup:readonly Piece[]=all, sc:ScenarioDef=SK_S8, turn=2,
  phase='APh', moving:readonly string[]=[], side='ge') {
  const {engine,state}=newGame(sc,'bank-static',{los:'pixel'});
  const movingState=moving.length ? { 'sk1.move':{hex:gate,units:[...moving],
    allowance:Object.fromEntries(moving.map(id=>[id,4])),spent:Object.fromEntries(moving.map(id=>[id,0])),
    roadOnly:false,trail:[]} } : {};
  const view=redactState(engine,{...state,turn,attacker:side,phase,
    pieces:Object.fromEntries(lineup.map(p=>[p.id,p])),ext:{...state.ext,...movingState},
    decisions:[{kind:'phase',owner:side,id:'fixture',deadlineClass:'turn',data:{phase}}]} as GameState,side);
  const env=engine.env(view);
  const c={scenarioId:sc.id,board:sc.boards[0]!.board,allHexes:[...statics(env).map.hexes()].map(h=>h.id),
    turn,turns:sc.turns,phase,side,victory:sc.victory,pieces:view.pieces,
    moving:[...moving],current:moving.length?gate:undefined,met:false,goals:[],
    exits:Object.fromEntries(view.sides.map(s=>[s,infantryCount(env,exitedPieces(env,s))])),
    control:controlState(env).hexes,exitHexes:sc.exits?.filter(x=>x.side===side).flatMap(x=>x.hexes??[])??[]};
  const menu=engine.legalActions(view,side);
  const a1=(m:readonly Action[]=menu) => comparePhase3V20(20,m,()=>0.23,c);
  const run=(m:readonly Action[]=menu) => comparePhase3V20E(20,m,()=>0.23,c,engine,env);
  return {engine,env,view,c,menu,a1,run};
}

test('discriminate exactly when one bank raises the HS threshold beyond staged supply', () => {
  expect(crossesThreshold({hs:0,smc:1},{hs:3,smc:0},2,1,1)).toBe(false); // 3 still meets 3
  expect(crossesThreshold({hs:0,smc:1},{hs:3,smc:0},2,1,2)).toBe(true);
  expect(crossesThreshold(no,{hs:3,smc:0},2,1,2)).toBe(false);
  expect(crossesThreshold({hs:2,smc:1},no,2,1,2)).toBe(false); // A1's urgent case
  expect(crossesThreshold(no,{hs:1,smc:1},2,1,2)).toBe(false);
  expect(crossesThreshold(no,{hs:2,smc:1},2,1,0)).toBe(false);
});

test('restore only a real positive Advance exit suppressed by nonurgent cover; keep a guard on the gate', () => {
  for (const id of [SK_S8.id,'renamed-fixture']) {
    const f=fixture(all,{...SK_S8,id});
    const stop=vi.spyOn(f.engine,'submit');
    const before=structuredClone(f.view), menuBefore=structuredClone(f.menu);
    const a=vi.fn(()=>0.23), e=vi.fn(()=>0.23);
    const base=chooseArm(parseArm('L20A1'),20,f.menu,a,f.c,f.engine,f.env);
    const out=chooseArm(parseArm('L20E'),20,f.menu,e,f.c,f.engine,f.env);
    expect(base.action).not.toBe(out.action);
    expect(out.incumbent).toBe(base.action);
    expect(out.banking).toMatchObject({guard:'L14B.cover',source:'advance',units:['counter'],
      theirs:{hs:0,smc:1},staged:{hs:3,smc:0},hsNeededBefore:2,hsNeededAfter:4,
      staying:{gateHs:3},remaining:{gateHs:1}});
    expect(f.menu.includes(out.action)).toBe(true);
    expect(f.engine.validate(f.view,out.action)).toBeNull();
    expect(e.mock.calls.length).toBe(a.mock.calls.length);
    expect(f.view).toEqual(before);
    expect(f.menu).toEqual(menuBefore);
    expect(stop).not.toHaveBeenCalled();
  }
});

test('require useful residual coverage and leave an incumbent relocating another counter unchanged', () => {
  for (const bad of [
    all.filter(x=>x!==half),
    all.map(x=>x===half?infantry('cover','ge.237h',gate,{broken:true}):x),
    all.map(x=>x===half?infantry('cover','ge.237h',near[2]):x),
  ]) {const f=fixture(bad); expect(f.run()).toEqual(f.a1());}
  const split=[squad,infantry('g-left','ge.237h','yP10'),infantry('g-right','ge.237h','yR10'),
    amSquad,amHalf,amLeader];
  const f=fixture(split);
  const actual=f.menu.filter(a=>a.type==='endPhase'||directExitShape(a,statics(f.env).map));
  expect(f.run(actual).banking).toMatchObject({remaining:{gateHs:0,nearHs:2,nearCells:2}});
});

test('avoid exiting a leader or overriding an original move-start; accept true offered MPh exit', () => {
  const inactive=fixture(all,SK_S8,2,'MPh');
  expect(inactive.menu.some(a=>a.type==='move.start')).toBe(true);
  expect(inactive.run()).toEqual(inactive.a1());
  const active=fixture(all,SK_S8,2,'MPh',['counter']);
  const actual=active.menu.filter(a=>a.type==='move.end'||directExitShape(a,statics(active.env).map));
  expect(actual.some(a=>a.type==='move.exit')).toBe(true);
  const result=active.run(actual);
  expect(result.banking?.units).toEqual(['counter']);
  expect(['move.exit','move.step']).toContain(result.action.type);
  expect(active.engine.validate(active.view,result.action)).toBeNull();
  const leader=infantry('escort','ge.L80',gate);
  const onlyLeader=fixture([half,leader,amSquad,amHalf,amLeader],SK_S8,2,'MPh',['escort']);
  expect(onlyLeader.menu.some(a=>a.type==='move.exit')).toBe(true);
  expect(onlyLeader.run()).toEqual(onlyLeader.a1());
});

test('keep a moving group intact when A1 would end movement, but allow a valid whole-group bank', () => {
  const active = ['counter','cover'];
  const behind=infantry('backup','ge.237h',gate);
  const f=fixture([...all,behind],SK_S8,2,'MPh',active);
  const partial=f.menu.filter(a=>a.type==='move.end'||a.type==='move.exit');
  const actual=f.menu.filter(a=>a.type==='move.end'||directExitShape(a,statics(f.env).map));
  expect(partial.filter(a=>a.type==='move.exit').map(a=>a.unit)).toEqual(active);
  expect(partial.every(a=>f.engine.validate(f.view,a)===null)).toBe(true);
  expect(f.a1(partial).action.type).toBe('move.end');
  expect(f.run(partial)).toEqual(f.a1(partial));
  const result=f.run(actual);
  expect(result.banking).toMatchObject({source:'move.step',units:active,remaining:{gateHs:1}});
  expect(f.engine.validate(f.view,result.action)).toBeNull();
  const annotated = {...result.action, units:['counter']};
  const subset = [...partial, annotated];
  expect(f.run(subset)).toEqual(f.a1(subset)); // never infer whole-stack credit from an explicit subset
  expect(directExitShape({...result.action,to:`${String(result.action.to)}:1`},statics(f.env).map)).toBe(false);
});

test('retain urgent incumbent and do not bank when the rival has no remaining turn', () => {
  const qualified=fixture([squad,half,exited(amSquad),amLeader]);
  expect(directExitShape(qualified.a1().action,statics(qualified.env).map)).toBe(true);
  expect(qualified.run()).toEqual(qualified.a1());
  const late=fixture(all,SK_S8,SK_S8.turns);
  expect(late.run()).toEqual(late.a1()); // collecting side has finished
  const swap=fixture(all,{...SK_S8,firstSide:'ge'},SK_S8.turns);
  expect(swap.run().banking?.rivalTurn).toBe(SK_S8.turns); // collecting side still to play
  const halfFinal=fixture(all,{...SK_S8,firstSide:'ge',halfFinalTurn:true},SK_S8.turns);
  expect(halfFinal.run()).toEqual(halfFinal.a1());
});

test('never manufacture an exit; unavailable action, stale score, or ineligible objective keeps A1', () => {
  const f=fixture();
  const noExit=f.menu.filter(a=>!directExitShape(a,statics(f.env).map));
  expect(f.run(noExit)).toEqual(f.a1(noExit));
  const realExit=f.menu.find(a=>directExitShape(a,statics(f.env).map))!;
  const fake={...realExit,to:'no-such-offboard'};
  expect(f.engine.validate(f.view,fake)).not.toBeNull();
  expect(f.run([...noExit,fake])).toEqual(f.a1([...noExit,fake]));
  const stale={...f.c,exits:{...f.c.exits,ge:{hs:1,smc:0}}};
  expect(comparePhase3V20E(20,f.menu,()=>0.23,stale,f.engine,f.env)).toEqual(comparePhase3V20(20,f.menu,()=>0.23,stale));
  const zero=fixture(all,{...SK_S8,victory:[{kind:'exitForce',side:'am',hsEquivalents:2,smc:1,perEnemyHsExit:0}]});
  expect(zero.run()).toEqual(zero.a1());
  const owns=fixture(all,SK_S8,2,'APh',[],'am');
  expect(owns.run()).toEqual(owns.a1());
  const other=fixture(all,SK_S19);
  const ownerless=other.menu.filter(a=>a.type==='endPhase');
  expect(other.run(ownerless)).toEqual(other.a1(ownerless));
});

test('reject non-qualifying rival staging and ambiguous equal departures', () => {
  for (const pieces of [all.filter(x=>x!==amLeader),
    all.map(x=>x===amHalf?infantry('extra','am.337h',near[1],{broken:true}):x).filter(x=>x!==amSquad),
    all.map(x=>x===amSquad?infantry('staged','am.747','yQ5'):x),
  ]) {const f=fixture(pieces); expect(f.run()).toEqual(f.a1());}
  // A real A1 repositioning can already resolve the identity of the next
  // counter. Restrict this fixture to legal exits and staying to test a tie.
  const equal=fixture([squad,infantry('same','ge.447',gate),amSquad,amHalf,amLeader]);
  const filter=equal.menu.filter(a=>a.type==='endPhase'||directExitShape(a,statics(equal.env).map));
  expect(equal.run(filter)).toEqual(equal.a1(filter));
});
