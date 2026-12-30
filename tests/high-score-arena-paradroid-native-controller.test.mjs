import test from 'node:test';
import assert from 'node:assert/strict';
import {createParadroidNativeController} from '../js/ccg-c64/arena/games/paradroid/native-ranked-controller.mjs';
const trust='community-unverified',receipt=(status,updated=false)=>({status,verification:trust,publicRankingUpdated:updated});
const ranked={mode:'ranked',memberId:'test-member',displayName:'Pilot',consent:true};
function setup(){
 let member=ranked,resolveStart,calls=[],results=[],statuses=[],listeners={};
 const win={location:{origin:'https://www.cheekycommodoregamer.co.uk'},addEventListener:(k,f)=>listeners[k]=f,removeEventListener:k=>delete listeners[k]};
 const makeTransport=()=>({enabled:true,start:()=>{calls.push('start');return new Promise(r=>resolveStart=r)},finish:async f=>{calls.push(['finish',f.score]);return receipt('recorded',true)},cancel:async()=>{calls.push('cancel');return true},status:async()=>receipt('recorded'),board:async()=>[{displayName:'Pilot',score:50}],close(){}});
 const options={enabled:true,mediaVerified:true,win,getParticipation:()=>member,makeTransport,onResult:r=>results.push(r),onStartStatus:s=>statuses.push(s)};
 const c=createParadroidNativeController(options),ram=new Uint8Array(65536),vic={d011:16,d016:200,d018:45};
 function observe(score,kind='briefing',mask=0,n=25){
  ram.fill(0);
  const field=(row,col,hex)=>ram.set(Uint8Array.from(hex.match(/../g),v=>parseInt(v,16)),0x4800+row*40+col);
  const header=kind==='briefing'?['3b5b1b120e0f121710','bbdb9b928e8f929790']:kind==='game-on'?['40600a42620e30181725','c0e08ac2e28eb09897a5']:['40600a42620e30181f0e1b','c0e08ac2e28eb0989f8e9b'];
  field(2,2,header[0]);field(3,2,header[1]);
  const terminal=kind==='terminal';
  return c.observe({observation:{kind:terminal?'terminal-screen':'displayed',score,stableFrames:n,terminalDisplayStable:terminal&&n===25},ram,screenBase:0x4800,vic,meta:{ran:true,mask}});
 }
 return {c,options,calls,results,statuses,listeners,observe,ready(score=0){for(let n=0;n<25;n++)observe(score);},ack(){resolveStart(receipt('started'))},setMember(p){member=p;c.participationChanged();}};
}
async function flush(){for(let i=0;i<20;i++)await Promise.resolve();}
test('Paradroid default off, exact-media gate and normal initials FIRE',()=>{
 const x=setup();assert.equal(createParadroidNativeController({...x.options,enabled:false}),null);assert.equal(createParadroidNativeController({...x.options,mediaVerified:false}),null);
 x.observe(50,'terminal');assert.equal(x.c.filterNativeFire(239),239);assert.equal(x.calls.length,0);x.c.dispose();
});
test('native FIRE is held until receipt, then one pulse and genuine final',async()=>{
 const x=setup();x.ready();assert.equal(x.c.canArm,true);assert.equal(x.c.filterNativeFire(239),255);assert.equal(x.c.filterNativeFire(239),255);assert.equal(x.calls.filter(v=>v==='start').length,1);
 x.ack();await flush();assert.equal(x.c.observerPhase,'armed');assert.equal(x.c.filterNativeFire(255),239);
 x.observe(0,'game-on',16);assert.equal(x.c.observerPhase,'running');
 for(let i=0;i<7;i++){assert.equal(x.c.filterNativeFire(255),239);x.observe(0,'game-on',16);}
 assert.equal(x.c.filterNativeFire(255),255);
 x.observe(50,'game-on');let p;for(let i=1;i<=25;i++)p=x.observe(50,'terminal',0,i);await p;
 assert.equal(x.calls.filter(v=>Array.isArray(v)&&v[0]==='finish').length,1);assert.equal(x.results.at(-1).boardScore,50);
 x.observe(50,'terminal');assert.equal(x.c.filterNativeFire(239),239);x.c.dispose();
});
test('account change cancels delayed receipt without emitting FIRE',async()=>{
 const x=setup();x.ready();assert.equal(x.c.filterNativeFire(239),255);x.setMember({mode:'guest'});x.ack();await flush();
 assert.equal(x.c.filterNativeFire(255),255);assert.equal(x.c.observerPhase,'waiting');assert(x.calls.includes('cancel'));assert.equal(x.calls.filter(Array.isArray).length,0);x.c.dispose();
});
test('guest can play via ordinary FIRE with no ranked receipt',async()=>{
 const x=setup();x.setMember({mode:'guest'});x.ready();assert.equal(x.c.filterNativeFire(239),255);await flush();
 assert.equal(x.c.filterNativeFire(255),239);x.observe(0,'game-on',16);assert.equal(x.calls.length,0);x.c.dispose();assert.equal(x.listeners['ccg:auth-changed'],undefined);
});

