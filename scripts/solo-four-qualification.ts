/** File-local clerk: immutable reviewed executable, fixed schedule, one worker
 * and CPU, one written action at a time. No automatic release/seed creation. */
import {execFileSync,spawnSync} from 'node:child_process';
import {constants,closeSync,existsSync,fstatSync,fsyncSync,lstatSync,openSync,readFileSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';
import {isDeepStrictEqual as eq} from 'node:util';
import {isMainThread,parentPort,Worker,workerData} from 'node:worker_threads';
import {l20Source,seats} from './solo-four-compat';
import {comparisonRefs,unsupportedS29} from './solo-four-support';
import {GameFault,runFourGame,sha,type Job} from './solo-four-play';
import {assertL20MirrorPair,budget,hex64,other,protocol,repetitions,schedule,summarize,validMatch,validSmoke,type Match,type Row,type Slot} from './solo-four-schedule';

const json=(value:unknown)=>JSON.stringify(value)+'\n';
const envKeys=['NODE_OPTIONS','NODE_PATH','LD_PRELOAD','LD_LIBRARY_PATH'] as const;
const hex40=/^[a-f0-9]{40}$/;
const modes=['describe','probe','smoke','next','status','finish'] as const;
const fail=()=>{throw Error('Missing local release with three approvals bound to this exact clean source and bundle');};
type Release={protocol:string;source:string;tree:string;bundle:string;seedCommitment:string;
  approvals:{reviewer:string;source:string;tree:string;bundle:string;decision:'APPROVE'}[]};
type Bound<T>={version:string;releaseHash:string;payloadHash:string;payload:T};

export function validateRelease(r:Release,current:Pick<Release,'source'|'tree'|'bundle'>){
  if(!r||r.protocol!==protocol||!hex40.test(r.source)||!hex40.test(r.tree)||!hex64.test(r.bundle)||
     !hex64.test(r.seedCommitment)||r.source!==current.source||r.tree!==current.tree||r.bundle!==current.bundle||
     !Array.isArray(r.approvals)||r.approvals.length!==3||new Set(r.approvals.map(a=>a?.reviewer)).size!==3||
     r.approvals.some(a=>!a||typeof a.reviewer!=='string'||!/^[A-Za-z0-9_.-]{2,64}$/.test(a.reviewer)||
       a.decision!=='APPROVE'||a.source!==r.source||a.tree!==r.tree||a.bundle!==r.bundle)) fail();
}
export const parseMode=(args:readonly string[])=>{
  if(args.length!==1||!modes.includes(args[0] as typeof modes[number]))throw Error('Use exactly one mode: '+modes.join(' | '));
  return args[0] as typeof modes[number];
};
export function pack<T>(releaseHash:string,payload:T):Bound<T>{
  return {version:protocol,releaseHash,payloadHash:sha(json(payload)),payload};
}
export function unpack<T>(releaseHash:string,raw:string):T{
  const c=JSON.parse(raw) as Bound<T>;
  if(!c||Object.keys(c).length!==4||raw!==json(c)||c.version!==protocol||c.releaseHash!==releaseHash||
     c.payloadHash!==sha(json(c.payload)))throw Error('Invalid bound record');
  return c.payload;
}
function identity(){
  const git=(...args:string[])=>execFileSync('git',args,{encoding:'utf8'}).trim();
  if(git('status','--porcelain','--untracked-files=no'))fail();
  execFileSync('git',['merge-base','--is-ancestor',l20Source,'HEAD'],{stdio:'ignore'});
  return {source:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),
    bundle:sha(readFileSync(fileURLToPath(import.meta.url))),common:resolve(git('rev-parse','--git-common-dir'))};
}
function assertOneCpu(){
  const allowed=readFileSync('/proc/thread-self/status','utf8').match(/^Cpus_allowed_list:\s*(\d+)\s*$/m);
  if(!allowed||process.execArgv.length||envKeys.some(k=>process.env[k]))throw Error('Run verified bundle with one CPU via taskset and no injected environment options');
}
function writeAtomic(file:string,value:unknown){
  if(existsSync(file))throw Error('Existing immutable record');
  const temp=file+'.part';
  const fd=openSync(temp,'wx',0o600);
  try{writeFileSync(fd,json(value));fsyncSync(fd);}finally{closeSync(fd);}
  renameSync(temp,file);
  const dir=openSync(resolve(file,'..'),'r');
  try{fsyncSync(dir);}finally{closeSync(dir);}
}
function checkSlot(row:Row,slot:Slot,allowWO:boolean){
  if(!row||!eq(row.slot,slot))throw Error('Wrong ordered slot');
  if(allowWO){
    if(!eq(row.result,wo))throw Error('Missing exact frozen objective walkover');
  } else {
    if(row.result.kind!=='played')throw Error('Non-played result without known objective waiver');
    validMatch(row.result,slot.map);
  }
}
const wo={kind:'walkover',reason:'frozen-unsupported-native-building-conjunction'} as const;
function receipt(){
  return comparisonRefs.flatMap(ref=>seats.map(referenceSeat=>({ref,referenceSeat,unsupported:unsupportedS29(ref,referenceSeat)})));
}
type Scope=ReturnType<typeof scopeFor>;
export type Attempt={pid:number;source:string;tree:string;bundle:string;job:Job};
const scopeName='.four-map-qualification-v1', lockName='openasl-offline-four-map-v1.lock';
const smokePath='smoke.json', abort='hold.json', attemptPath='attempt.json', claimPath='worker-claim.json';
const slotPath=(slot:Slot)=>'slot-'+String(slot.index).padStart(3,'0')+'.json';

