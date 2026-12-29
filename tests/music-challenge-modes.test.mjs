import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFixtureChallenge,FIXTURES,ROUND_MS} from '../scripts/music-challenge/engine.mjs';
import {FIXTURE_MODES,validFixtureMode,fixtureLabel} from '../scripts/music-challenge/fixture-signals.mjs';
import {createSessionAuthority} from '../scripts/music-challenge/session-authority.mjs';
import {startRehearsal} from '../scripts/music-challenge/rehearsal-server.mjs';
import {createSessionClient} from '../scripts/music-challenge/session-client.mjs';
import {openPracticeReceiptStore} from '../scripts/music-challenge/practice-receipts.mjs';

test('mode catalogue strict and fictional labels distinct for same signal',()=>{
  assert.deepEqual(Object.keys(FIXTURE_MODES),['game','composer','year']);
  for(const invalid of ['__proto__','toString','ranked','',null,1]){
    assert.equal(validFixtureMode(invalid),false);
    assert.throws(()=>createFixtureChallenge({mode:invalid}),/Invalid challenge mode/);
  }
  for(const mode of Object.keys(FIXTURE_MODES))
    assert.equal(new Set(FIXTURES.map(f=>fixtureLabel(f,mode))).size,FIXTURES.length);
});
test('all three modes use the same authoritative unique question engine and reveal correct matching labels',()=>{
  for(const mode of Object.keys(FIXTURE_MODES)){
    const engine=createFixtureChallenge({mode,clock:()=>100,random:()=>.5}),seen=new Set();
    for(let i=0;i<5;i++){
      const state=engine.next(),signal=engine.cue(),fixture=FIXTURES.find(f=>f.pulses===signal.pulses);
      assert.equal(state.mode,mode);assert.ok(!seen.has(fixture.id));seen.add(fixture.id);
      assert.equal(state.options.length,4);
      assert.equal(state.options.find(x=>x.id===fixture.id).title,fixtureLabel(fixture,mode));
      assert.equal(engine.answer(fixture.id).result.correctTitle,fixtureLabel(fixture,mode));
    }
    assert.equal(engine.next().score,575);
  }
});
test('default remains game and composer timeout stays on server deadline',()=>{
  assert.equal(createFixtureChallenge().next().mode,'game');
  let time=0;const engine=createFixtureChallenge({mode:'composer',clock:()=>time,random:()=>.5});
  engine.next();const signal=engine.cue(),id=FIXTURES.find(f=>f.pulses===signal.pulses).id;
  time=ROUND_MS;assert.equal(engine.answer(id).result.answer,null);assert.equal(engine.tick().score,0);
});
test('mode locked to session, retries cannot silently change mode, resume preserves mode',()=>{
  const api=createSessionAuthority({authenticate:()=>({kind:'guest',id:'g'}),clock:()=>100,random:()=>.5});
  const s=api.start(null,'r','composer');
  assert.equal(s.mode,'composer');assert.deepEqual(api.start(null,'r','composer'),s);
  assert.throws(()=>api.start(null,'r','game'),{code:'REQUEST_MODE_CONFLICT'});
  assert.throws(()=>api.start(null,'other','game'),{code:'SESSION_ACTIVE'});
  assert.throws(()=>api.start(null,'bad','ranked'),{code:'INVALID_MODE'});
  assert.equal(api.resume(null).mode,'composer');
});
test('composer completes actual preview HTTP flow, stores only generic non-ranked practice receipt and can switch after finish',async()=>{
  const db=openPracticeReceiptStore(':memory:'),server=await startRehearsal({authorityClock:()=>100,random:()=>.5,receiptStore:db});
  try{
    const home=await fetch(server.origin),html=await home.text(),cookie=home.headers.get('set-cookie').split(';')[0];
    assert.match(html,/value="composer"/);assert.match(html,/value="game"/);
    const raw=await fetch(server.origin+'/fixture/start',{method:'POST',headers:{'content-type':'application/json',cookie,origin:server.origin},body:JSON.stringify({requestId:'bad',mode:'ranked'})});
    assert.equal(raw.status,409);assert.equal((await raw.json()).error,'INVALID_MODE');
    const client=createSessionClient({fetcher:(url,options)=>fetch(server.origin+url,{...options,headers:{...options.headers,cookie,origin:server.origin}})});
    let state=await client.start('composer-rehearsal','composer');
    assert.equal((await client.resume()).mode,'composer');
    await assert.rejects(client.start('composer-rehearsal','game'),e=>e.code==='REQUEST_MODE_CONFLICT');
    for(let i=0;i<5;i++){
      const clue=await client.cue(state),f=FIXTURES.find(x=>x.pulses===clue.pulses);
      assert.equal(state.options.find(o=>o.id===f.id).title,f.composer);
      state=await client.answer(state,f.id);state=await client.next(state);
    }
    assert.equal(state.mode,'composer');assert.equal(state.receipt.score,575);assert.equal(state.receipt.eligibleForSubmission,false);
    assert.deepEqual(db.get(state.sessionId),state.receipt);
    const fresh=await client.start('new','game');assert.equal(fresh.mode,'game');assert.equal(fresh.score,0);
  }finally{await server.close();db.close();}
});

test('year session preserves mode and rejects cross-mode retry',()=>{
  const api=createSessionAuthority({authenticate:()=>({kind:'guest',id:'year-guest'}),clock:()=>100,random:()=>.5});
  const s=api.start(null,'year-request','year');
  assert.equal(s.mode,'year');assert.deepEqual(api.start(null,'year-request','year'),s);
  assert.throws(()=>api.start(null,'year-request','composer'),{code:'REQUEST_MODE_CONFLICT'});
  assert.equal(api.resume(null).mode,'year');
  assert.equal(new Set(s.options.map(o=>o.title)).size,4);
  assert.ok(s.options.every(o=>/^19[89]\d$/.test(o.title)));
});
