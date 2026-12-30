import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startRehearsal} from '../scripts/music-challenge/rehearsal-server.mjs';
import {createSessionClient} from '../scripts/music-challenge/session-client.mjs';
import {createBroadcastProjection,projectBroadcast} from '../scripts/music-challenge/broadcast-projection.mjs';
import {FIXTURES} from '../scripts/music-challenge/fixture-signals.mjs';
const sample={sessionId:'private',roundToken:'private-token',mode:'game',phase:'playing',round:1,total:5,score:0,remainingMs:15000,options:['One','Two','Three','Four'].map((title,i)=>({id:'private-'+i,title}))};
test('projection whitelists only display fields; rejects malformed trusted state',()=>{
  const state=projectBroadcast({...sample,receipt:{secret:'private'},correctId:'private'});
  assert.deepEqual(Object.keys(state).sort(),['choices','mode','phase','practiceOnly','publicReleaseEnabled','remainingMs','revealedTitle','round','score','total'].sort());
  assert.equal(state.revealedTitle,null);assert.equal(state.publicReleaseEnabled,false);
  assert.doesNotMatch(JSON.stringify(state),/private/);
  assert.throws(()=>projectBroadcast({...sample,score:576}),TypeError);
  assert.throws(()=>projectBroadcast({...sample,options:[]}),TypeError);
  assert.throws(()=>projectBroadcast({...sample,phase:'revealed'}),TypeError);
});
test('ticket expiry, host staleness, rotation and owner/session separation',()=>{
  let now=0;const pub=createBroadcastProjection({clock:()=>now});
  const first=pub.open('owner',sample).path.split('#')[1];assert.match(first,/^[a-f0-9]{48}$/);
  assert.equal(pub.read(first).phase,'playing');now=1999;assert.equal(pub.read(first).phase,'playing');
  now=2000;assert.equal(pub.read(first).phase,'waiting');
  assert.equal(pub.publish('stranger',sample),false);assert.equal(pub.publish('owner',{...sample,sessionId:'different'}),false);
  assert.equal(pub.read(first).phase,'waiting');assert.equal(pub.publish('owner',sample),true);
  assert.equal(pub.read(first).phase,'playing');
  const second=pub.open('owner',sample).path.split('#')[1];assert.notEqual(first,second);assert.equal(pub.read(first),null);
  now=301999;assert.ok(pub.read(second));now=302000;assert.equal(pub.read(second),null);
  const third=pub.open('owner',sample).path.split('#')[1];pub.revoke('stranger');assert.ok(pub.read(third));
  pub.publish('owner',{...sample,sessionId:'fresh'},{replaceSession:true});assert.equal(pub.read(third),null);
});
test('real loopback overlay remains read-only across all five rounds, rejects foreign hosts and revokes',async()=>{
  let wall=100,game=100;const committed=[];const server=await startRehearsal({clock:()=>wall,authorityClock:()=>game,random:()=>.5,receiptStore:{record:r=>{committed.push(r);return r;}}});
  try{
    const {origin}=server;
    async function browser(){const home=await fetch(origin),cookie=home.headers.get('set-cookie').split(';')[0];return createSessionClient({fetcher:(path,options)=>fetch(origin+path,{...options,headers:{...options.headers,cookie,origin}})});}
    const host=await browser(),other=await browser();let s=await host.start('broadcast','composer');
    const overlay=await fetch(origin+'/overlay');assert.equal(overlay.status,200);assert.equal(overlay.headers.get('set-cookie'),null);assert.equal(overlay.headers.get('referrer-policy'),'no-referrer');
    await assert.rejects(other.openOverlay(s),e=>e.code==='SESSION_NOT_FOUND');
    const link=await host.openOverlay(s);assert.equal(link.publicReleaseEnabled,false);assert.match(link.path,/^\/overlay#[a-f0-9]{48}$/);
    const ticket=link.path.split('#')[1];
    const view=async(body={ticket},requestOrigin=origin,command='overlay-state')=>{
      const response=await fetch(origin+'/fixture/'+command,{method:'POST',headers:{'content-type':'application/json',origin:requestOrigin},body:JSON.stringify(body)});
      return {status:response.status,body:await response.json()};
    };
    assert.equal((await view({ticket,score:999})).status,400);
    assert.equal((await view({ticket},'https://example.test')).status,403);
    assert.equal((await view({ticket:'bad'})).status,404);
    assert.equal((await view({sessionId:s.sessionId},origin,'overlay-open')).status,401);
    let display=(await view()).body;assert.equal(display.mode,'composer');assert.equal(display.revealedTitle,null);assert.equal(display.choices.length,4);
    assert.doesNotMatch(JSON.stringify(display),/sessionId|roundToken|receipt|correctId|pulses/);
    wall+=2000;game+=15000;assert.equal((await view()).body.phase,'waiting');assert.equal(committed.length,0);
    s=await host.read(s);assert.equal(s.phase,'revealed');assert.equal((await view()).body.revealedTitle,s.result.correctTitle);
    s=await host.next(s);
    for(let i=1;i<5;i++){
      assert.equal((await view()).body.revealedTitle,null);
      const cue=await host.cue(s);const correct=FIXTURES.find(f=>f.pulses===cue.pulses);
      s=await host.answer(s,correct.id);display=(await view()).body;assert.equal(display.revealedTitle,correct.composer);
      assert.deepEqual(display.choices,[]);s=await host.next(s);
    }
    assert.equal(s.phase,'finished');display=(await view()).body;assert.equal(display.score,s.score);assert.equal(display.phase,'finished');assert.equal(committed.length,1);
    await other.closeOverlay();assert.equal((await view()).status,200);
    await host.closeOverlay();assert.equal((await view()).status,404);
    const newLink=await host.openOverlay(s);const fresh=await host.start('fresh');assert.notEqual(fresh.sessionId,s.sessionId);
    assert.equal((await view({ticket:newLink.path.split('#')[1]})).status,404);
  }finally{await server.close();}
});
