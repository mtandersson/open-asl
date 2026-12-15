import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { capital, encode, gateSchedule, preregister, qualification, verifyLedger, type GateGame, type Identity } from './solo-triple-qualification';

const id:Identity={bundle:'a'.repeat(64),parity:'b'.repeat(64),legacyS19Parity:'c'.repeat(64),
  source:'d'.repeat(40),tree:'e'.repeat(40)};
const salts=['a','b','c'].map(s=>s.repeat(32));
const all=(n:number)=>Array<number>(6).fill(n);
const unit=()=>[1,0,0,0,0,0];
const first=()=>preregister(id,salts);
type Line=ReturnType<typeof first>;
const genesis=first();
const spec=genesis.event.kind==='prereg'?genesis.event.spec:(()=>{throw Error('wrong fixture');})();
const serialize=(rows:Line[])=>rows.map(r=>JSON.stringify(r)+'\n').join('');
const push=(rows:Line[],event:Parameters<typeof encode>[1])=>{rows.push(encode(rows.at(-1)?.hash??null,event));};
const jobs=gateSchedule(spec,0,1);
type Job=typeof jobs[number]['job'];
const fake=(job:Job,as:'am'|'ge',winner:GateGame['winner']=as):GateGame=>{
  const peak={am:{count:1,max:4},ge:{count:0,max:null}};
  const base:GateGame={status:'finished',steps:1,winner,hash:'f'.repeat(64),pick:peak,total:peak,
    changes:{decisions:1,priced:0,changed:0,unchanged:1}};
  if(job.map==='s19')return {...base,
    buildings:{held:5,quota:7,exitedMmc:1,margin:-2},
    entry:[{step:1,turn:6,side:'am',type:'setup.offboard',reason:'forced-placement',declaredPieces:8,entryHexes:0}]};
  return {...base,amControl:0,...(job.map==='s8'?{objective:{
    am:{hs:2,smc:1},ge:{hs:1,smc:0},side:'am',hsMargin:-1,smcMargin:0}}:{})};
};
function fakeBlock(rows:Line[], index:number,block:number,stats:ReturnType<typeof capital>,n:1|0|-1=1) {
  const ref=spec.refs[index]!.ref;
  push(rows,{kind:'block',ref,block});
  for(const {job,as} of gateSchedule(spec,index,block))
    push(rows,{kind:'game',job,as,game:fake(job,as,n===0?null:n===1?as:as==='am'?'ge':'am')});
  push(rows,{kind:'seal',contrast:stats(all(n))});
}
test('exact first crossing; display rounding and previews never change the process',()=>{
  const process=capital(1);
  for(let i=1;i<=10;i++)assert.equal(process(all(1)).standing,'continue');
  const predicted=process(all(1),false);
  assert.equal(predicted.standing,'pass');
  assert.deepEqual(process(all(1)),predicted);
  assert.throws(()=>process(all(1)),/complete active/);
});
test('exact futility at 48 and 96, hard cap and pass at cap',()=>{
  const at48=capital(1);
  for(let i=1;i<48;i++)assert.equal(at48(all(0)).standing,'continue');
  assert.equal(at48(all(0)).standing,'futility');
  const at96=capital(1);
  at96(unit());at96([-1,0,0,0,0,0]);
  for(let i=3;i<96;i++)assert.equal(at96(all(0)).standing,'continue');
  assert.equal(at96(all(0)).standing,'futility');
  for(const crossing of [false,true]){
    const c=capital(1);
    c(unit());
    for(let i=2;i<=1525;i++)assert.equal(c(all(0)).standing,'continue');
    for(let i=1526;i<1536;i++)assert.equal(c(all(1)).standing,'continue');
    const r=c(all(crossing?1:0));
    assert.equal(r.standing,crossing?'pass':'cap');
    assert.equal(r.blocks,1536);
  }
});
test('fixed reference order and map/seat balance; no shared seeds across maps, refs or blocks',()=>{
  assert.deepEqual(spec.refs.map(x=>x.name),['L16','L15','L14B']);
  assert.deepEqual(jobs.map(x=>x.job.map+':'+x.as),['s7:am','s7:ge','s8:am','s8:ge','s19:am','s19:ge']);
  for(let i=0;i<6;i+=2){
    assert.equal(jobs[i]!.job.seed,jobs[i+1]!.job.seed);
    assert.deepEqual([jobs[i]!.job.am,jobs[i+1]!.job.ge],[20,20]);
    assert.deepEqual([jobs[i]!.job.ge,jobs[i+1]!.job.am],[16,16]);
  }
  assert.equal(new Set([0,1,2].flatMap(i=>[1,2].flatMap(b=>gateSchedule(spec,i,b).map(s=>s.job.seed)))).size,18);
  assert.match(jobs[4]!.job.seed,/^solo-triple-s19-window-v1\/gate\/20\/16\/1\/[a-f0-9]{32}\/1\/s19$/);
  assert.throws(()=>preregister(id,[salts[0]!,salts[0]!,salts[1]!]),/exact plan/);
  assert.throws(()=>preregister(id,['other',salts[0]!,salts[1]!]),/exact plan/);
});
test('a clean pause resumes arithmetic exactly, not matches; wrong hash or truncated archive is refused',()=>{
  const rows=[genesis], stats=capital(1);
  fakeBlock(rows,0,1,stats,0);
  const x=verifyLedger(serialize(rows),id);
  assert.deepEqual(x.next(),{active:0,block:2,incomplete:false});
  assert.equal(x.report().reports[0]!.rows,6);
  assert.equal(x.report().reports[0]!.maps.s19.ge.draws,1);
  assert.throws(()=>verifyLedger(serialize(rows).trimEnd(),id),/torn/);
  assert.throws(()=>verifyLedger(serialize(rows.slice(0,-2).concat(rows.at(-1)!)),id),/ancestry/);
  assert.throws(()=>verifyLedger(serialize(rows),{...id,bundle:'1'.repeat(64)}),/exact plan/);
});
test('invalid outcome never scores its partial block, and no new reference after failure',()=>{
  const rows=[genesis];
  push(rows,{kind:'block',ref:16,block:1});
  push(rows,{kind:'game',job:jobs[0]!.job,as:'am',game:fake(jobs[0]!.job,'am')});
  const incomplete=verifyLedger(serialize(rows),id);
  assert.equal(incomplete.report().standing,'incomplete');
  assert.equal(incomplete.report().partial.rows,1);
  assert.equal(incomplete.report().reports[0]!.rows,0);
  push(rows,{kind:'abort',reason:'invalid',detail:'timeout'});
  const invalid=verifyLedger(serialize(rows),id);
  assert.equal(invalid.report().qualified,false);
  assert.equal(invalid.report().standing,'invalid');
  assert.equal(invalid.report().reports[0]!.rows,0);
  push(rows,{kind:'block',ref:15,block:1});
  assert.throws(()=>verifyLedger(serialize(rows),id),/first terminal/);
});
test('requires exact scheduled seed/seat, valid timing, finished rows, correct seals',()=>{
  const begin=[genesis];
  push(begin,{kind:'block',ref:16,block:1});
  const {job,as}=jobs[0]!, game=fake(job,as);
  const rows=[...begin];push(rows,{kind:'game',job:{...job,seed:job.seed.replace('/gate/','/train/')},as,game});
  assert.throws(()=>verifyLedger(serialize(rows),id),/Unexpected/);
  const wrong=[...begin];push(wrong,{kind:'game',job,as:'ge',game});
  assert.throws(()=>verifyLedger(serialize(wrong),id),/Unexpected/);
  const over=[...begin];push(over,{kind:'game',job,as,game:{...game,total:{...game.total,am:{count:1,max:5000.01}}}});
  assert.throws(()=>verifyLedger(serialize(over),id),/over-budget/);
  const draw=[...begin];push(draw,{kind:'game',job,as,game:{...game,winner:undefined} as any});
  assert.throws(()=>verifyLedger(serialize(draw),id),/terminal/);
  const duplicate=[...begin];
  for(let i=0;i<2;i++)push(duplicate,{kind:'game',job,as,game});
  assert.throws(()=>verifyLedger(serialize(duplicate),id),/repeated/);
  const early=[...begin];push(early,{kind:'seal',contrast:capital(1)(all(1))});
  assert.throws(()=>verifyLedger(serialize(early),id),/incomplete/);
  const planted=[...begin];
  for(const {job,as} of jobs)push(planted,{kind:'game',job,as,game:fake(job,as)});
  push(planted,{kind:'seal',contrast:{...capital(1)(all(1)),standing:'pass'}});
  assert.throws(()=>verifyLedger(serialize(planted),id),/arithmetic/);
  const s19=planted.slice(0,6);const g=jobs[4]!;
  push(s19,{kind:'game',job:g.job,as:g.as,game:{...fake(g.job,g.as),entry:undefined}});
  assert.throws(()=>verifyLedger(serialize(s19),id),/local-rule/);
});
test('pass only after all three first permitted crossings; future reference never runs early',()=>{
  const rows=[genesis];
  const early=[...rows];
  fakeBlock(early,1,1,capital(1));
  assert.throws(()=>verifyLedger(serialize(early),id),/Out-of-order/);
  for(let i=0;i<3;i++) {
    const stats=capital(1);
    for(let b=1;b<=11;b++)fakeBlock(rows,i,b,stats);
    const r=verifyLedger(serialize(rows),id).report();
    assert.equal(r.qualified,i===2);
    assert.equal(r.reports[i]!.rows,66);
  }
  fakeBlock(rows,2,12,capital(1));
  assert.throws(()=>verifyLedger(serialize(rows),id),/first terminal/);
});
test('preregistration entry point writes once; verifier observes, never plays',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'asl-qualification-fixtures-'));
  const original=process.env.TRIPLE_QUAL_RELEASE;
  const never=()=>{throw Error('Must never request a game');};
  try {
    delete process.env.TRIPLE_QUAL_RELEASE;
    await assert.rejects(qualification(['qualification-init'],id,dir,never),/release/);
    process.env.TRIPLE_QUAL_RELEASE=id.bundle;
    await qualification(['qualification-init'],id,dir,never);
    const text=readFileSync(join(dir,'attempt.jsonl'),'utf8');
    assert.equal(verifyLedger(text,id).report().active,'L16');
    await assert.rejects(qualification(['qualification-init'],id,dir,never),/already/);
    await qualification(['qualification-verify'],id,dir,never);
    assert.equal(readFileSync(join(dir,'attempt.jsonl'),'utf8'),text);
  } finally {
    if(original===undefined)delete process.env.TRIPLE_QUAL_RELEASE;
    else process.env.TRIPLE_QUAL_RELEASE=original;
    rmSync(dir,{recursive:true,force:true});
  }
});