test('early tap or held FIRE is blocked and queued until the first qualified briefing',async()=>{
 for(const hold of [false,true]){
  const x=setup();x.observe(0,'briefing');assert.equal(x.c.canArm,false);
  assert.equal(x.c.filterNativeFire(239),255);
  for(let i=1;i<24;i++){x.observe(0,'briefing');assert.equal(x.c.filterNativeFire(hold?239:255),255);}
  assert.equal(x.calls.length,0);x.observe(0,'briefing');assert(x.c.canArm);
  assert.equal(x.c.filterNativeFire(hold?239:255),255);assert.equal(x.calls.filter(v=>v==='start').length,1);
  assert.equal(x.c.filterNativeFire(hold?239:255),255);x.ack();await flush();
  assert.equal(x.c.observerPhase,'armed');assert.equal(x.c.filterNativeFire(255),239);x.c.dispose();
 }
});
test('queued early FIRE is cleared on leaving briefing or changing participation',async()=>{
 const x=setup();x.observe(0,'briefing');x.c.filterNativeFire(239);x.c.filterNativeFire(255);
 x.observe(50,'terminal');assert.equal(x.c.filterNativeFire(255),255);x.ready();assert.equal(x.c.filterNativeFire(255),255);assert.equal(x.calls.length,0);
 x.c.invalidate();x.observe(0,'briefing');x.c.filterNativeFire(239);x.c.filterNativeFire(255);x.setMember({...ranked,memberId:'new-member'});x.ready();assert.equal(x.c.filterNativeFire(255),255);assert.equal(x.calls.length,0);x.c.dispose();
});
test('held initials FIRE remains normal until the first briefing frame',()=>{
 const x=setup();x.observe(50,'terminal');assert.equal(x.c.filterNativeFire(239),239);
 x.observe(50,'briefing');assert.equal(x.c.filterNativeFire(239),255);assert.equal(x.calls.length,0);
 for(let i=1;i<25;i++){x.observe(50,'briefing');x.c.filterNativeFire(239);}
 assert.equal(x.calls.filter(v=>v==='start').length,1);x.c.dispose();
});

for(const interruption of ['game-on','terminal','score change','unreadable']){
 test('Paradroid stale admission after briefing interruption: '+interruption,async t=>{
  const x=setup();t.after(()=>x.c.dispose());
  x.ready();
  assert.equal(x.c.filterNativeFire(239),255);
  assert.equal(x.c.filterNativeFire(255),255);
  assert.deepEqual(x.calls,['start']);
  if(interruption==='unreadable')x.c.observe({ram:new Uint8Array(65536),meta:{ran:true,mask:0}});
  else if(interruption==='score change')x.observe(50,'briefing');
  else x.observe(0,interruption);
  // The old acknowledgement arrives only after another 25 ready frames.
  x.ready();assert(x.c.canArm);x.ack();await flush();
  assert.deepEqual({calls:x.calls,started:x.statuses.includes('ranked-started'),joystick:x.c.filterNativeFire(255)},
   {calls:['start','cancel'],started:false,joystick:255},'no injected FIRE from an earlier briefing');
  assert.equal(x.c.filterNativeFire(239),255);
  x.ack();await flush();
  assert.equal(x.c.filterNativeFire(255),239,'fresh FIRE accepted');
  x.observe(0,'game-on',16);assert.equal(x.c.observerPhase,'running');
  assert.deepEqual(x.calls,['start','cancel','start']);
 });
}