function readPrivate(file:string){
  const fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
    const stat=fstatSync(fd);
    if(!stat.isFile()||stat.uid!==process.getuid!()||(stat.mode&0o077)!==0)
      throw Error('Expected owner-only regular control file');
    return readFileSync(fd,'utf8');
  }finally{closeSync(fd);}
}
function scopeFor(){
  assertOneCpu();
  const id=identity(),dir=resolve(scopeName);
  const directory=lstatSync(dir);
  if(!directory.isDirectory()||directory.uid!==process.getuid!()||(directory.mode&0o077)!==0)
    throw Error('Local four-map scope must be an owner-only real directory');
  const release=JSON.parse(readPrivate(join(dir,'release.json'))) as Release;
  validateRelease(release,id);
  const releaseHash=sha(json(release));
  const read=<T>(path:string)=>unpack<T>(releaseHash,readPrivate(join(dir,path)));
  const write=(path:string,value:unknown)=>writeAtomic(join(dir,path),pack(releaseHash,value));
  const has=(path:string)=>existsSync(join(dir,path));
  const fresh=()=>{
    const value=readPrivate(join(dir,'fresh.secret')).trim();
    if(!hex64.test(value)||sha(value)!==release.seedCommitment)throw Error('Wrong preregistered input commitment');
    return value;
  };
  return {id,releaseHash,fresh,read,write,has,dir,lockPath:join(id.common,lockName)};
}
const flock=(fd:number)=>spawnSync('flock',['-x','-n','-E','73','3'],{stdio:['ignore','ignore','ignore',fd]}).status;
function assertCoordinatorLock(path:string,fd:number){
  if(!Number.isSafeInteger(fd)||fd<3)throw Error('Invalid coordinator descriptor');
  const named=lstatSync(path,{bigint:true}),actual=fstatSync(fd,{bigint:true});
  if(!named.isFile()||named.dev!==actual.dev||named.ino!==actual.ino)throw Error('Invalid coordinator lock inode');
  // Independent descriptor must observe a busy lock; coordinator descriptor
  // itself must already share the winning open-file description.
  const probe=openSync(path,'r');
  try { if(flock(probe)!==73||flock(fd)!==0)throw Error('No coordinator-owned exclusive lock'); }
  finally {closeSync(probe);}
}
function ledger(scope:Scope){
  const known=receipt();
  const support=(ref:Slot['ref'],seat:Slot['as'])=>!known.find(x=>x.ref===ref&&x.referenceSeat===seat)!.unsupported;
  const slotWO=(slot:Slot)=>slot.map==='s29'&&!support(slot.ref,other(slot.as));
  const rows:Row[]=[],plan=schedule();
  let gap=false;
  for(const slot of plan){
    const path=slotPath(slot);
    if(!scope.has(path)){gap=true;continue;}
    if(gap)throw Error('Gap in fixed schedule');
    const row=scope.read<Row>(path);checkSlot(row,slot,slotWO(slot));
    assertL20MirrorPair(rows.at(-1),row);rows.push(row);
  }
  const smoke=scope.has(smokePath)?scope.read<Match>(smokePath):undefined;
  if(smoke)validSmoke(smoke);
  if(rows.length&&!smoke)throw Error('Qualification rows cannot precede S29 smoke');
  const dirty=scope.has(abort)||[smokePath,abort,attemptPath,'final.json'].some(p=>scope.has(p+'.part'))||
    plan.some(x=>scope.has(slotPath(x)+'.part'));
  return {support,slotWO,rows,plan,smoke,dirty,next:plan[rows.length]};
}
function expectedAttempt(scope:Scope,pid:number,job:Job):Attempt{
  const {source,tree,bundle}=scope.id;return {pid,source,tree,bundle,job};
}
export function assertAttempt(actual:unknown,expected:Attempt){
  if(!eq(actual,expected))throw Error('Unregistered worker attempt');
}
function claimWorker(scope:Scope,attempt:Attempt){
  const fd=openSync(join(scope.dir,claimPath),'wx',0o600);
  try{writeFileSync(fd,json(pack(scope.releaseHash,attempt)));fsyncSync(fd);}finally{closeSync(fd);}
  const d=openSync(scope.dir,'r');try{fsyncSync(d);}finally{closeSync(d);}
}
function admitted(input:unknown){
  if(!input||typeof input!=='object'||!('lock' in input)||!('kind' in input)||!('pulse' in input)||
     typeof input.lock!=='number'||(input.kind!=='smoke'&&input.kind!=='slot')||
     !(input.pulse instanceof BigInt64Array)||!(input.pulse.buffer instanceof SharedArrayBuffer)||
     input.pulse.length!==1||Atomics.load(input.pulse,0)!==0n||Object.keys(input).length!==3)
    throw Error('Invalid worker request');
  const scope=scopeFor();
  assertCoordinatorLock(scope.lockPath,input.lock);
  const l=ledger(scope);
  if(l.dirty||scope.has('final.json')||scope.has(claimPath))throw Error('Invalid worker ledger predecessor');
  let job:Job;
  if(input.kind==='smoke'){
    if(l.smoke||l.rows.length)throw Error('Smoke already started or sealed');
    job={kind:'smoke'};
  }else{
    if(!l.smoke||!l.next||l.slotWO(l.next))throw Error('No playable next slot after a valid smoke');
    job={kind:'slot',slot:l.next};
  }
  const expected=expectedAttempt(scope,process.pid,job);
  assertAttempt(scope.read(attemptPath),expected);
  claimWorker(scope,expected); // exclusive O_EXCL one-shot claim, even with same PID/descriptor
  return {job,source:scope.id.source,fresh:scope.fresh(),pulse:input.pulse};
}

