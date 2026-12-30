import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {openPracticeReceiptStore} from '../scripts/music-challenge/practice-receipts.mjs';
import {createSessionAuthority} from '../scripts/music-challenge/session-authority.mjs';
import {startRehearsal} from '../scripts/music-challenge/rehearsal-server.mjs';
import {createSessionClient} from '../scripts/music-challenge/session-client.mjs';
import {FIXTURES} from '../scripts/music-challenge/fixture-signals.mjs';
const receipt=(patch={})=>({sessionId:randomUUID(),score:575,rounds:5,correct:5,maxScore:575,
  classification:'fixture-practice',eligibleForSubmission:false,...patch});
async function temp(fn){const dir=await mkdtemp(join(tmpdir(),'ccg-receipt-'));try{await fn(join(dir,'practice.sqlite'));}finally{await rm(dir,{recursive:true,force:true});}}
function complete(api,who,s){
  for(let i=0;i<5;i++){
    const signal=api.cue(who,s.sessionId,s.roundToken);
    const id=FIXTURES.find(f=>f.pulses===signal.pulses).id;
    s=api.answer(who,s.sessionId,s.roundToken,id);
    if(i<4)s=api.next(who,s.sessionId,s.roundToken);
  }
  return s;
}
test('durable SQLite terminal receipt survives close/reopen and exact duplicate is idempotent',()=>temp(async path=>{
  const saved=receipt();let db=openPracticeReceiptStore(path);
  assert.deepEqual(db.record(saved),saved);assert.equal(db.count(),1);db.close();
  db=openPracticeReceiptStore(path);
  try{assert.deepEqual(db.get(saved.sessionId),saved);assert.deepEqual(db.record(saved),saved);assert.equal(db.count(),1);}
  finally{db.close();}
}));
test('same ID with changed valid value conflicts and original is retained across two connections',()=>temp(async path=>{
  const saved=receipt(),first=openPracticeReceiptStore(path),second=openPracticeReceiptStore(path);
  try{
    first.record(saved);assert.deepEqual(second.record(saved),saved);
    assert.throws(()=>second.record({...saved,score:574}),/Conflicting/);
    assert.deepEqual(first.get(saved.sessionId),saved);assert.equal(first.count(),1);
  }finally{second.close();first.close();}
}));
test('reject forged ranking flag, impossible arithmetic, missing or extra fields, invalid IDs',()=>{
  const db=openPracticeReceiptStore(':memory:');
  try{
    for(const patch of [{eligibleForSubmission:true},{classification:'ranked'},{score:9999},{score:499},
      {score:100,correct:0},{correct:6},{rounds:4},{maxScore:460},{sessionId:'fake'}, {owner:'guest:private'}])
      assert.throws(()=>db.record(receipt(patch)),/Invalid/);
    const missing=receipt();delete missing.correct;assert.throws(()=>db.record(missing),/Invalid/);
    assert.equal(db.count(),0);
  }finally{db.close();}
});
test('explicit absolute local path and unrelated database rejected without altering existing table',()=>temp(async path=>{
  assert.throws(()=>openPracticeReceiptStore('relative.sqlite'),/absolute/);
  let db=new DatabaseSync(path);db.exec("CREATE TABLE existing(id TEXT); INSERT INTO existing VALUES('retain')");db.close();
  assert.throws(()=>openPracticeReceiptStore(path),/unrelated/);
  db=new DatabaseSync(path);try{assert.equal(db.prepare('SELECT id FROM existing').get().id,'retain');
    assert.equal(db.prepare('PRAGMA application_id').get().application_id,0);
  }finally{db.close();}
}));
test('authority saves only settled terminal receipt, not individual answers; retry cannot duplicate',()=>{
  const db=openPracticeReceiptStore(':memory:');const who={};
  const api=createSessionAuthority({authenticate:c=>c===who?{kind:'guest',id:'fixture'}:null,
    clock:()=>100,random:()=>.5,recordReceipt:db.record});
  try{
    const first=api.start(who,'r'),revealed=complete(api,who,first);
    assert.equal(db.count(),0);
    const end=api.next(who,revealed.sessionId,revealed.roundToken);
    assert.deepEqual(db.get(end.sessionId),end.receipt);assert.equal(end.receipt.score,575);
    assert.deepEqual(api.next(who,end.sessionId,end.roundToken),end);assert.equal(db.count(),1);
  }finally{db.close();}
});
test('post-write failure keeps active attempt; exact retry acknowledges without double persistence',()=>{
  const db=openPracticeReceiptStore(':memory:');const who={};let fail=true;
  const api=createSessionAuthority({authenticate:()=>({kind:'guest',id:'g'}),clock:()=>100,random:()=>.5,
    recordReceipt:r=>{const saved=db.record(r);if(fail){fail=false;throw new Error('simulated lost acknowledgement');}return saved;}});
  try{
    const s=complete(api,who,api.start(who,'r'));
    assert.throws(()=>api.next(who,s.sessionId,s.roundToken),{code:'RECEIPT_UNAVAILABLE'});
    assert.equal(db.count(),1);assert.throws(()=>api.start(who,'new'),{code:'SESSION_ACTIVE'});
    const resumed=api.resume(who);assert.equal(resumed.receipt.score,575);assert.equal(db.count(),1);
    assert.notEqual(api.start(who,'new').sessionId,s.sessionId);
  }finally{db.close();}
});
test('writer failure before commit and invalid acknowledgement do not disclose final success',()=>{
  let mode=0;const api=createSessionAuthority({authenticate:()=>({kind:'guest',id:'g'}),clock:()=>100,random:()=>.5,
    recordReceipt:r=>{if(mode===0)throw new Error('unavailable');if(mode===1)return {...r,score:1};return r;}});
  const s=complete(api,{},api.start({},'r'));
  assert.throws(()=>api.next({},s.sessionId,s.roundToken),{code:'RECEIPT_UNAVAILABLE'});
  mode=1;assert.throws(()=>api.read({},s.sessionId),{code:'RECEIPT_UNAVAILABLE'});
  mode=2;assert.equal(api.read({},s.sessionId).receipt.score,575);
});
test('actual preview completes with SQLite receipt, no storage source or score lookup exposed, survives server shutdown',()=>temp(async path=>{
  let db=openPracticeReceiptStore(path);
  const server=await startRehearsal({authorityClock:()=>100,random:()=>.5,receiptStore:db});
  let terminal;
  try{
    const home=await fetch(server.origin),cookie=home.headers.get('set-cookie').split(';')[0];
    const client=createSessionClient({fetcher:(url,options)=>fetch(server.origin+url,{...options,headers:{...options.headers,cookie,origin:server.origin}})});
    let s=await client.start('r');for(let i=0;i<5;i++){
      const clue=await client.cue(s);s=await client.answer(s,FIXTURES.find(f=>f.pulses===clue.pulses).id);s=await client.next(s);
    }
    terminal=s.receipt;assert.equal(db.count(),1);
    assert.equal((await fetch(server.origin+'/practice-receipts.mjs')).status,404);
    assert.equal((await fetch(server.origin+'/fixture/receipts',{method:'POST'})).status,404);
    assert.deepEqual(await client.next(s),s);
  }finally{await server.close();db.close();}
  db=openPracticeReceiptStore(path);try{assert.deepEqual(db.get(terminal.sessionId),terminal);assert.equal(db.count(),1);}finally{db.close();}
}));
