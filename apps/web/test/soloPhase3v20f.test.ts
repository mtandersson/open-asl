import { expect,test,vi } from 'vitest';
import { newGame, SK_S8 } from '@asl/content';
import type { Action,GameState,Piece } from '@asl/engine';
import { controlState,exitedPieces,infantryCount,redactState,statics,type ScenarioDef } from '@asl/rules';
import { chooseArm,parseArm } from '../../../scripts/solo-triple-arm';
import { advanceGateBankTrace,type GateBankTrace } from '../../../scripts/solo-triple-handoff';
import { comparePhase3V20 } from '../src/ai/phase3v20';
import { comparePhase3V20F,firstGateBank } from '../src/ai/phase3v20f';

const gate='yQ10';
const p=(id:string,defId:string,hex:string):Piece=>({id,defId,side:defId.split('.')[0]!,loc:{kind:'hex',hex},tags:{}});
const guard=p('leaving','ge.447',gate), left=p('left','ge.237h','yP10'), right=p('right','ge.237h','yR10');
const remote=p('rival-far','am.747','yQ5'), nearby=p('rival-near','am.L81','yQ9');
const standard=[guard,left,right,remote];
const anonymous={...SK_S8,id:'equivalent-fixture-id',title:'Equivalent fixture'};
type Witness={before:readonly Action[];after:readonly Action[]};
function fixture(lineup:readonly Piece[]=standard,sc:ScenarioDef=SK_S8,turn=2,phase='APh') {
  const {engine,state}=newGame(sc,'f-gate-fabricated-fixture',{los:'pixel'});
  const s={...state,attacker:'ge',turn,phase,pieces:Object.fromEntries(lineup.map(x=>[x.id,x])),
    decisions:[{kind:'phase',owner:'ge',id:'fixture',deadlineClass:'turn',data:{phase}}]} as GameState;
  function snapshot(snap=s) {
    const view=redactState(engine,snap,'ge'),env=engine.env(view),map=statics(env).map;
    const menu=engine.legalActions(view,'ge');
    let w:Witness|undefined;
    const c={scenarioId:sc.id,board:sc.boards[0]!.board,allHexes:[...map.hexes()].map(h=>h.id),turn:snap.turn,turns:sc.turns,
      phase:snap.phase,side:'ge',victory:sc.victory,pieces:view.pieces,goals:[],moving:[],met:false,
      exits:Object.fromEntries(view.sides.map(id=>[id,infantryCount(env,exitedPieces(env,id))])),
      control:controlState(env).hexes,exitHexes:sc.exits?.filter(x=>x.side==='ge').flatMap(x=>x.hexes??[])??[]};
    const drawA=vi.fn(()=>0.19),drawF=vi.fn(()=>0.19);
    const before=structuredClone(view), legalBefore=structuredClone(menu);
    const submit=vi.spyOn(engine,'submit');
    const a=comparePhase3V20(20,menu,drawA,{...c,observeNonurgentExitCover(before,after){w={before,after};}});
    const f=chooseArm(parseArm('L20F'),20,menu,drawF,c,engine,env);
    expect(f.incumbent).toBe(a.action);
    expect(drawF.mock.calls).toHaveLength(drawA.mock.calls.length);
    expect(view).toEqual(before);expect(menu).toEqual(legalBefore);
    expect(submit).not.toHaveBeenCalled();submit.mockRestore();
    expect(menu).toContain(f.action);expect(engine.validate(view,f.action)).toBeNull();
    return {view,env,menu,c,a,f,w};
  }
  return {engine,s,snapshot};
}

test('first bank is a cover-filtered original action; the fresh native A1 menu fills without a second F action', () => {
  for(const sc of [SK_S8,anonymous]){
    const f=fixture(standard,sc),m0=f.snapshot();
    expect(m0.a.action.type).toBe('endPhase');
    expect(m0.f.gateBank).toMatchObject({gate,departed:'leaving',offeredHs:2,priorHs:0,raisesQuotaBy:2});
    const rec=m0.f.gateBank!;
    expect(new Set(rec.approaches.map(x=>x.from)).size).toBe(2);
    expect(m0.w?.before).toContain(m0.f.action);expect(m0.w?.after).not.toContain(m0.f.action);
    for(const a of rec.approaches)expect(m0.menu[a.index]).toMatchObject({type:'advance',to:gate,units:[a.unit]});
    const trace:GateBankTrace={...rec,step:1,index:m0.menu.indexOf(m0.f.action),prefix:'first',turn:2,side:'ge',
      priorIndex:m0.menu.indexOf(m0.a.action),actualHs:0,actualDepartureMarked:false,bankStayedInPhase:false,outcome:'pending'};
    const choice={step:1,index:trace.index,prefix:trace.prefix};
    // Two individual real engine steps on a fabricated snapshot. No game/match.
    const t0=f.engine.submit(f.s,m0.f.action);
    expect(t0.state.rng).toEqual(f.s.rng);
    expect(t0.events.some(e=>e.type==='dice.rolled')).toBe(false);
    const m1=f.snapshot(t0.state);
    expect(advanceGateBankTrace(trace,m1.env,m0.f.action,choice,false,true)).toBe(true);
    expect(trace).toMatchObject({actualHs:2,actualDepartureMarked:true,bankStayedInPhase:true,outcome:'pending'});
    expect(m1.f.gateBank).toBeUndefined();expect(m1.f.action).toBe(m1.a.action);
    expect(m1.a.action).toMatchObject({type:'advance',to:gate,units:['left']});
    expect(m1.a.action.decisionId).not.toBe(m0.f.action.decisionId);
    expect(m0.menu).not.toContain(m1.a.action);
    const t1=f.engine.submit(t0.state,m1.a.action);
    expect(t1.state.rng).toEqual(f.s.rng);
    expect(t1.events.some(e=>e.type==='dice.rolled'||e.type==='sk1.exited')).toBe(false);
    const m2=f.snapshot(t1.state), fill={step:2,index:m1.menu.indexOf(m1.a.action),prefix:'second'};
    expect(advanceGateBankTrace(trace,m2.env,m1.a.action,fill,true,false)).toBe(false);
    expect(trace.outcome).toBe('native-A1-reoccupied');
    expect(trace.fill).toMatchObject({step:2,occupants:['left'],actionUnits:['left'],nativeA1:true});
    expect(m2.f.gateBank).toBeUndefined();expect(m2.f.action).toBe(m2.a.action);
  }
});