type WorkerReason='l20-parity'|'admission'|'deadline'|'illegal'|'step-limit'|'native-or-policy'|'transport'|'watchdog'|'initialization'|'invalid-receipt';
class WorkerFault extends Error {constructor(readonly reason:WorkerReason){super(reason);}}
type Wire={ok:true;match:Match}|{ok:false;reason:WorkerReason};
function worker(kind:Job['kind'],lock:number):Promise<Match>{
  const pulse=new BigInt64Array(new SharedArrayBuffer(BigInt64Array.BYTES_PER_ELEMENT));
  const child=new Worker(new URL(import.meta.url),{workerData:{kind,lock,pulse}});
  const created=process.hrtime.bigint();
  let active=created, last=0n, done=false;
  return new Promise((ok,no)=>{
    const stop=(err:Error|undefined,match?:Match)=>{
      if(done)return;done=true;clearInterval(timer);
      // Wait until the worker is definitely gone before releasing the process lock.
      void child.terminate().then(()=>err?no(err):ok(match!),()=>no(new WorkerFault('transport')));
    };
    const timer=setInterval(()=>{
      const moment=process.hrtime.bigint();
      const p=Atomics.load(pulse,0);
      if(last!==p){active=moment;last=p;}
      if(p!==0n&&moment-p>BigInt(budget.decisionMs)*1_000_000n&&Atomics.load(pulse,0)===p)
        stop(new WorkerFault('watchdog'));
      else if(moment-active>30_000_000_000n&&Atomics.load(pulse,0)===p)
        stop(new WorkerFault('initialization'));
    },25);
    child.once('message',(r:Wire)=>r?.ok?stop(undefined,r.match):stop(new WorkerFault(r?.reason??'transport')));
    child.once('error',()=>stop(new WorkerFault('transport')));
    child.once('exit',()=>stop(new WorkerFault('transport')));
  });
}
function executeWorker(){
  let permit:ReturnType<typeof admitted>;
  try{permit=admitted(workerData);}
  catch{parentPort!.postMessage({ok:false,reason:'admission'} satisfies Wire);return;}
  const {job,source,fresh,pulse}=permit;
  try { parentPort!.postMessage({ok:true,match:runFourGame(job,source,fresh,pulse)} satisfies Wire); }
  catch(e) { parentPort!.postMessage({ok:false,reason:e instanceof GameFault?e.reason:'native-or-policy'} satisfies Wire); }
}

