import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startRehearsal} from '../scripts/music-challenge/rehearsal-server.mjs';
import {createSessionClient} from '../scripts/music-challenge/session-client.mjs';
import {FIXTURES} from '../scripts/music-challenge/fixture-signals.mjs';

test('actual preview server and browser transport complete five rounds, resume, replay and restart without rank writes',async()=>{
  let now=100;
  const server=await startRehearsal({authorityClock:()=>now,random:()=>.5});
  try{
    async function browser(){
      const home=await fetch(server.origin);assert.equal(home.status,200);
      const cookie=home.headers.get('set-cookie');assert.match(cookie,/HttpOnly; SameSite=Strict/);
      const header=cookie.split(';')[0];
      return {header,client:createSessionClient({fetcher:(path,options)=>fetch(server.origin+path,{...options,
        headers:{...options.headers,cookie:header,origin:server.origin}})})};
    }
    const a=await browser(),b=await browser(),client=a.client;
    const script=await (await fetch(server.origin+'/preview.mjs')).text();
    assert.match(script,/client\.answer/);assert.doesNotMatch(script,/createFixtureChallenge/);
    assert.equal((await fetch(server.origin+'/session-authority.mjs')).status,404);
    assert.equal((await fetch(server.origin+'/rights-ledger.json')).status,404);
    assert.equal((await fetch(server.origin+'/engine.mjs')).status,404);
    assert.equal((await fetch(server.origin+'/fixture/start',{method:'POST',headers:{'content-type':'application/json',cookie:a.header},body:'{"requestId":"x"}'})).status,403);
    const forged=await fetch(server.origin+'/fixture/start',{method:'POST',headers:{'content-type':'application/json',cookie:a.header,origin:server.origin},body:'{"requestId":"x","score":99999}'});
    assert.equal(forged.status,400);
    let s=await client.start('r1');
    await assert.rejects(b.client.read(s),e=>e.code==='SESSION_NOT_FOUND');
    assert.deepEqual(await client.resume(),s);
    assert.deepEqual(await client.start('r1'),s);
    for(let i=0;i<5;i++){
      const clue=await client.cue(s);now+=1000;
      assert.deepEqual(await client.cue(s),clue);
      const read=await client.read(s);assert.equal(read.remainingMs,14000);
      const id=FIXTURES.find(f=>f.pulses===clue.pulses).id;
      const result=await client.answer(s,id);assert.equal(result.score,114*(i+1));
      assert.deepEqual(await client.answer(s,id),result);
      s=await client.next(result);
    }
    assert.equal(s.receipt.score,570);assert.equal(s.receipt.eligibleForSubmission,false);
    assert.equal((await fetch(server.origin+'/fixture/submit',{method:'POST'})).status,404);
    const fresh=await client.start('r2');assert.equal(fresh.score,0);assert.notEqual(fresh.sessionId,s.sessionId);
  }finally{await server.close();}
});
test('same browser refresh preserves active session; timer and timeout authoritative',async()=>{
  let now=0;const server=await startRehearsal({authorityClock:()=>now,random:()=>.5});
  try{
    const origin=server.origin,home=await fetch(origin),cookie=home.headers.get('set-cookie').split(';')[0];
    const client=createSessionClient({fetcher:(path,options)=>fetch(origin+path,{...options,headers:{...options.headers,cookie,origin}})});
    const s=await client.start('first');now=5000;
    const reload=await fetch(origin,{headers:{cookie}});assert.equal(reload.headers.get('set-cookie'),null);
    assert.equal((await client.resume()).sessionId,s.sessionId);assert.equal((await client.resume()).remainingMs,10000);
    now=15000;const timeup=await client.read(s);
    assert.equal(timeup.phase,'revealed');assert.equal(timeup.result.answer,null);
    await assert.rejects(client.answer(s,s.options[0].id),e=>e.code==='ROUND_CLOSED');
  }finally{await server.close();}
});
