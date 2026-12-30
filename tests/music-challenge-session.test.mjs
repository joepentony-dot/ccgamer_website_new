import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSessionAuthority,SESSION_TTL_MS,SessionError} from '../scripts/music-challenge/session-authority.mjs';
import {FIXTURES,ROUND_MS} from '../scripts/music-challenge/engine.mjs';
function setup(maxSessions=256) {
  let time=100;
  const alice=Object.freeze({}),bob=Object.freeze({}),guest=Object.freeze({}),sameGuest=Object.freeze({});
  const identities=new Map([[alice,{kind:'member',id:'alice'}],[bob,{kind:'member',id:'bob'}],
    [guest,{kind:'guest',id:'alice'}],[sameGuest,{kind:'guest',id:'alice'}]]);
  const api=createSessionAuthority({authenticate:context=>identities.get(context),clock:()=>time,random:()=>.5,maxSessions});
  return {api,alice,bob,guest,sameGuest,identities,advance:ms=>time+=ms,set:ms=>time=ms};
}
const code=(fn,expected)=>assert.throws(fn,e=>e instanceof SessionError&&e.code===expected);
const correct=(api,who,state)=>FIXTURES.find(f=>f.pulses===api.cue(who,state.sessionId,state.roundToken).pulses).id;
function complete(api,who,state){
  while(state.phase!=='finished'){
    if(state.phase==='playing')state=api.answer(who,state.sessionId,state.roundToken,correct(api,who,state));
    state=api.next(who,state.sessionId,state.roundToken);
  }
  return state;
}
test('a trusted resolver is required; caller-supplied principal cannot authenticate',()=>{
  assert.throws(()=>createSessionAuthority(),/resolver/);
  const {api}=setup();code(()=>api.start({kind:'member',id:'alice'},'r'),'AUTH_REQUIRED');
});
test('active session scoped to trusted owner; cross-account read, cue, answer, next rejected',()=>{
  const {api,alice,bob,guest}=setup(),s=api.start(alice,'r');
  for(const who of [bob,guest]){
    code(()=>api.read(who,s.sessionId),'SESSION_NOT_FOUND');
    code(()=>api.cue(who,s.sessionId,s.roundToken),'SESSION_NOT_FOUND');
    code(()=>api.answer(who,s.sessionId,s.roundToken,'orbit'),'SESSION_NOT_FOUND');
    code(()=>api.next(who,s.sessionId,s.roundToken),'SESSION_NOT_FOUND');
  }
  assert.notEqual(api.start(guest,'r').sessionId,s.sessionId);
});
test('auth rechecked on every operation; revoked synthetic context rejected',()=>{
  const {api,alice,identities}=setup(),s=api.start(alice,'r');identities.delete(alice);
  code(()=>api.read(alice,s.sessionId),'AUTH_REQUIRED');
  code(()=>api.answer(alice,s.sessionId,s.roundToken,'orbit'),'AUTH_REQUIRED');
});
test('start retry idempotent and one active attempt per principal, recover through resume',()=>{
  const {api,alice,guest,sameGuest}=setup(),s=api.start(alice,'r');
  assert.equal(api.start(alice,'r').sessionId,s.sessionId);
  code(()=>api.start(alice,'other'),'SESSION_ACTIVE');
  assert.equal(api.resume(alice).sessionId,s.sessionId);
  const g=api.start(guest,'r');assert.equal(api.resume(sameGuest).sessionId,g.sessionId);
});
test('round does not disclose result or private owner/deck; mutable caller cannot tamper',()=>{
  const {api,alice}=setup(),s=api.start(alice,'r');
  assert.equal(s.result,null);assert.equal(s.receipt,null);assert.equal(s.options.length,4);
  assert.ok(!('owner' in s)&&!('engine' in s)&&!('correctId' in s));
  assert.throws(()=>{s.score=999;},TypeError);assert.throws(()=>{s.options[0].id='bad';},TypeError);
  assert.equal(api.read(alice,s.sessionId).score,0);
});
test('server timer cannot be reset by replay, read, retry, clock rollback or invalid answer',()=>{
  const {api,alice,advance,set}=setup(),s=api.start(alice,'r');
  advance(5000);api.cue(alice,s.sessionId,s.roundToken);assert.equal(api.start(alice,'r').remainingMs,10000);
  code(()=>api.answer(alice,s.sessionId,s.roundToken,'bad'),'INVALID_CHOICE');
  set(100);assert.equal(api.read(alice,s.sessionId).remainingMs,10000);
  set(15100);const timed=api.read(alice,s.sessionId);assert.equal(timed.result.answer,null);assert.equal(timed.score,0);
  code(()=>api.cue(alice,s.sessionId,s.roundToken),'ROUND_CLOSED');
  code(()=>api.answer(alice,s.sessionId,s.roundToken,'orbit'),'ROUND_CLOSED');
});
test('correct answer settled once, duplicate exact choice returns same score; contradictory retry blocked',()=>{
  const {api,alice,advance}=setup(),s=api.start(alice,'r'),id=correct(api,alice,s);
  advance(1000);
  const a=api.answer(alice,s.sessionId,s.roundToken,id);assert.equal(a.score,114);
  assert.deepEqual(api.answer(alice,s.sessionId,s.roundToken,id),a);
  code(()=>api.answer(alice,s.sessionId,s.roundToken,s.options.find(o=>o.id!==id).id),'ROUND_CLOSED');
  assert.equal(api.read(alice,s.sessionId).score,114);
});
test('cannot skip open round or reuse stale token on next, answer or cue',()=>{
  const {api,alice}=setup(),s=api.start(alice,'r');code(()=>api.next(alice,s.sessionId,s.roundToken),'ROUND_OPEN');
  const a=api.answer(alice,s.sessionId,s.roundToken,correct(api,alice,s));
  const second=api.next(alice,a.sessionId,a.roundToken);assert.equal(second.round,2);
  code(()=>api.next(alice,s.sessionId,s.roundToken),'STALE_ROUND');
  code(()=>api.answer(alice,s.sessionId,s.roundToken,'orbit'),'STALE_ROUND');
  code(()=>api.cue(alice,s.sessionId,s.roundToken),'STALE_ROUND');
  assert.equal(api.read(alice,s.sessionId).round,2);
});
test('terminal score computed by server, never rank eligible; duplicate final next is stable',()=>{
  const {api,alice}=setup(),s=api.start(alice,'r'),end=complete(api,alice,s);
  assert.deepEqual(end.receipt,{sessionId:s.sessionId,score:575,rounds:5,correct:5,maxScore:575,classification:'fixture-practice',eligibleForSubmission:false});
  assert.equal(end.publicReleaseEnabled,false);assert.equal(end.eligibleForSubmission,false);
  assert.deepEqual(api.next(alice,end.sessionId,end.roundToken),end);
  code(()=>api.answer(alice,end.sessionId,end.roundToken,'orbit'),'SESSION_FINISHED');
  assert.deepEqual(api.start(alice,'r'),end);assert.notEqual(api.start(alice,'new').sessionId,s.sessionId);
  assert.equal(api.start(alice,'r').receipt.score,575);
});
test('mixed wrong answers and timed-out rounds add no points and count as settled',()=>{
  const {api,alice,advance}=setup();
  let s=api.start(alice,'r');
  for(let i=0;i<5;i++){
    if(i%2===0){advance(ROUND_MS);s=api.read(alice,s.sessionId);}
    else{s=api.answer(alice,s.sessionId,s.roundToken,s.options.find(o=>o.id!==correct(api,alice,s)).id);}
    s=api.next(alice,s.sessionId,s.roundToken);
  }
  assert.equal(s.receipt.score,0);assert.equal(s.receipt.correct,0);assert.equal(s.receipt.rounds,5);
});
test('session expiry cleans both active and request indices and releases capacity',()=>{
  const {api,alice,bob,advance}=setup(1),s=api.start(alice,'r');
  code(()=>api.start(bob,'r'),'CAPACITY_REACHED');
  advance(SESSION_TTL_MS);code(()=>api.read(alice,s.sessionId),'SESSION_NOT_FOUND');
  code(()=>api.resume(alice),'SESSION_NOT_FOUND');
  const fresh=api.start(bob,'r');assert.notEqual(fresh.sessionId,s.sessionId);
});
test('invalid request and unknown session identifiers fail with bounded errors',()=>{
  const {api,alice}=setup();
  code(()=>api.start(alice,'a'.repeat(97)),'INVALID_REQUEST_ID');
  code(()=>api.read(alice,'unknown'),'SESSION_NOT_FOUND');
  code(()=>api.read(alice,{}),'SESSION_NOT_FOUND');
});
test('no client score or leaderboard-write API exists, invalid clock and capacity fail closed',()=>{
  const {api,alice,set}=setup();assert.equal(api.submit,undefined);assert.equal(api.leaderboard,undefined);
  set(NaN);code(()=>api.start(alice,'r'),'CLOCK_UNAVAILABLE');
  assert.throws(()=>createSessionAuthority({authenticate:()=>null,maxSessions:257}),/capacity/);
});
