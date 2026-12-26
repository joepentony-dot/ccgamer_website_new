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
  for(const path of ['/','/broadcast-view.mjs','/broadcast-fixture.mjs','/operator-fixture.mjs','/engine.mjs','/presentation.mjs','/media-rights.mjs','/broadcast.css']){const response=await get(path);assert.equal(response.status,200);assert.doesNotMatch(await response.text(),new RegExp(relay.token));}
  assert.equal((await get('/snapshot',{Origin:'https://example.invalid'})).status,403);
  const s=act(act(act(createRehearsal(16),'open'),'deadline'),'settle','A'),cue=makeBroadcastCue(s,id);
  const data={expectedRevision:0,cue};
  assert.equal((await send(data,{Authorization:'Bearer wrong'})).status,401);
  assert.equal((await send(data,{Origin:'https://example.invalid'})).status,403);
  assert.equal((await send({...data,cue:{...cue,extra:'no'}})).status,400);
  const result=await send(data);assert.equal(result.status,200);assert.deepEqual(await result.json(),{revision:1,cue});
  assert.equal((await send(data)).status,409);
  const revealed=makeBroadcastCue(s,id,{reveal:true});
  assert.equal((await send({expectedRevision:1,cue:revealed})).status,400);
  const command=(path,data)=>fetch(relay.base+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+relay.token},body:JSON.stringify(data)});
  assert.equal((await command('/stage',{expectedRevision:1,result:revealed})).status,200);
  assert.equal((await command('/action',{expectedRevision:2,action:'reveal'})).status,200);
  assert.equal((await (await get()).json()).cue.players[0].winner,true);
  assert.equal((await send({expectedRevision:3,cue:null})).status,200);
  assert.deepEqual(await (await get()).json(),{revision:4,cue:null});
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

import {stageResultCue} from './broadcast-fixture.mjs';
import {sendBroadcastAction} from './broadcast-action.mjs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
const run=promisify(execFile);
test('staged hidden cue is derived from the exact settled result; invalid timing/attempt rejected',()=>{
 const s=act(act(act(createRehearsal(16),'open'),'deadline'),'settle','B');
 const result=makeBroadcastCue(s,id,{reveal:true}),pair=stageResultCue(result);
 assert.deepEqual(pair.revealed,result);assert.deepEqual(pair.held,makeBroadcastCue(s,id));
 assert.throws(()=>stageResultCue(pair.held),/Settled/);
 assert.throws(()=>stageResultCue({...result,attempt:0}),/attempt/);
 assert.throws(()=>validateCue({...result,attempt:2,windowHours:48}),/attempt/);
});
test('restricted HTTP automation can only disclose stage; no totals before reveal or stale overwrite',async()=>{
 const r=await startBroadcast(),post=(path,data,token=r.token)=>fetch(r.base+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(data)});
 try{
  const s=act(act(act(createRehearsal(16),'open'),'deadline'),'settle','A'),result=makeBroadcastCue(s,id,{reveal:true}),action=(expectedRevision,action)=>post('/action',{expectedRevision,action},r.automationToken);
  assert.equal((await action(0,'reveal')).status,409);
  assert.equal((await post('/stage',{expectedRevision:0,result},r.automationToken)).status,401);
  assert.equal((await post('/cue',{expectedRevision:0,cue:result},r.automationToken)).status,401);
  assert.equal((await post('/stage',{expectedRevision:0,result})).status,200);
  const held=await (await fetch(r.base+'/snapshot')).json();
  assert.deepEqual(held,{revision:1,cue:makeBroadcastCue(s,id)});
  assert.equal((await post('/action',{expectedRevision:1,action:'reveal',result},r.automationToken)).status,400);
  const responses=await Promise.all([action(1,'reveal'),action(1,'reveal')]);assert.deepEqual(responses.map(x=>x.status).sort(),[200,409]);
  assert.deepEqual(await (await fetch(r.base+'/snapshot')).json(),{revision:2,cue:result});
  assert.equal((await action(2,'hold')).status,200);
  assert.deepEqual((await (await fetch(r.base+'/snapshot')).json()).cue,held.cue);
  assert.equal((await action(3,'clear')).status,200);
  assert.deepEqual(await (await fetch(r.base+'/snapshot')).json(),{revision:4,cue:null});
  assert.equal((await action(4,'reveal')).status,409);
 }finally{await r.close();}
});
test('actual process adapter, tie and operator cue replacement invalidate staged automation',async()=>{
 const r=await startBroadcast();try{
  const s=act(act(act(createRehearsal(16),'open'),'deadline'),'settle','tie');
  const post=(path,data)=>fetch(r.base+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+r.token},body:JSON.stringify(data)});
  const result=makeBroadcastCue(s,id,{reveal:true});
  await post('/stage',{expectedRevision:0,result});
  const file=fileURLToPath(new URL('./broadcast-action.mjs',import.meta.url));
  const {stdout}=await run(process.execPath,[file,r.base,'reveal','1'],{env:{...process.env,CCG_SHOWDOWN_ACTION_TOKEN:r.automationToken}});
  const data=JSON.parse(stdout);assert.deepEqual(data,{revision:2,match:id,attempt:1,status:'rematch',synthetic:true});
  assert.doesNotMatch(stdout,new RegExp(r.automationToken));
  const rematch=act(s,'open');await post('/cue',{expectedRevision:2,cue:makeBroadcastCue(rematch,id)});
  await assert.rejects(sendBroadcastAction({base:r.base,action:'reveal',expectedRevision:3,token:r.automationToken}),/staged result/i);
  await assert.rejects(sendBroadcastAction({base:'https://example.invalid:1234',action:'reveal',expectedRevision:3,token:r.automationToken}),/loopback/);
 }finally{await r.close();}
});