async function active(mode:'smoke'|'next'|'status'|'finish'){
  const scope=scopeFor(),{read,write,has,dir,lockPath}=scope;
  const lock=openSync(lockPath,'a',0o600);
  try{
    if(flock(lock)!==0)throw Error('Four-map runner is already occupied or flock is unavailable');
    const {support,slotWO,rows,plan,smoke,dirty,next}=ledger(scope);
    const held=dirty||has(attemptPath)||has(claimPath);
    if(mode==='status'){
      const walkovers=rows.filter(x=>x.result.kind==='walkover').length;
      return {protocol,smoke:!!smoke,held,complete:rows.length,scheduled:plan.length,
        played:rows.length-walkovers,walkovers,next:plan[rows.length]??null};
    }
    if(held)throw Error('Held or unsealed attempt; do not score or automatically retry');
    if(mode==='finish'){
      if(!smoke)throw Error('S29 smoke required');
      const result=summarize(rows,support);
      // A sealed identical result is safe to read again, not a new experiment.
      if(existsSync(join(dir,'final.json'))){
        if(!eq(result, read('final.json')))throw Error('Final result disagrees with bound rows');
      }else write('final.json',result);
      return result;
    }
    if(mode==='smoke'&&smoke)throw Error('Smoke already sealed');
    if(mode==='next'&&!smoke)throw Error('S29 smoke required before qualification slots');
    if(mode==='next'&&rows.length===plan.length)throw Error('Fixed schedule complete; finish only');
    const slot=next!;
    if(mode==='next'&&slotWO(slot)){
      // Knew before any simulation on this slot. No native failure is turned into a WO.
      const row={slot,result:wo};
      write(slotPath(slot),row);
      return row;
    }
    scope.fresh(); // Reject a missing or miscommitted input before registering an attempt.
    const job:Job=mode==='smoke'?{kind:'smoke'}:{kind:'slot',slot};
    const attempt=expectedAttempt(scope,process.pid,job);
    write(attemptPath,attempt);
    try{
      const match=await worker(job.kind,lock);
      assertAttempt(read(claimPath),attempt);
      if(mode==='smoke'){validSmoke(match);write(smokePath,match);}
      else{
        const row={slot,result:match};
        validMatch(match,slot.map);
        try{assertL20MirrorPair(rows.at(-1),row);}catch{throw new WorkerFault('l20-parity');}
        write(slotPath(slot),row);
      }
      unlinkSync(join(dir,claimPath));unlinkSync(join(dir,attemptPath));
      return mode==='smoke'?{smoke:'complete',match}:{slot,result:match};
    }catch(e){
      // Do not leak native exception content or match keys into a retained log.
      write(abort,{job,reason:e instanceof WorkerFault?e.reason:'invalid-receipt'});
      throw Error('Held: match did not produce an accepted native receipt');
    }
  }finally{closeSync(lock);}
}

async function main(){
  const mode=parseMode(process.argv.slice(2));
  if(mode==='describe')return {protocol,repetitions,scheduled:schedule().length,budget,references:comparisonRefs,l20Source};
  if(mode==='probe')return {protocol,seedless:true,branches:receipt()};
  return active(mode);
}
if(!isMainThread&&parentPort)executeWorker();
else if(isMainThread&&!process.env.NODE_TEST_CONTEXT&&process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
  void main().then(x=>process.stdout.write(json(x)),e=>{
    process.stderr.write((e?.code==='ENOENT'?'Missing local release or frozen artifact':e?.message??'Rejected')+'\n');
    process.exitCode=2;
  });