test('record missing native refill separately even after banking successfully', () => {
  const f=fixture(),m0=f.snapshot(),rec=m0.f.gateBank!;
  const t0=f.engine.submit(f.s,m0.f.action),m1=f.snapshot(t0.state);
  const a=m1.menu.find(x=>x.type==='endPhase')!;
  expect(a).toBeDefined();
  const t1=f.engine.submit(t0.state,a); // a separate fabricated stop test, not a match
  const trace:GateBankTrace={...rec,step:1,index:0,prefix:'a',turn:2,side:'ge',priorIndex:1,
    actualHs:0,actualDepartureMarked:false,bankStayedInPhase:false,outcome:'pending'};
  expect(advanceGateBankTrace(trace,m1.env,m0.f.action,{step:1,index:0,prefix:'a'},false,true)).toBe(true);
  expect(advanceGateBankTrace(trace,f.engine.env(redactState(f.engine,t1.state,'ge')),a,
    {step:2,index:m1.menu.indexOf(a),prefix:'b'},true,false)).toBe(false);
  expect(trace).toMatchObject({actualHs:2,outcome:'not-reoccupied'});
  expect(trace.fill).toBeUndefined();
});

test('one origin, two counters in one origin, and duplicate offers do not supply redundant cover', () => {
  const solo=fixture([guard,left,remote]),m=solo.snapshot();
  expect(m.f.action).toBe(m.a.action);
  const duplicate=m.menu.find(a=>a.type==='advance'&&a.to===gate)!;
  expect(duplicate).toBeDefined();
  expect(firstGateBank(solo.engine,m.env,[...m.menu,duplicate],m.c,m.a,m.w).gateBank).toBeUndefined();
  const same=fixture([guard,left,{...right,loc:{kind:'hex',hex:'yP10'}},remote]),n=same.snapshot();
  expect(n.f.action).toBe(n.a.action);
  const end=n.menu.find(a=>a.type==='endPhase')!;
  expect(firstGateBank(same.engine,n.env,n.menu,n.c,{action:end,incumbent:end},n.w).action).toBe(end);
});

test('an already-exited Advanced counter vetoes a second bank, but an older exited counter does not', () => {
  const old:Piece={...guard,id:'old-score',loc:{kind:'offboard',edge:'exited'},tags:{}};
  const earlier=fixture([...standard,old]).snapshot();
  expect(earlier.f.gateBank).toBeDefined();
  const recent=fixture([...standard,{...old,tags:{advanced:true}}]).snapshot();
  expect(recent.f.gateBank).toBeUndefined();expect(recent.f.action).toBe(recent.a.action);
});

test('nearby visible rival, due entry, held weapon, and phase end preserve A1', () => {
  const armament:Piece={id:'essential-gear',defId:'ge.LMG',side:'ge',loc:{kind:'held',by:guard.id},tags:{}};
  const reinforcement:Piece={...guard,id:'required-entry',loc:{kind:'offboard',edge:'N',hex:'yQ0'},
    tags:{entryTurn:2,entryEdge:'N',entryHexes:'yQ1'}};
  const leftBankable=fixture([...standard,{...reinforcement,tags:{...reinforcement.tags,entryTurn:3}}]).snapshot();
  expect(leftBankable.f.gateBank).toBeDefined(); // merely upcoming is not an outstanding current duty
  for(const f of [fixture([...standard,nearby]), fixture([...standard,armament]),
    fixture([...standard,reinforcement]), fixture(standard,SK_S8,SK_S8.turns), fixture(standard,SK_S8,2,'MPh')]){
    const m=f.snapshot();expect(m.f.gateBank).toBeUndefined();expect(m.f.action).toBe(m.a.action);
  }
});

test('alternate objective, ambiguous gate, nonterminal A1 choice, and missing exact witness remain A1',()=>{
  const unsupported={...SK_S8,victory:[{kind:'controlHexes' as const,side:'am',atLeast:1,hexes:[gate]}]};
  const f=fixture(standard,unsupported).snapshot();expect(f.f.action).toBe(f.a.action);
  const two={...SK_S8,exits:SK_S8.exits?.map(e=>({...e,hexes:[gate,'yP10']}))};
  const g=fixture(standard,two).snapshot();expect(g.f.action).toBe(g.a.action);
  const stable=fixture(),m=stable.snapshot();
  const alt=m.menu.find(a=>a.type==='advance'&&a.to===gate)!;
  expect(firstGateBank(stable.engine,m.env,m.menu,m.c,{action:alt,incumbent:alt},m.w).action).toBe(alt);
  expect(firstGateBank(stable.engine,m.env,m.menu,m.c,m.a).action).toBe(m.a.action);
  const stale={...m.c,exits:{...m.c.exits,ge:{hs:9,smc:0}}};
  expect(comparePhase3V20F(20,m.menu,()=>0.19,stale,stable.engine,m.env).gateBank).toBeUndefined();
});
