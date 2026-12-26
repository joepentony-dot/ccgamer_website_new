import test from 'node:test';
import assert from 'node:assert/strict';
import {createRehearsal,fixtureCommand} from './operator-fixture.mjs';
import {makeBroadcastCue,validateCue} from './broadcast-fixture.mjs';
import {startBroadcast} from './broadcast-server.mjs';
const id='R1M1',act=(s,type,outcome)=>fixtureCommand(s,{type,id,outcome});
test('results are withheld until explicit reveal and remain identity-bound',()=>{
 let s=createRehearsal(16);assert.throws(()=>makeBroadcastCue(s,id,{reveal:true}));
 s=act(s,'open');assert.equal(makeBroadcastCue(s,id).status,'voting');
 s=act(act(s,'deadline'),'settle','B');
 const hold=makeBroadcastCue(s,id),reveal=makeBroadcastCue(s,id,{reveal:true});
 assert.equal(hold.status,'awaiting');assert.deepEqual(hold.players.map(p=>[p.winner,p.votes]),[[false,null],[false,null]]);
 assert.equal(reveal.players[1].winner,true);assert.equal(reveal.players[1].votes,2);
 assert.doesNotMatch(JSON.stringify(hold),/channelId|videoId|grant|prediction/);
 assert.throws(()=>validateCue({...hold,secret:'bad'}));assert.throws(()=>validateCue({...hold,status:'decided'}));assert.throws(()=>validateCue({...reveal,players:reveal.players.map(p=>({...p,winner:true}))}));
});
test('tie reveal cannot advertise a winner, rematch restages voting',()=>{
 let s=act(act(act(createRehearsal(16),'open'),'deadline'),'settle','tie');
 assert.equal(makeBroadcastCue(s,id).status,'awaiting');
 const tied=makeBroadcastCue(s,id,{reveal:true});assert.equal(tied.status,'rematch');assert.ok(tied.players.every(p=>!p.winner&&p.votes===1));
 s=act(s,'open');assert.equal(makeBroadcastCue(s,id).remainingMs,24*3600000);
 assert.throws(()=>makeBroadcastCue(s,id,{reveal:true}));
});
test('actual HTTP relay: read-only scene, operator token, origin and revision guards',async()=>{
 const relay=await startBroadcast();
 const get=(path='/snapshot',headers={})=>fetch(relay.base+path,{headers});
 const send=(data,headers={})=>fetch(relay.base+'/cue',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+relay.token,...headers},body:JSON.stringify(data)});
 try{
  assert.deepEqual(await (await get()).json(),{revision:0,cue:null});
  const page=await get('/overlay');assert.equal(page.status,200);assert.match(await page.text(),/SYNTHETIC REHEARSAL/);assert.equal(page.headers.get('cache-control'),'no-store');
  assert.equal((await get('/broadcast-server.mjs')).status,404);
  for(const path of ['/','/broadcast-view.mjs','/broadcast-fixture.mjs','/operator-fixture.mjs','/engine.mjs','/presentation.mjs','/broadcast.css']){const response=await get(path);assert.equal(response.status,200);assert.doesNotMatch(await response.text(),new RegExp(relay.token));}
  assert.equal((await get('/snapshot',{Origin:'https://example.invalid'})).status,403);
  const s=act(act(act(createRehearsal(16),'open'),'deadline'),'settle','A'),cue=makeBroadcastCue(s,id);
  const data={expectedRevision:0,cue};
  assert.equal((await send(data,{Authorization:'Bearer wrong'})).status,401);
  assert.equal((await send(data,{Origin:'https://example.invalid'})).status,403);
  assert.equal((await send({...data,cue:{...cue,extra:'no'}})).status,400);
  const result=await send(data);assert.equal(result.status,200);assert.deepEqual(await result.json(),{revision:1,cue});
  assert.equal((await send(data)).status,409);
  assert.equal((await send({expectedRevision:1,cue:makeBroadcastCue(s,id,{reveal:true})})).status,200);
  assert.equal((await (await get()).json()).cue.players[0].winner,true);
  assert.equal((await send({expectedRevision:2,cue:null})).status,200);
  assert.deepEqual(await (await get()).json(),{revision:3,cue:null});
  assert.equal((await fetch(relay.base+'/snapshot',{method:'POST'})).status,405);
 }finally{await relay.close();}
});
test('simultaneous publish commands cannot overwrite same revision',async()=>{
 const relay=await startBroadcast();try{
  const cue=makeBroadcastCue(createRehearsal(16),id);
  const post=()=>fetch(relay.base+'/cue',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+relay.token},body:JSON.stringify({expectedRevision:0,cue})});
  const responses=await Promise.all([post(),post()]);assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
 }finally{await relay.close();}
});
