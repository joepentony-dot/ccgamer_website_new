import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {createSyntheticMemberResolver,createSyntheticMemberChallenge,MEMBER_PRODUCTION_RELEASE_ENABLED} from '../scripts/music-challenge/member-session-binding.mjs';
import {FIXTURES} from '../scripts/music-challenge/fixture-signals.mjs';
import {openPracticeReceiptStore} from '../scripts/music-challenge/practice-receipts.mjs';

const identity=(patch={})=>({id:randomUUID(),role:'member',session_version:3,source_session_id:randomUUID(),...patch});
function setup(options={}){
  const a={},b={},other={},guest={},tokens=new Map(),first=identity();
  tokens.set(a,first);tokens.set(b,{...first});tokens.set(other,identity());
  let calls=0;
  const bindingKey=randomBytes(32);
  const verifyExisting=context=>{calls++;return tokens.get(context);};
  const defaults={mode:'synthetic-rehearsal',verifyExisting,bindingKey,clock:()=>100,random:()=>.5};
  const api=createSyntheticMemberChallenge({...defaults,...options});
  return {a,b,other,guest,tokens,first,defaults,api,calls:()=>calls};
}
const denied=(fn,code)=>assert.throws(fn,{code});
test('adapter is synthetic only and requires trusted resolver and separate key',()=>{
  const {defaults}=setup();
  assert.equal(MEMBER_PRODUCTION_RELEASE_ENABLED,false);
  assert.throws(()=>createSyntheticMemberResolver({...defaults,mode:'production'}),/synthetic/);
  assert.throws(()=>createSyntheticMemberResolver({...defaults,mode:undefined}),/synthetic/);
  assert.throws(()=>createSyntheticMemberResolver({...defaults,bindingKey:Buffer.alloc(16)}),/binding key/);
  assert.throws(()=>createSyntheticMemberResolver({...defaults,verifyExisting:undefined}),/verifier/);
});
test('trusted verification is required on every operation; browser-declared proof is not identity',()=>{
  const {api,a,first,calls}=setup();
  denied(()=>api.start(first,'r'),'AUTH_REQUIRED');
  const s=api.start(a,'r');const before=calls();
  api.read(a,s.sessionId);api.cue(a,s.sessionId,s.roundToken);api.resume(a);
  assert.equal(calls()-before,3);
});
test('same verified source session resumes across credentials, denies different account and guest',()=>{
  const {api,a,b,other,guest}=setup();const s=api.start(a,'r');
  assert.equal(api.resume(b).sessionId,s.sessionId);
  assert.deepEqual(api.read(b,s.sessionId),s);
  denied(()=>api.read(other,s.sessionId),'SESSION_NOT_FOUND');
  denied(()=>api.start(guest,'r'),'AUTH_REQUIRED');
  denied(()=>api.read(guest,s.sessionId),'AUTH_REQUIRED');
});
test('changed source session and local security generation cannot take over the old attempt',()=>{
  const {api,a,b,tokens,first}=setup(),s=api.start(a,'r');
  tokens.set(b,{...first,source_session_id:randomUUID()});
  denied(()=>api.read(b,s.sessionId),'SESSION_NOT_FOUND');
  denied(()=>api.answer(b,s.sessionId,s.roundToken,'orbit'),'SESSION_NOT_FOUND');
  tokens.set(a,{...first,session_version:first.session_version+1});
  denied(()=>api.resume(a),'SESSION_NOT_FOUND');
  denied(()=>api.next(a,s.sessionId,s.roundToken),'SESSION_NOT_FOUND');
});
test('logout, verifier outage, privileged roles and malformed proof all fail closed without guest fallback',()=>{
  const {api,a,first,tokens}=setup();const s=api.start(a,'r');
  const invalid=[null,undefined,{...first,role:'admin'},{...first,role:'guest'},
    {...first,session_version:-1},{...first,session_version:'3'},{...first,session_version:2**53},
    {...first,id:'00000000-0000-0000-0000-000000000000'},{...first,source_session_id:'bad'},
    {...first,id:first.id.toUpperCase()},{...first,email:'fake@example.invalid'},{id:first.id}];
  for(const proof of invalid){tokens.set(a,proof);denied(()=>api.read(a,s.sessionId),'AUTH_REQUIRED');}
  const failing=createSyntheticMemberChallenge({mode:'synthetic-rehearsal',bindingKey:randomBytes(32),
    verifyExisting:()=>{throw new Error('unavailable');}});
  denied(()=>failing.start({},'r'),'AUTH_REQUIRED');
});
test('async/non-verified return is not accepted by synchronous fixture adapter',()=>{
  const resolver=createSyntheticMemberResolver({mode:'synthetic-rehearsal',bindingKey:randomBytes(32),
    verifyExisting:()=>Promise.resolve(identity())});
  assert.equal(resolver({}),null);
  const rejected=createSyntheticMemberResolver({mode:'synthetic-rehearsal',bindingKey:randomBytes(32),
    verifyExisting:()=>Promise.reject(new Error('unavailable'))});
  assert.equal(rejected({}),null);
});
test('binding is stable for same proof, scoped to distinct key and has no raw source identity',()=>{
  const {a,b,first,defaults}=setup(),resolve=createSyntheticMemberResolver(defaults);
  const p=resolve(a);assert.match(p.id,/^[a-f0-9]{64}$/);assert.deepEqual(p,resolve(b));
  assert.ok(!JSON.stringify(p).includes(first.id));
  const other=createSyntheticMemberResolver({...defaults,bindingKey:randomBytes(32)});
  assert.notEqual(p.id,other(a).id);
});
test('verified member can finish practice with durable receipt only; identity never persisted or exposed',()=>{
  const db=openPracticeReceiptStore(':memory:');const {api,a,b,first}=setup({recordReceipt:db.record});
  try{
    let s=api.start(a,'request');for(let i=0;i<5;i++){
      const signal=api.cue(b,s.sessionId,s.roundToken);
      s=api.answer(a,s.sessionId,s.roundToken,FIXTURES.find(f=>f.pulses===signal.pulses).id);
      s=api.next(b,s.sessionId,s.roundToken);
    }
    assert.equal(s.receipt.score,575);assert.equal(s.receipt.eligibleForSubmission,false);
    assert.equal(s.publicReleaseEnabled,false);assert.equal(db.count(),1);
    const saved=db.get(s.sessionId);assert.deepEqual(saved,s.receipt);
    for(const raw of [first.id,first.source_session_id,'session_version','source_session_id'])
      assert.ok(!JSON.stringify(saved).includes(raw)&&!JSON.stringify(s).includes(raw));
    assert.equal(api.submit,undefined);assert.equal(api.leaderboard,undefined);
  }finally{db.close();}
});