import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createDropzoneTop5Host } from '../js/ccg-c64/arena/client/arena-top5-dropzone-host.mjs';
const app = readFileSync(new URL('../js/ccg-c64/app.js',import.meta.url),'utf8');
const applySource = app.slice(app.indexOf('function applyJoystickInput()'),app.indexOf('function swapJoystickPort()'));
function joystick(game,filterNativeFire=byte=>byte,port=2) {
 const env = {machine:{},running:true,paused:false,joystickPort:port,
  activeLibraryEntryId:'owner-crt-more-'+game,
  activeArenaPreview:game==='dropzone'?{filterNativeFire}:null,
  activeVisualArenaCabinet:game==='dropzone'?null:{filterNativeFire},
  keyboardJoystickByte:()=>env.keys};
 const apply = runInNewContext(applySource+';applyJoystickInput',env);
 return (pad,touch,keys)=>{
  env.gamepadJoyByte=255^pad;env.touchJoyByte=255^touch;env.keys=255^keys;apply();
  return (~env.machine['joyPort'+port])&31;
 };
}
for(const game of ['paradroid','dropzone']){
 test(game+' resolves opposing inputs at the emulated port and preserves FIRE and diagonals',()=>{
  const sample=joystick(game);
  for(let pad=0;pad<32;pad++)for(let touch=0;touch<32;touch++)for(let keys=0;keys<32;keys++){
   const raw=pad|touch|keys;
   const expected=(raw&16)|((raw&3)===3?0:raw&3)|((raw&12)===12?0:raw&12);
   assert.equal(sample(pad,touch,keys),expected);
  }
  assert.equal(joystick(game,byte=>byte|16)(16|4,8,1),1);
  assert.equal(joystick(game,null)(1,2,0),3);
  assert.equal(joystick(game,undefined,1)(4,8,0),12);
 });
}
test('other game cabinets keep their original joystick behaviour',()=>{
 for(const key of ['aztec-challenge','crossfire','unrelated'])assert.equal(joystick(key)(1,2,4),7);
});
test('Paradroid overlapping controls keep both 75 point games eligible through distinct receipts',async()=>{
 const x=setup(),input=joystick('paradroid',x.c.filterNativeFire);
 try{
  for(const previous of [0,75]){
   x.ready(previous);assert.equal(input(16,0,0),0);x.ack();await flush();
   x.observe(0,'game-on',input(0,0,0));
   for(let i=0;i<10;i++)x.observe(75,'game-on',input(1,2,8));
   for(let n=1;n<=25;n++)await x.observe(75,'terminal',input(0,0,0),n);
   assert.equal(x.c.phase,'recorded');
  }
  assert.deepEqual(x.calls,['start',['finish',75],'start',['finish',75]]);
 }finally{x.c.dispose();}
});
test('Dropzone opposing pad and touch directions cannot cancel consecutive finishes',async()=>{
 const input=joystick('dropzone'),calls=[];
 const h=createDropzoneTop5Host({enabled:true,win:{location:{origin:'https://www.cheekycommodoregamer.co.uk'}},
   makeTransport:()=>({enabled:true,close(){},async start(){calls.push('start');return receipt('started');},
   async cancel(){calls.push('cancel');return true;},async status(){return null;},async board(){return [];},
   async finish(f){calls.push(f.score);return receipt('recorded',true);}})});
 const frame=(phase,score,mask,n=0)=>h.observe({phase,score,justCompleted:n===25},{ran:true,mask},n);
 try{
  frame('inactive',null,0);
  for(const score of [280,440]){
   assert.ok(await h.reserve('Pilot'));
   frame('active',0,16);frame('active',score,input(4,8,1));
   for(let n=1;n<=25;n++)await frame(n===25?'completed':'terminal',score,0,n);
   assert.equal(h.phase,'recorded');
  }
  assert.deepEqual(calls,['start',280,'start',440]);
 }finally{h.dispose();}
});
