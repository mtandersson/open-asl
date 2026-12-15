import { createHash, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { SK_S8, SK_S19 } from '../packages/content/src/scenarios/skFree';
import { windowProtocol } from './solo-s19-entry';
import { budget, candidate, cap, maps, references, schedule, type Job, type Seat } from './solo-triple-plan';

const protocol = 'asl-s19-local-qualification-ledger-v1';
const base = '9c677bae772f1eb4dc949e0f53388400f092f716';
const hex = /^[a-f0-9]{64}$/;
const salt = /^[a-f0-9]{32}$/;
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const refName = (n: number) => n === 14 ? 'L14B' : 'L' + n;
const modern = 'group-window-v1';
const k = 1; // One preregistration for this exact local A1 claim; no retry path.
export type Identity = { bundle: string; parity: string; legacyS19Parity: string; source: string; tree: string };
type Spec = ReturnType<typeof spec>;
function spec(identity: Identity, salts: readonly string[]) {
  return { protocol, base, candidate, arm: 'L20A1', rules: modern, seedProtocol: windowProtocol,
    refs: references.map((ref,i) => ({ ref, name: refName(ref), k, salt: salts[i],
      saltCommitment: sha(windowProtocol + '/gate/20/' + ref + '/' + k + '/' + salts[i]) })),
    maps, budget, cap, threshold: 200*k*(k+1), futility: [48,96],
    contrast: 'four arms j=1..4; factor (24+j*s)/24; positive net required; first stop',
    node: process.version, ...identity };
}

type Peak = { am: { count:number; max:number|null }; ge: { count:number; max:number|null } };
type Vector = { hs:number; smc:number };
export type GateGame = {
  status:'finished'; hash:string; steps:number; winner:'am'|'ge'|null;
  pick:Peak; total:Peak;
  amControl?:number;
  objective?:{am:Vector;ge:Vector;side:string;hsMargin:number;smcMargin:number};
  buildings?:{held:number;quota:number;exitedMmc:number;margin:number};
  changes:{decisions:number;priced:number;changed:number;unchanged:number};
  entry?:{step:number;turn:number;side:Seat;type:string;reason:string;declaredPieces:number;entryHexes:number}[];
};
type Fails = 'invalid' | 'interrupted';
type Core =
  | { kind:'prereg'; spec:Spec }
  | { kind:'block'; ref:number; block:number }
  | { kind:'game'; job:Job; as:Seat; game:GateGame }
  | { kind:'seal'; contrast:Capital }
  | { kind:'abort'; reason:Fails; detail:string };
type Line = { prev:string|null; event:Core; hash:string };
const whole = (n:unknown):n is number => typeof n==='number' && Number.isSafeInteger(n);
const count = (n:unknown):n is number => whole(n)&&n>=0;

export function capital(attempt:number) {
  if(!whole(attempt)||attempt<1)throw Error('Invalid formal attempt');
  const arms = [1n,1n,1n,1n], threshold = 200n*BigInt(attempt)*(BigInt(attempt)+1n);
  let denominator=4n, blocks=0, net=0, positive=0, negative=0, done=false;
  return (results:readonly number[],commit=true) => {
    if(done || results.length!==6 || results.some(x=>x!==1&&x!==0&&x!==-1))
      throw Error('Formal contrast needs a complete active six-game block');
    const s=results.reduce((a,b)=>a+b,0);
    const B=blocks+1, N=net+s, P=positive+Number(s>0), M=negative+Number(s<0);
    const updated=arms.map((a,i)=>a*BigInt(24+(i+1)*s));
    const denom=denominator*24n, numer=updated.reduce((a,b)=>a+b,0n);
    const standing:'pass'|'futility'|'cap'|'continue'=N>0&&numer>=denom*threshold ? 'pass' :
      B===48&&P===0||B===96&&N<=0 ? 'futility' :
      B===cap ? 'cap' : 'continue';
    if(commit){
      blocks=B;net=N;positive=P;negative=M;denominator=denom;
      arms.splice(0,arms.length,...updated);done=standing!=='continue';
    }
    return { blocks:B,net:N,positive:P,negative:M,standing,numer:numer.toString(),denom:denom.toString() };
  };

}
type Capital = ReturnType<ReturnType<typeof capital>>;

export function gateSchedule(prereg:Spec,index:number,block:number) {
  const x=prereg.refs[index];
  if(!x||!x.salt||!salt.test(x.salt))throw Error('Missing formal seed');
  return schedule([windowProtocol,'gate',candidate,x.ref,x.k,x.salt,''].join('/'),block,x.ref);
}
function fitPeak(x:Peak,steps:number) {
  const values=[x?.am,x?.ge];
  if(values.some(y=>!y||!count(y.count)||!(y.count===0 ? y.max===null :
      typeof y.max==='number'&&Number.isFinite(y.max)&&y.max>=0&&y.max<=budget.msPerPick)))
    throw Error('Invalid or over-budget pick telemetry');
  if(x.am.count+x.ge.count!==steps)throw Error('Timing counts do not match actions');
}

function validateGame(g:GateGame,job:Job) {
  if(g?.status!=='finished'||!hex.test(g.hash)||!count(g.steps)||g.steps===0||g.steps>budget.steps||
      !['am','ge',null].includes(g.winner))throw Error('Invalid terminal game');
  fitPeak(g.pick,g.steps);fitPeak(g.total,g.steps);
  if(g.pick.am.count!==g.total.am.count||g.pick.ge.count!==g.total.ge.count||
      (g.pick.am.max??0)>(g.total.am.max??0)||(g.pick.ge.max??0)>(g.total.ge.max??0))
    throw Error('Mismatched timing samples');
  const ch=g.changes;
  if(!ch||![ch.changed,ch.unchanged,ch.priced,ch.decisions].every(count)||
      ch.decisions!==ch.changed+ch.unchanged||ch.decisions>g.steps||ch.changed>ch.priced||ch.priced>ch.decisions)
    throw Error('Incomplete decision counters');
  if(job.map==='s19') {
    const b=g.buildings, goal=SK_S19.victory[0];
    if(goal?.kind!=='controlBuildings'||!b||![b.held,b.quota,b.exitedMmc].every(count)||b.margin!==b.held-b.quota||b.held>goal.buildings.length||
        b.quota!==goal.atLeast+(goal.perEnemyExit??0)*b.exitedMmc||
        g.amControl!==undefined||g.objective!==undefined||!g.entry?.length)
      throw Error('Missing S19 local-rule/building evidence');
    const placements=new Set<Seat>();
    let prev=0;
    for(const e of g.entry) {
      if(!whole(e.step)||e.step<=prev||e.step>g.steps||!whole(e.turn)||e.turn<1||e.turn>SK_S19.turns||
          (e.side!=='am'&&e.side!=='ge')||!count(e.declaredPieces)||e.declaredPieces===0||!count(e.entryHexes))
        throw Error('Invalid S19 entry evidence');
      if(e.type==='setup.offboard') {
        if(e.reason==='has-open-mmc-entry'?e.entryHexes===0:e.reason!=='forced-placement'||e.entryHexes!==0)
          throw Error('Invalid S19 placement witness');
        placements.add(e.side);
      } else if(e.type!=='setup.deferWholeGroup'||e.reason!=='no-open-mmc-entry'||e.entryHexes!==0)
        throw Error('Invalid S19 deferral witness');
      prev=e.step;
    }
    // A game can legitimately terminate before both groups appear.
    if(placements.size===0)throw Error('Missing S19 placement evidence');
  } else {
    if(!count(g.amControl)||g.buildings!==undefined||g.entry!==undefined)throw Error('Wrong historical map evidence');
    if(job.map==='s8') {
      const o=g.objective, goal=SK_S8.victory[0];
      if(goal?.kind!=='exitForce'||goal.side!=='am'||!o||o.side!==goal.side||![o.am?.hs,o.am?.smc,o.ge?.hs,o.ge?.smc].every(count)||
          o.hsMargin!==o.am.hs-goal.hsEquivalents-(goal.perEnemyHsExit??0)*o.ge.hs||
          o.smcMargin!==o.am.smc-goal.smc)throw Error('Invalid S8 exit evidence');
    } else if(g.objective!==undefined)throw Error('Unexpected S7 exit evidence');
  }
}
function outcome(g:GateGame,as:Seat) {return g.winner===null?0:g.winner===as?1:-1;}
export function encode(prev:string|null,event:Core):Line {
  return {prev,event,hash:sha(JSON.stringify({prev,event}))};
}

/** The same ordered reducer powers launch, continuation and read-only audit. */
function ledger(identity:Identity) {
  let manifest:Spec|undefined, head:string|null=null, genesis:string|undefined, active=0, progress:Capital|undefined;
  let nextCapital=capital(k), block:number|undefined, results:number[]=[], ended:'pass'|'futility'|'cap'|Fails|undefined;
  let failure:string|undefined;
  const reports: { ref:number; name:string; evidence?:Capital; rows:number;
    maps:Record<typeof maps[number],Record<Seat,{wins:number;losses:number;draws:number}>> }[] = [];
  const cells=()=>({am:{wins:0,losses:0,draws:0},ge:{wins:0,losses:0,draws:0}});
  const initReports=()=>references.map(ref=>({ref,name:refName(ref),rows:0,maps:{s7:cells(),s8:cells(),s19:cells()}}));
  const consume=(line:Line) => {
    if(!isDeepStrictEqual(line,encode(head,line.event)))throw Error('Broken qualification ledger ancestry');
    const e=line.event;
    if(!manifest) {
      if(e.kind!=='prereg')throw Error('Missing qualification preregistration');
      const salts=e.spec?.refs?.map(r=>r.salt)??[];
      if(salts.length!==references.length||new Set(salts).size!==salts.length||
          salts.some(s=>!s||!salt.test(s))||![identity.bundle,identity.parity,identity.legacyS19Parity].every(s=>hex.test(s))||
          ![identity.source,identity.tree].every(s=>/^[a-f0-9]{40}$/.test(s))||
          !isDeepStrictEqual(e.spec,spec(identity,salts as string[])))
        throw Error('Preregistration does not match bundle, parity or exact plan');
      manifest=e.spec;genesis=line.hash;reports.push(...initReports());
    } else {
      if(ended)throw Error('Qualification must stop at its first terminal event');
      if(e.kind==='block') {
        if(block!==undefined||e.ref!==references[active]||e.block!==(progress?.blocks??0)+1||e.block>cap)
          throw Error('Out-of-order qualification block');
        block=e.block;results=[];
      } else if(e.kind==='game') {
        const expected=block===undefined?undefined:gateSchedule(manifest,active,block)[results.length];
        if(!expected||expected.as!==e.as||!isDeepStrictEqual(expected.job,e.job))
          throw Error('Unexpected or repeated qualification job');
        validateGame(e.game,e.job);results.push(outcome(e.game,e.as));
        // Unsealed outcomes remain forensic only, excluded from tally below.
        pending.push(e);
      } else if(e.kind==='seal') {
        if(block===undefined||results.length!==6)throw Error('Cannot score incomplete block');
        const result=nextCapital(results);
        if(!isDeepStrictEqual(result,e.contrast))throw Error('Incorrect stored qualification arithmetic');
        const report=reports[active]!;
        for(const row of pending) {
          const s=outcome(row.game,row.as), cell=report.maps[row.job.map][row.as];
          cell[s===1?'wins':s===-1?'losses':'draws']++;
        }
        report.rows+=6;report.evidence=result;
        block=undefined;pending.length=0;progress=result;
        if(result.standing==='pass') {
          active++;
          if(active===references.length)ended='pass';
          else {nextCapital=capital(k);progress=undefined;}
        } else if(result.standing!=='continue') ended=result.standing;
      } else if(e.kind==='abort') {
        if(block===undefined||!['invalid','interrupted'].includes(e.reason)||
            typeof e.detail!=='string'||e.detail.length<1||e.detail.length>512)
          throw Error('Invalid qualification abort');
        ended=e.reason;failure=e.detail;
      } else throw Error('Unknown event or duplicate preregistration');
    }
    head=line.hash;
  };
  const pending:Extract<Core,{kind:'game'}>[]=[];
  return { consume, head:()=>head, manifest:()=>manifest, genesis:()=>genesis, terminal:()=>ended,
    next:()=>({active,block:(progress?.blocks??0)+1,incomplete:block!==undefined}),
    report:()=>({ protocol, genesis, head, standing:ended??(block===undefined?'paused':'incomplete'),
      qualified:ended==='pass', active:refsLabel(active), partial:{block,rows:pending.length}, failure, reports }),
    preview:()=>nextCapital(results,false),
  };
  function refsLabel(i:number) {return references[i]===undefined?null:refName(references[i]!);}
}

export function verifyLedger(text:string, identity:Identity) {
  if(!text.endsWith('\n'))throw Error('Missing durable newline; qualification ledger may be torn');
  const logs=ledger(identity);
  for(const raw of text.slice(0,-1).split('\n')) {
    if(raw.length>1024*1024)throw Error('Oversize qualification row');
    logs.consume(JSON.parse(raw) as Line);
  }
  return logs;
}

export function preregister(identity:Identity, candidates:readonly string[]) {
  const genesis=encode(null,{kind:'prereg',spec:spec(identity,candidates)});
  ledger(identity).consume(genesis);
  return genesis;
}

export function sourceIdentity() {
  const git=(...args:string[])=>execFileSync('git',args,{encoding:'utf8'}).trim();
  if(git('status','--porcelain','--untracked-files=no')!=='')
    throw Error('Formal qualification requires a clean tracked checkout');
  const source=git('rev-parse','HEAD'), tree=git('rev-parse','HEAD^{tree}');
  if(source!==process.env.TRIPLE_QUAL_SOURCE||tree!==process.env.TRIPLE_QUAL_TREE||
      git('merge-base','--is-ancestor',base,source)!=='')
    throw Error('Formal checkout does not match the reviewed release');
  const root=git('rev-parse','--show-toplevel');
  if(root!==process.cwd())throw Error('Use the exact qualification checkout root');
  const common=git('rev-parse','--path-format=absolute','--git-common-dir');
  return {source,tree,dir:join(common,protocol)};
}

function write(fd:number,record:Line) {
  writeFileSync(fd,JSON.stringify(record)+'\n');
  fsyncSync(fd);
}
function report(logs:ReturnType<typeof ledger>) {console.log(JSON.stringify(logs.report()));}
function read(file:string,identity:Identity) {return verifyLedger(readFileSync(file,'utf8'),identity);}

export async function qualification(
  argv:string[], identity:Identity, dir:string, play:(job:Job,as:Seat)=>Promise<GateGame>,
) {
  const [mode,param]=argv;
  if(mode==='qualification-verify'&&argv.length===1){report(read(join(dir,'attempt.jsonl'),identity));return;}
  if(process.env.TRIPLE_QUAL_RELEASE!==identity.bundle)
    throw Error('Exact reviewed executable release is required');
  const run=mode==='qualification-run';
  const limit=Number(param);
  if(run?argv.length!==2||!whole(limit)||limit<1||limit>cap||String(limit)!==param:
      mode!=='qualification-init'||argv.length!==1)
    throw Error('qualification-init | qualification-run <complete-block budget> | qualification-verify');
  if(run&&!/^Cpus_allowed_list:\s+0$/m.test(readFileSync('/proc/self/status','utf8')))
    throw Error('Formal qualification is serial on CPU0; use taskset -c 0');
  if(!run)mkdirSync(dir,{recursive:true,mode:0o700});
  const file=join(dir,'attempt.jsonl'), lock=join(dir,'writer.lock');
  // Neither accidental parallel attempts nor rerolling a persisted plan is allowed.
  const lease=openSync(lock,'wx',0o600);
  try {
    if(!run) {
      if(existsSync(file))throw Error('This fixed claim already has a formal preregistration');
      const genesis=preregister(identity,references.map(()=>randomBytes(16).toString('hex')));
      const fd=openSync(file,'wx',0o600);
      try {write(fd,genesis);} finally {closeSync(fd);}
      report(read(file,identity));
      return;
    }
    const logs=read(file,identity);
    if(process.env.TRIPLE_QUAL_GENESIS!==logs.genesis()||process.env.TRIPLE_QUAL_HEAD!==logs.head())
      throw Error('Confirm the previously persisted genesis and current head before continuing');
    if(logs.terminal()||logs.next().incomplete)
      throw Error('Qualification is terminal or interrupted mid-block; no rerun');
    const fd=openSync(file,'a',0o600);
    const append=(e:Core) => {
      const row=encode(logs.head(),e);
      logs.consume(row);
      write(fd,row);
    };
    try {
      for(let i=0;i<limit&&!logs.terminal();i++) {
        const {active,block}=logs.next();
        append({kind:'block',ref:references[active]!,block});
        for(const {job,as} of gateSchedule(logs.manifest()!,active,block)) {
          let game:GateGame;
          try {
            game=await play(job,as);
            validateGame(game,job);
          } catch(e) {
            // No incomplete block score, no alternative policy, no resend or new salt.
            append({kind:'abort',reason:'invalid',detail:String(e).slice(0,512)||'Unknown game failure'});
            report(logs);process.exitCode=2;return;
          }
          append({kind:'game',job,as,game});
        }
        append({kind:'seal',contrast:logs.preview()});
        report(logs);
      }
    } finally {closeSync(fd);}
  } finally {closeSync(lease);unlinkSync(lock);}
}
