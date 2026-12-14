import {expect,test} from 'vitest';
import {newGame, SK_S7, SK_S8, SK_S19} from '@asl/content';
import {objective, transitions, checkReplay, analyzeReplay} from '../../../scripts/solo-analysis';

test('control and clearance are independent, with a shared casualty ceiling',()=>{
  const {engine,state}=newGame(SK_S7,'fixture');
  const root=SK_S7.victory[0]!;
  if(root.kind!=='all') throw Error();
  const any=root.of.find(c=>c.kind==='any')!;
  const goal=any.of.find(c=>c.kind==='controlHexes')!;
  const s=structuredClone(state);
  s.ext['sk1.control']={hexes:Object.fromEntries(goal.hexes.map(h=>[h,'am'])),buildings:{}};
  for(const p of Object.values(s.pieces)) if(p.side==='ge') p.tags.broken=true;
  expect(objective(engine.env(s))).toMatchObject({route:'both',heldOK:true,clear:true,below:true,cvpLimit:9});
});

test('exit diagnostic includes both categories, seat and opposing adjustments',()=>{
  const {engine,state}=newGame(SK_S8,'fixture');
  const s=structuredClone(state);
  const ge=Object.values(s.pieces).find(p=>p.side==='ge'&&/^ge\.\d/.test(p.defId))!;
  ge.loc={kind:'offboard',edge:'exited'};
  expect(objective(engine.env(s))).toMatchObject({leaderGap:1,quota:4,gap:4,other:{hs:2},route:'both-short'});
});

test('actual building control, not cell count; two exited MMC, no leader surcharge',()=>{
  const {engine,state}=newGame(SK_S19,'fixture');
  const s=structuredClone(state);
  for(const id of ['ge.548','ge.238h','ge.L80']) Object.values(s.pieces).find(p=>p.defId===id)!.loc={kind:'offboard',edge:'exited'};
  const g=SK_S19.victory[0]!;
  if(g.kind!=='controlBuildings') throw Error();
  s.ext['sk1.control']={hexes:{},buildings:Object.fromEntries(g.buildings.map(b=>[b,'ge']))};
  expect(objective(engine.env(s))).toMatchObject({held:0,quota:8,exitedMmc:2,gap:8});
});

test('recovery requires the same surviving on-board counter',()=>{
  const {state}=newGame(SK_S7,'fixture');
  const s=structuredClone(state), p=Object.values(s.pieces)[0]!;
  p.loc={kind:'hex',hex:'zP3'};p.tags.broken=true;
  const t=structuredClone(s), q=t.pieces[p.id]!;
  q.tags.broken=false;
  const counts={};
  transitions(s,t,counts);transitions(t,s,counts);
  q.loc={kind:'offboard',edge:'exited'};transitions(s,t,counts);
  expect(counts).toEqual({[p.side+'.recovered']:1,[p.side+'.broken']:1});
});

test('reject hash, step, winner and capture divergence before replay',()=>{
  const row={status:'finished',steps:1,winner:'am',hash:'a'.repeat(64),job:{map:'s7' as const,seed:'unit',am:16,ge:15}};
  for(const diff of [{steps:2},{winner:'ge'},{hash:'b'.repeat(64)},{status:'timeout'}])
    expect(()=>checkReplay(row,{...row,...diff})).toThrow('Replay mismatch');
  expect(()=>analyzeReplay(row,row,[],'fixture')).toThrow('Invalid capture');
});
