import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {openRankRehearsal,RANK_RELEASE_ENABLED} from '../scripts/music-challenge/rank-admission-rehearsal.mjs';
import {openPracticeReceiptStore} from '../scripts/music-challenge/practice-receipts.mjs';
const mode='synthetic-ranked-rehearsal';
const who=()=>({id:randomUUID(),role:'member',session_version:1,source_session_id:randomUUID()});
const qualification=(p,patch={})=>({attemptId:randomUUID(),memberId:p.id,sourceSessionId:p.source_session_id,
  sessionVersion:p.session_version,ruleset:'guess-the-game-fixture-v1',classification:mode,
  evidenceDigest:randomBytes(32).toString('hex'),rounds:5,correct:5,score:575,maxScore:575,...patch});
function setup(){
  const a={},b={},p=who(),other=who(),identities=new Map([[a,p],[b,other]]),evidence=new Map();
  const options={mode,filename:':memory:',verifyExisting:context=>identities.get(context),
    readQualification:attemptId=>evidence.get(attemptId),bindingKey:randomBytes(32)};
  function add(identity,patch){const q=qualification(identity,patch);evidence.set(q.attemptId,q);return q;}
  return {a,b,p,other,identities,evidence,options,add};
}
const deny=(f,code)=>assert.throws(f,{code});
test('public release gate false; production mode and missing trusted sources are rejected',()=>{
  const {options}=setup();assert.equal(RANK_RELEASE_ENABLED,false);
  assert.throws(()=>openRankRehearsal({...options,mode:'production'}),/Synthetic/);
  assert.throws(()=>openRankRehearsal({...options,verifyExisting:null}),/trusted/);
  assert.throws(()=>openRankRehearsal({...options,readQualification:null}),/trusted/);
  const db=openRankRehearsal(options);try{assert.equal(db.publicReleaseEnabled,false);assert.deepEqual(db.privateTop(),[]);}finally{db.close();}
});
test('no client score, proof or practice receipt can enter private ranking',()=>{
  const {a,p,options,add,evidence}=setup();const db=openRankRehearsal(options);
  try{
    const q=add(p);deny(()=>db.admit(a,q.attemptId,{score:999999}),'INVALID_ATTEMPT');
    deny(()=>db.admit(p,q.attemptId),'AUTH_REQUIRED');
    deny(()=>db.admit(a,randomUUID()),'QUALIFICATION_REQUIRED');
    evidence.set(q.attemptId,{sessionId:q.attemptId,score:575,rounds:5,correct:5,maxScore:575,
      classification:'fixture-practice',eligibleForSubmission:false});
    deny(()=>db.admit(a,q.attemptId),'QUALIFICATION_REQUIRED');assert.equal(db.count(),0);
  }finally{db.close();}
});
test('valid synthetic event admitted once, exact retry unchanged; conflict never replaces original',()=>{
  const {a,p,options,add,evidence}=setup();const db=openRankRehearsal(options);
  try{
    const q=add(p);const r=db.admit(a,q.attemptId);assert.equal(r.publicRankingUpdated,false);
    assert.deepEqual(db.admit(a,q.attemptId),r);assert.equal(db.count(),1);
    evidence.set(q.attemptId,{...q,score:574});deny(()=>db.admit(a,q.attemptId),'ATTEMPT_CONFLICT');
    assert.equal(db.privateTop()[0].score,575);
  }finally{db.close();}
});
test('replayed evidence across attempt IDs and accounts rejects atomically',()=>{
  const {a,b,p,other,options,add}=setup();const db=openRankRehearsal(options);
  try{
    const q=add(p);db.admit(a,q.attemptId);
    deny(()=>db.admit(a,add(p,{evidenceDigest:q.evidenceDigest}).attemptId),'EVIDENCE_REPLAY');
    deny(()=>db.admit(b,add(other,{evidenceDigest:q.evidenceDigest}).attemptId),'EVIDENCE_REPLAY');
    assert.equal(db.count(),1);
  }finally{db.close();}
});
test('source session, membership and generation are rechecked on every admission and retry',()=>{
  const {a,b,p,options,add,identities}=setup();const db=openRankRehearsal(options);
  try{
    const q=add(p);deny(()=>db.admit(b,q.attemptId),'QUALIFICATION_REQUIRED');db.admit(a,q.attemptId);
    identities.set(a,{...p,source_session_id:randomUUID()});deny(()=>db.admit(a,q.attemptId),'QUALIFICATION_REQUIRED');
    identities.set(a,{...p,session_version:2});deny(()=>db.admit(a,q.attemptId),'QUALIFICATION_REQUIRED');
    identities.delete(a);deny(()=>db.admit(a,q.attemptId),'AUTH_REQUIRED');assert.equal(db.count(),1);
  }finally{db.close();}
});
test('best score per member; lower attempt cannot replace personal best, tied scores share rank',()=>{
  const {a,b,p,other,identities,options,add}=setup();const db=openRankRehearsal(options);
  try{
    db.admit(a,add(p,{score:570}).attemptId);db.admit(a,add(p,{score:500}).attemptId);
    db.admit(b,add(other,{score:570}).attemptId);
    const c={},third=who();identities.set(c,third);db.admit(c,add(third,{score:550}).attemptId);
    assert.deepEqual(db.privateTop().map(x=>[x.score,x.rank]),[[570,1],[570,1],[550,3]]);
    assert.equal(db.count(),4);
    assert.ok(!JSON.stringify(db.privateTop()).includes(p.id));
  }finally{db.close();}
});
test('top ten list is bounded, stable and excludes repeated member entries',()=>{
  const {identities,options,add}=setup();const db=openRankRehearsal(options);
  try{
    for(let i=0;i<12;i++){
      const ctx={},p=who();identities.set(ctx,p);db.admit(ctx,add(p,{score:575-i}).attemptId);
    }
    assert.deepEqual(db.privateTop().map(x=>x.score),Array.from({length:10},(_,i)=>575-i));
  }finally{db.close();}
});
test('malformed, impossible, wrong ruleset or non-synthetic qualification cannot enter',()=>{
  const {a,p,options,add}=setup();const db=openRankRehearsal(options);
  try{
    for(const patch of [{score:999},{score:499},{correct:0},{rounds:4},{maxScore:1},
      {classification:'ranked'},{classification:'fixture-practice'},{ruleset:'other'},
      {sessionVersion:'1'},{memberId:randomUUID()},{evidenceDigest:'fake'},{audioUrl:'test'}]){
      deny(()=>db.admit(a,add(p,patch).attemptId),'QUALIFICATION_REQUIRED');
    }assert.equal(db.count(),0);
  }finally{db.close();}
});
test('two connections preserve exact admission through reopen, different key refuses existing DB',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'ccg-rank-rehearsal-'));const filename=join(dir,'rank.sqlite');
  const {a,p,options,add}=setup(),opts={...options,filename};const q=add(p);
  let first,second;
  try{
    first=openRankRehearsal(opts);second=openRankRehearsal(opts);
    first.admit(a,q.attemptId);second.admit(a,q.attemptId);assert.equal(second.count(),1);
    first.close();first=null;second.close();second=null;
    assert.throws(()=>openRankRehearsal({...opts,bindingKey:randomBytes(32)}),/changed private/);
    first=openRankRehearsal(opts);assert.equal(first.privateTop()[0].score,575);
  }finally{first?.close();second?.close();await rm(dir,{recursive:true,force:true});}
});
test('rank rehearsal refuses practice database rather than repurposing it',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'ccg-rank-refusal-'));const filename=join(dir,'practice.sqlite');
  const {options}=setup();
  try{
    const practice=openPracticeReceiptStore(filename);practice.close();
    assert.throws(()=>openRankRehearsal({...options,filename}),/unrelated/);
    const reopened=openPracticeReceiptStore(filename);try{assert.equal(reopened.count(),0);}finally{reopened.close();}
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('concurrent independent worker connections settle exact retry and reused evidence atomically',async()=>{
  const {Worker}=await import('node:worker_threads');
  const dir=await mkdtemp(join(tmpdir(),'ccg-rank-race-')),filename=join(dir,'rank.sqlite');
  const {options,p}=setup();const opts={...options,filename};
  const moduleUrl=new URL('../scripts/music-challenge/rank-admission-rehearsal.mjs',import.meta.url).href;
  const source=`
    import {parentPort,workerData} from 'node:worker_threads';
    import {openRankRehearsal} from ${JSON.stringify(moduleUrl)};
    const {filename,key,p,q,barrier}=workerData;
    const db=openRankRehearsal({mode:'synthetic-ranked-rehearsal',filename,bindingKey:Buffer.from(key),
      verifyExisting:()=>p,readQualification:()=>q});
    parentPort.postMessage({ready:true});
    Atomics.wait(new Int32Array(barrier),0,0,5000);
    try{db.admit(null,q.attemptId);parentPort.postMessage({code:'OK'});}
    catch(e){parentPort.postMessage({code:e.code||e.message});}
    finally{db.close();}
  `;
  async function race(qualifications){
    const barrier=new SharedArrayBuffer(4);let ready=0;
    const workers=qualifications.map(q=>new Worker(new URL('data:text/javascript,'+encodeURIComponent(source)),
      {workerData:{filename,key:opts.bindingKey,p,q,barrier}}));
    try{
      return await Promise.all(workers.map(w=>new Promise((resolve,reject)=>{
        w.on('message',m=>{if(m.ready){if(++ready===workers.length){Atomics.store(new Int32Array(barrier),0,1);Atomics.notify(new Int32Array(barrier),0);}return;}resolve(m.code);});
        w.once('error',reject);w.once('exit',c=>{if(c!==0)reject(new Error('worker exit '+c));});
      })));
    }finally{await Promise.all(workers.map(w=>w.terminate()));}
  }
  try{
    const q=qualification(p);
    assert.deepEqual((await race([q,q])).sort(),['OK','OK']);
    const q2=qualification(p),q3={...q2,attemptId:randomUUID()};
    assert.deepEqual((await race([q2,q3])).sort(),['EVIDENCE_REPLAY','OK']);
    const db=openRankRehearsal(opts);try{assert.equal(db.count(),2);assert.equal(db.privateTop().length,1);}finally{db.close();}
  }finally{await rm(dir,{recursive:true,force:true});}
});
