import test from 'node:test';
import assert from 'node:assert/strict';
import { mountCrossfirePreview } from '../js/ccg-c64/arena-preview.js';
import {SIERRA_CROSSFIRE_CRT} from '../js/ccg-c64/game-catalog.js';
const ORIGIN='https://www.cheekycommodoregamer.co.uk';
const entry={...SIERRA_CROSSFIRE_CRT,approved:true,preferOverOtherFormats:true};
const bytes=new Uint8Array(entry.bytes);
const digest=Buffer.from(entry.sha256,'hex');
const subtle={digest:async()=>digest.buffer.slice(digest.byteOffset,digest.byteOffset+digest.byteLength)};
const link='?game='+entry.id+'&autoplay=1&start=1&scores=1';
class Element {
 constructor(doc,tag){this.ownerDocument=doc;this.tag=tag;this.textContent='';this.children=[];this.events=new Map();this.attributes={};this.removed=false;this.classList={toggle(){}};}
 setAttribute(a,v){this.attributes[a]=String(v);}
 removeAttribute(a){delete this.attributes[a];}
 append(...items){for(const item of items){item.parentNode=this;this.children.push(item);}}
 insertBefore(item,before){const i=this.children.indexOf(before);if(i<0)throw Error('missing reference');item.parentNode=this;this.children.splice(i,0,item);}
 replaceChildren(...items){this.children=[...items];}
 insertAdjacentElement(where,node){if(where==='beforebegin')this.before=node;else if(where==='afterend')this.after=node;else throw Error('unexpected position');}
 addEventListener(e,cb){this.events.set(e,cb);}
 removeEventListener(e){this.events.delete(e);}
 closest(){return null;}
 remove(){this.removed=true;}
 find(fn){
  if(fn(this))return this;
  for(const item of this.children){const r=item.find(fn);if(r)return r;}
  return null;
 }
}
function fakeDocument(){
 // Native replay advances emulated frames, not real browser visibility/time.
 // Automatic refresh is independently tested with a controlled clock.
 const doc={visibilityState:'hidden',createElement:t=>new Element(doc,t),createElementNS:(_ns,t)=>new Element(doc,t)};
 doc.head=doc.createElement('head');
 return doc;
}
function ram(score=0,gameOver=false){
 const b=new Uint8Array(65536);
 for(const [row,glyph] of [[0,20],[1,21],[3,22],[4,23],[13,20],
  [14,21],[16,22],[17,23]])b[0x400+row*40+39]=glyph;
 b.set([126,255,231,231,231,255,126,0],0x2800);
 b.set([126,231,231,126,231,231,126,0],0x2840);
 for(const start of [6,19])String(score).padStart(6,'0').split('').forEach((v,i)=>{
  b[0x400+(start+i)*40+39]=Number(v);
 });
 if(gameOver)for(const [col,v] of [[10,19],[11,10],[12,252],[13,10],
  [14,253],[15,10],[16,23],[20,0],[21,10],[22,254],
  [23,10],[24,23],[25,10],[26,22]])b[0x400+13*40+col]=v;
 return b;
}
const turn=()=>new Promise(resolve=>setImmediate(resolve));

import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {C64Machine} from '../js/ccg-c64/core/machine.js';
import {KEY_MAP} from '../js/ccg-c64/core/cia.js';
import {DROPZONE_CRT,mountDropzoneArenaPreview} from '../js/ccg-c64/arena/games/dropzone/preview.mjs';
const SOURCE='https://lcslgxpgmttaexsorxik.supabase.co';
const ID='11111111-1111-4111-8111-111111111111',SID='22222222-2222-4222-8222-222222222222',AID='33333333-3333-4333-8333-333333333333';
const TRUST='community-unverified';
const jwt=v=>'e30.'+Buffer.from(JSON.stringify(v)).toString('base64url')+'.fixture';
const json=v=>new Response(JSON.stringify(v),{headers:{'content-type':'application/json'}});
function setup({enabled=true,drop=true,guest=false,origin=ORIGIN,initialRows=[],finishBusy=false,deferFinish=null,deferStart=null,personalBest=false,refuseStart=false,rateLimit=null}={}){
 const doc=fakeDocument(),stage=doc.createElement('div'),win=new EventTarget(),requests=[],bestReads=[];
 let current=guest?null:{user:{id:ID},access_token:jwt({sub:ID,session_id:SID,role:'authenticated',aud:'authenticated',iss:SOURCE+'/auth/v1',exp:Math.floor(Date.now()/1000)+600})};
 let recorded=null;const storage=new Map();
 Object.assign(win,{location:{origin},CCG_ARENA_TOP5_ENABLED:enabled,CCG_ARENA_TOP5_DROPZONE_ENABLED:drop,CCG_SUPABASE_URL:SOURCE,CCG_SUPABASE_ANON_KEY:'sb_publishable_fixture',ccgSupabase:{getClient:async()=>({auth:{getSession:async()=>({data:{session:current}})}})},localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)},ccgCommunityAuth:{getProfile:()=>({id:ID,display_name:'Fixture Player'})}});
 doc.defaultView=win;
 async function scoreFetchImpl(url,options){
  assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
  const body=JSON.parse(options.body),action=body.p_request?.action??'board';
  if(url===SOURCE+'/rest/v1/rpc/ccg_arena_top5_personal_best'){
   bestReads.push({body,memberBearer:Boolean(current)&&options.headers.Authorization==='Bearer '+current.access_token});
   return json(recorded?{score:recorded.score,achievedAt:recorded.achievedAt}:null);
  }
  assert.equal(url,SOURCE+'/rest/v1/rpc/'+(action==='board'?'ccg_arena_top5_board':'ccg_arena_top5_attempt'));
  requests.push({action,body,headers:options.headers});
  if(action==='board'){assert.equal(body.p_limit,10);assert.equal(options.headers.Authorization,undefined);return json(recorded?[recorded]:initialRows);}
  assert(current);assert.equal(options.headers.Authorization,'Bearer '+current.access_token);
  if(action==='start'){assert.equal(body.p_request.publishName,'Fixture Player');assert.equal(Object.keys(body.p_request).length,8);if(deferStart)await deferStart;if(rateLimit!==null)return json({status:'rate-limited',retryAfterSeconds:rateLimit,publicRankingUpdated:false});if(refuseStart)return json({status:'rejected',publicRankingUpdated:false});return json({status:'started',attemptId:AID,nonce:'a'.repeat(64),expiresAt:new Date(Date.now()+3600000).toISOString(),verification:TRUST,publicRankingUpdated:false});}
  if(action==='cancel')return json({status:'cancelled',publicRankingUpdated:false});
  assert.equal(action,'finish');assert.equal(body.p_request.attemptId,AID);assert.equal(body.p_request.nonce,'a'.repeat(64));assert.equal(Object.keys(body.p_request).length,5);assert.equal(body.p_request.diagnostic.stableGameOverFrames,25);
  if(finishBusy)return json({status:'busy'});
  if(deferFinish)await deferFinish;
  if(personalBest&&recorded&&body.p_request.score<=recorded.score)return json({status:'not-ranked',attemptId:AID,verification:TRUST,publicRankingUpdated:false});
  recorded={displayName:'Fixture Player',score:body.p_request.score,achievedAt:new Date().toISOString()};
  return json({status:'recorded',attemptId:AID,verification:TRUST,publicRankingUpdated:true});
 }
 return {doc,stage,win,requests,bestReads,scoreFetchImpl,logout(){current=null;win.dispatchEvent(new CustomEvent('ccg:auth-changed',{detail:{event:'SIGNED_OUT'}}));}};
}
const options=x=>({entry,bytes,stage:x.stage,doc:x.doc,subtle,websiteOrigin:x.win.location.origin,scoreFetchImpl:x.scoreFetchImpl});
const button=(x,label)=>x.stage.after.find(el=>el.tag==='button'&&el.textContent===label);
const click=(x,label)=>{const el=button(x,label);assert(el&&!el.disabled,label+' must be enabled');el.events.get('click')();};
async function until(fn,label){for(let i=0;i<100;i++){if(fn())return;await turn();}assert(fn(),label);}
const actions=x=>x.requests.map(r=>r.action);
const entryControl=(x,label)=>x.stage.before?.find(el=>el.textContent===label);
const entryClick=(x,label)=>{const el=entryControl(x,label);assert(el&&!el.disabled&&!el.hidden,label+' must be visible and enabled');el.events.get('click')();};
const status=(x,v)=>x.stage.after.find(el=>el.textContent===v);
async function enableRanked(x){
 await until(()=>entryControl(x,'ENABLE AUTOMATIC LEADERBOARDS')?.hidden===false||entryControl(x,'AUTOMATIC LEADERBOARDS: ON')?.hidden===false,'member participation ready');
 if(entryControl(x,'ENABLE AUTOMATIC LEADERBOARDS'))entryClick(x,'ENABLE AUTOMATIC LEADERBOARDS');
 assert(entryControl(x,'AUTOMATIC LEADERBOARDS: ON'));
 assert(!entryControl(x,'PLAY & COMPETE'));
}
async function startRanked(x,c){
 await enableRanked(x);
 if(c.requestNativeF1)assert(c.requestNativeF1(),'native F1 consumed at genuine boundary');
 else{assert.equal(c.filterNativeFire(0xef),0xff,'native FIRE held until receipt');c.filterNativeFire(0xff);}
}
const meta={ran:true,mask:0};
test('default-off and wrong-origin overlays never access Supabase, even via old scores URL',async()=>{
 for(const cfg of [{enabled:false},{origin:'https://wrong.example'}]){
  const x=setup(cfg),c=await mountCrossfirePreview({...options(x),scoreQuery:link});
  assert(c);for(let i=0;i<25;i++)c.observe(ram(0,true),meta);
  await turn();assert.deepEqual(actions(x),[]);assert.equal(button(x,'START RANKED GAME'),null);assert(!x.stage.before);assert(button(x,'TOP 10'));c.dispose();
 }
 const x=setup({drop:false}),c=await mountDropzoneArenaPreview({entry:{...DROPZONE_CRT,approved:true},bytes:new Uint8Array(DROPZONE_CRT.bytes),stage:x.stage,doc:x.doc,subtle:{digest:async()=>Uint8Array.from(Buffer.from(DROPZONE_CRT.sha256,'hex')).buffer},websiteOrigin:ORIGIN,scoreFetchImpl:x.scoreFetchImpl});
 assert(c);await turn();assert.deepEqual(actions(x),[]);assert.equal(button(x,'ARM NEXT GAME'),null);assert(!x.stage.before);c.dispose();
});
test('Dropzone closed boards agree without hiding genuine service unavailability',async t=>{
 let unexpected=0;t.mock.method(globalThis,'fetch',async()=>{unexpected++;throw Error('unexpected default transport in isolated fixture');});
 for(const [drop,expected] of [[false,'SCORING CLOSED'],[true,'LEADERBOARD UNAVAILABLE']]){
  const x=setup({drop,guest:true});let reads=0;
  const c=await mountDropzoneArenaPreview({entry:{...DROPZONE_CRT,approved:true},bytes:new Uint8Array(DROPZONE_CRT.bytes),stage:x.stage,doc:x.doc,subtle:{digest:async()=>Uint8Array.from(Buffer.from(DROPZONE_CRT.sha256,'hex')).buffer},websiteOrigin:ORIGIN,scoreFetchImpl:async()=>{reads++;throw Error('fixture unavailable');}});
  assert(c);
  try{
   if(drop){await until(()=>reads===1,'enabled public read attempted');await turn();}
   else await turn();
   const cabinet=x.stage.find(el=>el.className==='ccg-arena-cabinet-board'),board=x.stage.after.find(el=>el.className==='ccg-arena-preview__board');
   for(const surface of [cabinet,board]){
    assert.equal(surface.find(el=>el.className==='ccg-arena-compact-status').textContent,expected);
    assert.equal(surface.find(el=>el.tag==='ol').children.length,10);
   }
   assert.equal(reads,drop?1:0);assert.equal(unexpected,0);
  }finally{c.dispose();}
 }
});
test('Crossfire closed boards agree without hiding genuine service unavailability',async t=>{
 let unexpected=0;t.mock.method(globalThis,'fetch',async()=>{unexpected++;throw Error('unexpected default transport in isolated fixture');});
 for(const [enabled,expected] of [[false,'SCORING CLOSED'],[true,'LEADERBOARD UNAVAILABLE']]){
  const x=setup({enabled,guest:true});let reads=0;
  const c=await mountCrossfirePreview({...options(x),scoreFetchImpl:async()=>{reads++;throw Error('fixture unavailable');}});
  assert(c);
  try{
   if(enabled){await until(()=>reads===1,'enabled public read attempted');await turn();}
   else await turn();
   const cabinet=x.stage.find(el=>el.className==='ccg-arena-cabinet-board'),board=x.stage.after.find(el=>el.className==='ccg-arena-preview__board');
   for(const surface of [cabinet,board]){
    assert.equal(surface.find(el=>el.className==='ccg-arena-compact-status').textContent,expected);
    assert.equal(surface.find(el=>el.tag==='ol').children.length,10);
   }
   assert.equal(reads,enabled?1:0);assert.equal(unexpected,0);
  }finally{c.dispose();}
 }
});
test('standard CCG guest gets read-only Top 10 and cannot start a receipt',async()=>{
 const x=setup({guest:true}),c=await mountCrossfirePreview(options(x));assert(c);
 await until(()=>actions(x).length===1,'guest public board');
 for(let i=0;i<25;i++)c.observe(ram(0,true),meta);
 await until(()=>entryControl(x,'SIGN IN')?.hidden===false,'guest sign-in');
 const signIn=entryControl(x,'SIGN IN');assert.equal(signIn.href,'/auth/login.html');
 const register=entryControl(x,'REGISTER / CHECK AVAILABILITY');assert.equal(register.hidden,false);assert.equal(register.href,'/auth/register.html');assert.equal(register.target,'_blank');assert.equal(register.rel,'noopener');
 assert(entryControl(x,'ENABLE AUTOMATIC LEADERBOARDS').hidden);assert.equal(button(x,'START RANKED GAME'),null);assert.equal(button(x,'TOP 10'),null);
 assert(!x.stage.after.find(el=>el.tag==='a'&&el.textContent==='SIGN IN TO CCG'));assert(!x.stage.after.find(el=>el.tag==='input'));
 entryControl(x,'ENABLE AUTOMATIC LEADERBOARDS').events.get('click')();await turn();await turn();assert.deepEqual(actions(x),['board']);c.dispose();
});
test('ordinary Sierra mount accepts explicit ranked start, never retroactively submits a local game',async()=>{
 const x=setup(),c=await mountCrossfirePreview({...options(x),startF1:()=>true,releaseF1:()=>{}});assert(c);
 await until(()=>actions(x).length===1,'initial board');
 for(let i=0;i<25;i++)c.observe(ram(0,true),meta);
 assert(c.armFromUserF1());c.observe(ram(0),meta);c.observe(ram(170),meta);
 for(let i=0;i<25;i++)c.observe(ram(170,true),meta);
 await turn();assert.deepEqual(actions(x),['board']);c.dispose();
});
function realMachine(file,expected,expectedBytes){
 const crt=new Uint8Array(readFileSync(new URL('../emulator/c64/media/cartridge-replacements/'+file,import.meta.url)));
 assert.equal(crt.length,expectedBytes);assert.equal(createHash('sha256').update(crt).digest('hex'),expected);
 const roms=Object.fromEntries(Object.entries({kernal:'kernal-901227-03.bin',basic:'basic-901226-01.bin',charRom:'chargen-901225-01.bin'}).map(([k,n])=>[k,new Uint8Array(readFileSync(new URL('../emulator/c64/firmware/'+n,import.meta.url)))]));
 const machine=new C64Machine();machine.loadROMs(roms);assert.equal(machine.loadCartridge(crt).hwType,19);
 return {machine,crt};
}
function frame(machine,controller){
 const mask=(~machine.joyPort2)&31;assert.equal(machine.runFrame(),true);controller.observe(machine.mem.ram,{ran:true,mask});
}
// Hold the last automatic result until a newer manual refresh has painted.
// Both requests see exactly the original cartridge score. Count paints so a
// stale re-render cannot pass by returning the same numeric value.
function holdFinalBoard(x,gameCount){
 const paint=captureArenaPaint(x),fetchFixture=x.scoreFetchImpl;
 const delayed=Promise.withResolvers();
 let boardReads=0,returned=false;
 x.scoreFetchImpl=async(url,options)=>{
  const response=await fetchFixture(url,options);
  if(url.endsWith('_board')&&++boardReads===gameCount+1){
   await delayed.promise;returned=true;
  }
  return response;
 };
 return async()=>{
  const score=x.requests.filter(r=>r.action==='finish').at(-1).body.p_request.score;
  await until(()=>boardReads===gameCount+1&&paint.best.at(-1)===score,'private best independent of slow public response');
  const before=paint.boards.length;
  click(x,'REFRESH TOP 10');
  await until(()=>paint.boards.length>before,'manual board visible before automatic result');
  assert.equal(paint.boards.at(-1).rows[0].score,score);
  const count=paint.boards.length;
  delayed.resolve();
  await until(()=>returned,'automatic result released');await turn();await turn();
  assert.equal(paint.boards.length,count,'older snapshot must not repaint');
  assert.equal(paint.best.at(-1),score);
  assert.equal(boardReads,gameCount+2);
  assert.equal(actions(x).filter(a=>a==='finish').length,gameCount);
  assert.equal(x.requests.at(-1).action,'board');
  assert.equal(x.requests.at(-1).headers.Authorization,undefined);
 };
}
test('actual Sierra CRT and integrated mounted Top 10 UI complete one genuine ranked run with mocked RPC',async()=>{
 const x=setup(),{machine,crt}=realMachine('crossfiresierraonline-0c60e852f438.crt',entry.sha256,entry.bytes);
 const checkFinalBoard=holdFinalBoard(x,1);
 const key=KEY_MAP.F1;let presses=0,releases=0;
 const c=await mountCrossfirePreview({...options(x),bytes:crt,subtle:globalThis.crypto.subtle,startF1:()=>{machine.cia1.setKey(...key,true);presses++;return true;},releaseF1:()=>{machine.cia1.setKey(...key,false);releases++;}});
 assert(c);await until(()=>actions(x).length===1,'initial board');
 await enableRanked(x);
 let requested=false;
 for(let i=0;i<3600&&!requested;i++){frame(machine,c);requested=c.requestNativeF1();}
 assert(requested,'native F1 available at original GAME OVER screen');
 await until(()=>status(x,'COMMUNITY GAME · SCORE NOT INDEPENDENTLY VERIFIED'),'receipt accepted before F1');
 for(let i=0;i<3600&&!status(x,'RECORDING SCORE');i++){
  frame(machine,c);
  if(releases===1&&x.stage.after.attributes['data-local-run-phase']==='running')machine.joyPort2=0xee;
 }
 machine.joyPort2=0xff;
 await until(()=>actions(x).includes('finish'),'actual Sierra terminal submits');
 await until(()=>actions(x).filter(a=>a==='board').length===2,'one fresh board');
 assert.deepEqual(actions(x),['board','start','finish','board']);assert.equal(presses,1);assert.equal(releases,1);
 assert(x.requests[2].body.p_request.score>0);assert.equal(x.requests[2].body.p_game_key,'c64-crossfire-sierra-online');
 assert(status(x,'SCORE ACCEPTED · SEE TOP 10'));
 try{await checkFinalBoard();}finally{c.dispose();}
});
test('actual Dropzone CRT and integrated mounted Top 10 UI complete two consecutive zero-to-terminal runs with FIRE blocked until the restart legend with mocked RPC',async()=>{
 const x=setup(),{machine,crt}=realMachine('dropzone.crt',DROPZONE_CRT.sha256,DROPZONE_CRT.bytes);
 const checkFinalBoard=holdFinalBoard(x,2);
 const c=await mountDropzoneArenaPreview({entry:{...DROPZONE_CRT,approved:true},bytes:crt,stage:x.stage,doc:x.doc,subtle:globalThis.crypto.subtle,websiteOrigin:ORIGIN,scoreFetchImpl:x.scoreFetchImpl,getMachine:()=>machine});assert(c);
 try{
  await until(()=>actions(x).length===1,'initial board');
  const expected=['board'];
  for(const score of [280,280]){
   if(expected.length===1)for(let i=0;i<1850;i++)frame(machine,c);
   else{
    assert.equal(c.filterNativeFire(0xef),0xff);
    c.filterNativeFire(0xff);await turn();
    assert.deepEqual(actions(x),expected);
    let sawTransition=false;
    for(let i=0;i<1850;i++){
     frame(machine,c);
     if(machine.cia2.vicBank+((machine.vic2.regs[24]>>4)*1024)===0xf000){
      if(machine.mem.ram[0xf372]===97)break;
      if(!sawTransition){
       sawTransition=true;
       assert.equal(c.filterNativeFire(0xef),0xff);
       c.filterNativeFire(0xff);await turn();
       assert.deepEqual(actions(x),expected);
      }
     }
    }
    assert(sawTransition);
   }
   await startRanked(x,c);
   await until(()=>status(x,'STARTING GAME'),'admission before fire');
   await turn();assert(!entryControl(x,'PLAY & COMPETE'));
   for(let i=0;i<4900;i++){
    machine.joyPort2=c.filterNativeFire(0xff);
    frame(machine,c);
    if(status(x,'RECORDING SCORE'))break;
   }
   machine.joyPort2=0xff;
   expected.push('start','finish','board');
   await until(()=>actions(x).length>=expected.length,'terminal submission and fresh board');
   assert.deepEqual(actions(x),expected);
   const finish=x.requests.at(-2).body;
   assert.equal(finish.p_game_key,'c64-dropzone');
   assert.equal(finish.p_request.score,score);
   assert(status(x,'SCORE ACCEPTED · SEE TOP 10'));
  }
  await checkFinalBoard();
 }finally{c.dispose();}
});

test('mobile Arena keeps a compact score strip and an independently scrolling expanded panel',async()=>{
 const css=await (await import('node:fs/promises')).readFile(
  new URL('../resources/css/ccg-high-score-arena-preview.css',import.meta.url),'utf8'
 );
 for(const expected of [
  '.ccg-c64-console.is-mobile-playing',
  '.ccg-c64-console.is-mobile-playing > .ccg-arena-preview {',
  'flex: 0 0 auto;',
  '.ccg-arena-preview__run {',
  '.ccg-arena-preview.is-mobile-open {',
  'overflow: auto;',
  'overscroll-behavior: contain;',
  '"game arena" minmax(0, 1fr)',
  '.ccg-c64-screen-stage[data-ccg-arena-frame="crossfire"]',
  'crossfire-original-frame.webp'
 ])assert(css.includes(expected),'Missing mobile Arena contract: '+expected);
 const doc=fakeDocument(),stage=doc.createElement('div');
 const controller=await mountCrossfirePreview({entry,bytes,stage,doc,subtle});
 assert(controller);
 assert.equal(stage.after.attributes['data-ccg-arena-mobile-status'],'compact');
 controller.dispose();
});


test('phone scoring status and sign-in are not hidden by guest-only presentation',async()=>{
 const css=await (await import('node:fs/promises')).readFile(new URL('../resources/css/ccg-high-score-arena-preview.css',import.meta.url),'utf8');
 assert(!css.includes('[data-ccg-sierra-member-signin]) {\n    display: none'));
 assert(css.includes('[data-ccg-arena-online="requested"].is-mobile-open'));
 assert(css.includes('.ccg-arena-preview__submission {\n    flex: 0 0 auto;'));
});



test('mounted community board retains valid rows including 64 supplementary characters',async()=>{
 const when=new Date().toISOString(),long='🎮'.repeat(64);
 const x=setup({guest:true,initialRows:[{displayName:'Valid Pilot',score:300,achievedAt:when},{displayName:'Invalid@Name',score:200,achievedAt:when},{displayName:long,score:100,achievedAt:when}]});
 const c=await mountCrossfirePreview(options(x));assert(c);
 await until(()=>status(x,'Valid Pilot, 300 points'),'first valid score rendered');
 assert(status(x,long+', 100 points'),'Unicode scalar length preserved through renderer');
 assert(!status(x,'Invalid@Name, 200 points'));assert(status(x,'ALL-TIME RECORDS'));
 c.dispose();
});
test('mounted Sierra all-busy finish cancels the bound receipt and allows another ranked start',async()=>{
 const x=setup({finishBusy:true});let presses=0;
 const c=await mountCrossfirePreview({...options(x),startF1:()=>{presses++;return true;},releaseF1:()=>{}});assert(c);
 await until(()=>actions(x).length===1,'initial board');
 for(let i=0;i<25;i++)c.observe(ram(0,true),meta);
 await enableRanked(x);await startRanked(x,c);
 await until(()=>status(x,'COMMUNITY GAME · SCORE NOT INDEPENDENTLY VERIFIED'),'ranked receipt accepted');
 for(let i=0;i<33;i++)c.observe(ram(0,true),meta);
 assert.equal(presses,1);c.observe(ram(0),meta);c.observe(ram(170),meta);
 for(let i=0;i<25;i++)c.observe(ram(170,true),meta);
 const end=Date.now()+6000;
 while(!status(x,'SCORE NOT SAVED · SERVER BUSY · START AGAIN')&&Date.now()<end)await new Promise(r=>setTimeout(r,25));
 assert(status(x,'SCORE NOT SAVED · SERVER BUSY · START AGAIN'));
 assert.deepEqual(actions(x),['board','start','finish','finish','finish','cancel']);
 assert.deepEqual(x.requests.at(-1).body.p_request,{action:'cancel',attemptId:AID,nonce:'a'.repeat(64)});
 c.observe(ram(170,true),meta);assert(!entryControl(x,'AUTOMATIC LEADERBOARDS: ON').disabled);
 await enableRanked(x);await startRanked(x,c);await until(()=>actions(x).filter(a=>a==='start').length===2,'new ranked start');
 c.dispose();
});

test('prominent guest invitation appears above game; local completion retains score without receipt',async()=>{
 const x=setup({guest:true}),c=await mountCrossfirePreview({...options(x),startF1:()=>true,releaseF1:()=>{}});assert(c);
 await until(()=>entryControl(x,'SIGN IN')?.hidden===false,'guest entry');
 assert.equal(x.stage.before.attributes['data-ccg-arena-entry'],'Crossfire');
 assert.equal(entryControl(x,'SIGN IN').href,'/auth/login.html');
 assert(entryControl(x,'ENABLE AUTOMATIC LEADERBOARDS').hidden);
 for(let i=0;i<25;i++)c.observe(ram(0,true),meta);
 assert(c.requestNativeF1());await turn();
 for(let i=0;i<33;i++)c.observe(ram(0,true),meta);
 c.observe(ram(0),meta);c.observe(ram(170),meta);
 for(let i=0;i<25;i++)c.observe(ram(170,true),meta);
 await turn();assert(entryControl(x,'GAME OVER · 170 POINTS'));
 assert(entryControl(x,'To join the leaderboard, register for a CCG website account and sign in. Guest scores stay local. Check registration availability below.'));
 assert.equal(entryControl(x,'REGISTER / CHECK AVAILABILITY').hidden,false);
 assert.deepEqual(actions(x),['board']);c.dispose();assert(x.stage.before.removed);
});
test('member entry uses exact authenticated display name and sign-out does not start an attempt',async()=>{
 const x=setup(),c=await mountCrossfirePreview(options(x));assert(c);
 await enableRanked(x);
 assert(entryControl(x,'Signed in as Fixture Player · Press F1 to play. Scores submit automatically.'));
 assert.equal(entryControl(x,'REGISTER / CHECK AVAILABILITY').hidden,true);assert.equal(entryControl(x,'SIGN IN').hidden,true);
 assert(!x.stage.before.find(el=>el.tag==='input'));assert(!x.stage.after.find(el=>el.tag==='input'));
 x.logout();await until(()=>entryControl(x,'SIGN IN')?.hidden===false,'signed out guest');
 assert.equal(entryControl(x,'REGISTER / CHECK AVAILABILITY').hidden,false);
 assert(entryControl(x,'ENABLE AUTOMATIC LEADERBOARDS').hidden);
 assert.deepEqual(actions(x),['board']);c.dispose();
});

function dropFixture(x){
 const ram=new Uint8Array(65536),frameBuffer=new Uint8Array(384*272*4);
 const machine={mem:{ram},cia2:{vicBank:0x8000},vic2:{regs:new Uint8Array(64),frameBuffer}};
 machine.vic2.regs[0x18]=0xe0;
 const bands=[[135,262,77,84,"f070b0f00f0b0f0e9050f080090b080a8050f080090b080ab0f0f0f00b0b0f0fb0d0b0c00b0b0c0fb0d0b0c00b060c0ff0d0b0f00f060f0f"],[151,246,93,100,"bfbe0e7ba0ffb9ba0a5fa068b9ba0a5fa06ffbbf0ffbf0616bbf0fdbb06d6bbf0fdbb06d6fff0fdbb0ff"]];
 function tick(c,score=null,over=false,n=1){
  machine.cia2.vicBank=0x8000;machine.vic2.regs[24]=0xe0;
  ram.fill(0);frameBuffer.fill(0);
  if(score!==null){ram.set([...String(score).padStart(7,'0')].map(Number),0xbb20);ram.set([21,22,23,24,25,26,27,28,29],0xbb27);}
  if(over==='ram'||over==='ram-invalid-hud'){
   ram.set(Buffer.from('||||g|a|m|e||o|v|e|r||||','ascii'),0x44d0);
   ram.set(Buffer.from('||||||your|rank|is||||||','ascii'),0x4520);
   if(over==='ram-invalid-hud')ram[0xbb27]=0;
  }
  if(over===true)for(const [x0,x1,y0,y1,hex] of bands){const mask=Buffer.from(hex,'hex');let i=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x+=2,i++){if(mask[i>>3]&(128>>(i&7))){const p=(y*384+x)*4;frameBuffer.fill(255,p,p+3);}}}
  for(let i=0;i<n;i++)c.observe(ram,meta);
 }
 const mount=()=>mountDropzoneArenaPreview({entry:{...DROPZONE_CRT,approved:true},bytes:new Uint8Array(DROPZONE_CRT.bytes),stage:x.stage,doc:x.doc,subtle:{digest:async()=>Uint8Array.from(Buffer.from(DROPZONE_CRT.sha256,'hex')).buffer},websiteOrigin:ORIGIN,scoreFetchImpl:x.scoreFetchImpl,getMachine:()=>machine});
 function title(c){
  ram.fill(0);frameBuffer.fill(0);
  machine.cia2.vicBank=0xc000;machine.vic2.regs[24]=0xc0;
  ram.set(Buffer.from('man'),0xf234);
  ram.set(Buffer.from('planter'),0xf2d2);
  ram.set(Buffer.from('android'),0xf372);
  c.observe(ram,meta);
  machine.cia2.vicBank=0x8000;machine.vic2.regs[24]=0xe0;
 }
 return {mount,tick,title};
}
test('mounted Dropzone delayed ranked result identifies previous run, never labels a later casual score saved',async()=>{
 let release;const x=setup({deferFinish:new Promise(r=>release=r)}),f=dropFixture(x),c=await f.mount();
 assert(c);await until(()=>actions(x).length===1,'board');f.title(c);
 await enableRanked(x);
 await startRanked(x,c);await until(()=>status(x,'STARTING GAME'),'armed');
 f.tick(c,0);f.tick(c,280);f.tick(c,280,true,25);
 await until(()=>actions(x).includes('finish'),'finish pending');
 f.tick(c,0);f.tick(c,930);f.tick(c,930,true,25);
 assert(entryControl(x,'GAME OVER · 930 POINTS'));
 release();await until(()=>status(x,'PREVIOUS RANKED GAME · 280 POINTS · SCORE ACCEPTED · SEE TOP 10'),'previous receipt completed');
 assert(entryControl(x,'GAME OVER · 930 POINTS'));
 assert(!entryControl(x,'Your score is saved. See the Community Top 10 below.'));
 assert(entryControl(x,'PREVIOUS RANKED GAME · 280 POINTS · SCORE ACCEPTED · SEE TOP 10'));
 assert.equal(x.requests.filter(a=>a.action==='finish').length,1);assert.equal(x.requests.find(a=>a.action==='finish').body.p_request.score,280);
 c.dispose();
});
test('mounted Crossfire keeps prior pending result recoverable and distinguishes even equal casual score',async()=>{
 let release;const x=setup({deferFinish:new Promise(r=>release=r)}),c=await mountCrossfirePreview({...options(x),startF1:()=>true,releaseF1:()=>{}});assert(c);
 await until(()=>actions(x).length===1,'board');for(let i=0;i<25;i++)c.observe(ram(0,true),meta);
 await enableRanked(x);await startRanked(x,c);await until(()=>status(x,'COMMUNITY GAME · SCORE NOT INDEPENDENTLY VERIFIED'),'armed');
 for(let i=0;i<33;i++)c.observe(ram(0,true),meta);c.observe(ram(0),meta);c.observe(ram(170),meta);
 for(let i=0;i<25;i++)c.observe(ram(170,true),meta);
 await until(()=>actions(x).includes('finish'),'finish pending');
 c.cancelOneClick();assert(c.armFromUserF1());c.observe(ram(0),meta);c.observe(ram(170),meta);
 for(let i=0;i<25;i++)c.observe(ram(170,true),meta);
 release();await until(()=>status(x,'PREVIOUS RANKED GAME · 170 POINTS · SCORE ACCEPTED · SEE TOP 10'),'previous receipt completed');
 assert(entryControl(x,'GAME OVER · 170 POINTS'));assert(!entryControl(x,'Your score is saved. See the Community Top 10 below.'));
 assert(entryControl(x,'PREVIOUS RANKED GAME · 170 POINTS · SCORE ACCEPTED · SEE TOP 10'));
 assert.equal(x.requests.filter(a=>a.action==='finish').length,1);c.dispose();
});
test('mounted Dropzone readable HUD without terminal match offers local summary and preserves it on disposal',async()=>{
 const x=setup(),f=dropFixture(x),c=await f.mount();assert(c);
 await until(()=>actions(x).length===1,'board');f.title(c);await enableRanked(x);await startRanked(x,c);await until(()=>status(x,'STARTING GAME'),'armed');
 f.tick(c,0);f.tick(c,930,false,80);click(x,'CHECK RUN DIAGNOSTIC');
 let d=JSON.parse(x.stage.attributes['data-ccg-dropzone-last-diagnostic']);assert.equal(d.reason,'no-terminal-match-observed');assert.equal(d.lastScore,930);assert.equal(d.maxTerminalFrames,0);
 assert(status(x,'NO TERMINAL MATCH OBSERVED · 930 POINTS · MAX TERMINAL MATCH 0/25 FRAMES · HUD ACTIVE'));
 c.dispose();await until(()=>actions(x).includes('cancel'),'cancelled on teardown');
 d=JSON.parse(x.stage.attributes['data-ccg-dropzone-last-diagnostic']);assert.equal(d.reason,'no-terminal-match-observed-on-exit');assert.equal(d.lastScore,930);
 assert(!actions(x).includes('finish'));
});
test('mounted Dropzone delayed admission cancellation reason is not overwritten by stale start promise',async()=>{
 let release;const x=setup({deferStart:new Promise(r=>release=r)}),f=dropFixture(x),c=await f.mount();assert(c);
 await until(()=>actions(x).length===1,'board');f.title(c);await enableRanked(x);await startRanked(x,c);await until(()=>actions(x).includes('start'),'pending admission');
 f.tick(c,0);assert(status(x,'RANKED RUN ENDED · SCORE NOT SAVED · GAME STARTED BEFORE RECEIPT'));
 release();await until(()=>actions(x).includes('cancel'),'late acknowledgement cancelled');await turn();
 assert(status(x,'RANKED RUN ENDED · SCORE NOT SAVED · GAME STARTED BEFORE RECEIPT'));assert(!actions(x).includes('finish'));c.dispose();
});

test('feature-on Dropzone has one participation and sign-in surface, with lower scores and conditional recovery retained',async()=>{
 const x=setup(),f=dropFixture(x),c=await f.mount();assert(c);
 await until(()=>actions(x).length===1,'board');f.title(c);
 await enableRanked(x);
 const lower=x.stage.after,modes=lower.find(el=>el.className==='ccg-arena-preview__modes');
 assert(modes.hidden);assert(!button(x,'TOP 10'));assert(!button(x,'ARM NEXT GAME'));assert(!lower.find(el=>el.tag==='input'||el.textContent==='SIGN IN TO CCG'));
 assert(lower.find(el=>el.className==='ccg-arena-preview__board'));
 await startRanked(x,c);await until(()=>status(x,'STARTING GAME'),'armed');
 assert(!modes.hidden);assert(!button(x,'CANCEL RANKED START').hidden);assert(button(x,'CHECK SCORE STATUS').hidden);
 f.tick(c,0);f.tick(c,930);assert(modes.hidden);assert(!button(x,'CHECK RUN DIAGNOSTIC').hidden);
 c.dispose();
});

// The duplicate is local-only and follows the existing score formatter exactly.
test('cabinet scores mirror initial, live, final and reset values; default-off stays offline',async()=>{
 for(const game of ['crossfire','dropzone']){
  const x=setup({enabled:false}),f=game==='dropzone'?dropFixture(x):null;
  const c=f?await f.mount():await mountCrossfirePreview(options(x));
  assert(c);
  const cabinet=x.stage.find(el=>el.className==='ccg-arena-cabinet-score');
  assert(cabinet&&cabinet.hidden);
  assert.equal(cabinet.attributes['aria-hidden'],'true');
  const number=cabinet.find(el=>el.tag==='strong');
  const local=x.stage.after.find(el=>el.className==='ccg-arena-preview__run').find(el=>el.tag==='strong');
  const parity=value=>{assert.equal(number.textContent,value);assert.equal(local.textContent,value);};
  parity('—');
  x.doc.head.find(el=>el.tag==='link').events.get('load')();
  assert.equal(cabinet.hidden,false);
  if(f){
   f.tick(c,0);parity('0');
   f.tick(c,12340);parity('12,340');
   f.tick(c,12340,true,25);parity('12,340');
  }else{
   for(let i=0;i<25;i++)c.observe(ram(0,true),meta);
   assert(c.armFromUserF1());c.observe(ram(0),meta);parity('000000');
   c.observe(ram(12340),meta);parity('012340');
   for(let i=0;i<25;i++)c.observe(ram(12340,true),meta);
   parity('012340');
  }
  c.invalidate();parity('—');
  c.dispose();assert(cabinet.removed);
  await turn();assert.deepEqual(actions(x),[]);
 }
});

import {mountParadroidRankedCabinet} from '../js/ccg-c64/arena/games/paradroid/ranked-cabinet.mjs';
import {createArenaSupabaseTransport} from '../js/ccg-c64/arena/client/arena-supabase-transport.mjs';
for(const game of ['Dropzone','Paradroid']){
 for(const change of ['back during read','back before click','forward before focus','back before poll']){
  test(game+' Top 10 cooldown / '+change,async t=>{
   t.mock.timers.enable({apis:['setTimeout']});
   let wall=Date.now(),elapsed=0;
   t.mock.method(Date,'now',()=>wall);
   t.mock.method(performance,'now',()=>elapsed);
   const advance=async ms=>{elapsed+=ms;wall+=ms;t.mock.timers.tick(ms);await turn();};
   const x=setup({guest:true});
   x.doc.visibilityState='visible';
   const cabinet=game==='Dropzone'?await dropFixture(x).mount():mountParadroidRankedCabinet({
    doc:x.doc,stage:x.stage,board:x.doc.createElement('div'),mediaVerified:true,
    makeTransport:options=>createArenaSupabaseTransport({...options,fetchImpl:x.scoreFetchImpl})
   });
   assert(cabinet);t.after(()=>cabinet.dispose());
   await until(()=>actions(x).length===1,'initial board');await turn();
   click(x,'REFRESH TOP 10');
   if(change==='back during read')wall-=3600000;
   await turn();assert.deepEqual(actions(x),['board','board']);
   if(change==='forward before focus'){
    wall+=3600000;
    await advance(9999);x.win.dispatchEvent(new Event('focus'));await turn();
    assert.equal(actions(x).length,2,'focus cannot shorten the ten-second cooldown');
    await advance(1);
   }else{
    if(change!=='back during read')wall-=3600000;
    await advance(10000);
   }
   assert.equal(button(x,'REFRESH TOP 10').disabled,false,'ready after ten seconds');
   if(change==='back before poll')await advance(20000);
   else click(x,'REFRESH TOP 10');
   await turn();
   assert.deepEqual(actions(x),['board','board','board']);
   assert.equal(x.bestReads.length,0);
  });
 }
}

test('both community boards offer a guest-only read refresh with bounded duplicate clicks',async()=>{
 for(const game of ['crossfire','dropzone']){
  const x=setup({guest:true}),f=game==='dropzone'?dropFixture(x):null;
  const c=f?await f.mount():await mountCrossfirePreview(options(x));assert(c);
  await until(()=>actions(x).length===1,'initial board');await turn();
  const refresh=button(x,'REFRESH TOP 10');assert(refresh&&!refresh.disabled);
  refresh.events.get('click')();refresh.events.get('click')();
  await until(()=>actions(x).length===2,'one explicit board read');await turn();
  assert.deepEqual(actions(x),['board','board']);assert(refresh.disabled);
  refresh.events.get('click')();await turn();assert.equal(actions(x).length,2);
  c.dispose();assert(!refresh.events.has('click'));
 }
});

test('both cabinet leaderboards mirror the same public board rows and refresh without extra requests',async()=>{
 for(const game of ['crossfire','dropzone']){
  const rows=[{displayName:'First Pilot',score:930,achievedAt:'2026-12-11T01:00:00Z'}];
  const x=setup({guest:true,initialRows:rows}),f=game==='dropzone'?dropFixture(x):null;
  const c=f?await f.mount():await mountCrossfirePreview(options(x));assert(c);
  const panel=x.stage.find(el=>el.className==='ccg-arena-cabinet-board');assert(panel&&panel.hidden);
  assert.equal(panel.attributes['aria-hidden'],'true');
  x.doc.head.find(el=>el.tag==='link').events.get('load')();assert(!panel.hidden);
  await until(()=>panel.find(el=>el.textContent==='#1 First Pilot'),'initial mirrored board');
  assert(panel.find(el=>el.tag==='strong'&&el.textContent==='930'));
  assert.equal(panel.find(el=>el.tag==='ol').children.length,10);
  rows.unshift({displayName:'New Pilot',score:1200,achievedAt:'2026-12-11T02:00:00Z'});
  click(x,'REFRESH TOP 10');
  await until(()=>panel.find(el=>el.textContent==='#1 New Pilot'),'refreshed mirrored board');
  assert(panel.find(el=>el.tag==='strong'&&el.textContent==='1,200'));
  assert(x.stage.after.find(el=>el.textContent==='#1 New Pilot'));
  assert.deepEqual(actions(x),['board','board']);c.dispose();assert(panel.removed);
 }
 const x=setup({enabled:false}),c=await mountCrossfirePreview(options(x));assert(c);
 assert(x.stage.find(el=>el.textContent==='SCORING CLOSED'));assert(!button(x,'REFRESH TOP 10'));
 await turn();assert.deepEqual(actions(x),[]);c.dispose();
});

test('Dropzone RAM terminal fallback completes genuine-shaped mounted run with no RGB match',async()=>{
 const x=setup(),f=dropFixture(x),c=await f.mount();assert(c);
 await until(()=>actions(x).length===1,'initial board');f.title(c);
 await enableRanked(x);
 await startRanked(x,c);await until(()=>status(x,'STARTING GAME'),'receipt accepted');
 f.tick(c,0);f.tick(c,1080);f.tick(c,1080,'ram',24);
 assert(!actions(x).includes('finish'));
 f.tick(c,1080,'ram',1);
 await until(()=>actions(x).includes('finish'),'RAM terminal submitted through mocked RPC');
 await until(()=>status(x,'SCORE ACCEPTED · SEE TOP 10'),'accepted score status');
 const panel=x.stage.find(el=>el.className==='ccg-arena-cabinet-board');
 assert(panel.find(el=>el.tag==='strong'&&el.textContent==='1,080'));
 assert.equal(actions(x).filter(a=>a==='finish').length,1);
 f.tick(c,1080,'ram',30);assert.equal(actions(x).filter(a=>a==='finish').length,1);
 c.dispose();
});

test('Dropzone unreadable HUD interrupts local terminal confirmation and cancels ranked receipt even if RAM marker remains',async()=>{
 const x=setup(),f=dropFixture(x),c=await f.mount();assert(c);
 await until(()=>actions(x).length===1,'initial board');f.title(c);
 await enableRanked(x);
 await startRanked(x,c);await until(()=>status(x,'STARTING GAME'),'receipt accepted');
 f.tick(c,0);f.tick(c,1080);f.tick(c,1080,'ram',24);
 assert(!actions(x).includes('finish'));
 f.tick(c,1080,'ram-invalid-hud');
 await until(()=>actions(x).includes('cancel'),'unreadable HUD cancels ranked receipt');
 f.tick(c,1080,'ram',24);await turn();assert(!actions(x).includes('finish'));
 f.tick(c,1080,'ram',1);await turn();assert(!actions(x).includes('finish'));
 assert.equal(actions(x).filter(a=>a==='cancel').length,1);
 c.dispose();
});

test('Crossfire consecutive ranked games keep personal best and retain latest local final until next run',async()=>{
 const x=setup({personalBest:true}),c=await mountCrossfirePreview({...options(x),startF1:()=>true,releaseF1:()=>{}});assert(c);
 await until(()=>actions(x).length===1,'initial board');
 for(let i=0;i<25;i++)c.observe(ram(0,true),meta);
 await enableRanked(x);assert(entryControl(x,'Signed in as Fixture Player · Press F1 to play. Scores submit automatically.'));
 async function play(score,previous,expected){
  await enableRanked(x);
  await startRanked(x,c);await until(()=>status(x,'COMMUNITY GAME · SCORE NOT INDEPENDENTLY VERIFIED'),'fresh receipt');
  for(let i=0;i<33;i++)c.observe(ram(previous,true),meta);
  c.observe(ram(0),meta);c.observe(ram(score),meta);
  for(let i=0;i<25;i++)c.observe(ram(score,true),meta);
  await until(()=>status(x,expected),'final receipt outcome');
 }
 await play(150,0,'SCORE ACCEPTED · SEE TOP 10');
 await until(()=>actions(x).filter(a=>a==='board').length===2,'first saved score board');
 await until(()=>entryControl(x,'PERSONAL BEST · 150 POINTS'),'best updated after first finish');
 // The actual emulator continues ticking after the asynchronous receipt.
 // Advance a genuine-shaped GAME OVER observation to update admission readiness.
 c.observe(ram(150,true),meta);
 await play(80,150,'SCORE ACCEPTED · COMMUNITY TOP 10 UNCHANGED');
 assert.deepEqual(x.requests.filter(r=>r.action==='finish').map(r=>r.body.p_request.score),[150,80]);
 assert.equal(actions(x).filter(a=>a==='start').length,2);
 await until(()=>actions(x).filter(a=>a==='board').length===3,'lower accepted score refreshes the existing best');
 assert(entryControl(x,'SCORE ACCEPTED · COMMUNITY TOP 10 UNCHANGED'));
 await until(()=>entryControl(x,'PERSONAL BEST · 150 POINTS · UNCHANGED BY THIS GAME'),'lower score keeps private best');
 assert.equal(x.bestReads.length,3);
 const number=x.stage.find(el=>el.className==='ccg-arena-cabinet-score').find(el=>el.tag==='strong');
 assert.equal(number.textContent,'000080');
 c.observe(ram(0,true),meta);assert.equal(number.textContent,'000080','attract score must not replace final');
 c.cancelOneClick();assert(c.armFromUserF1());c.observe(ram(0),meta);assert.equal(number.textContent,'000000');
 c.observe(ram(90),meta);for(let i=0;i<25;i++)c.observe(ram(90,true),meta);
 assert(status(x,'LOCAL GAME OVER · 90 POINTS · NOT SUBMITTED'));
 assert.equal(actions(x).filter(a=>a==='finish').length,2);
 c.dispose();
});


async function repeatMemberSignIn(x){
 const {data:{session}}=await (await x.win.ccgSupabase.getClient()).auth.getSession();
 x.win.dispatchEvent(new CustomEvent('ccg:auth-changed',{detail:{event:'SIGNED_IN',session,user:session.user}}));
 await new Promise(resolve=>setTimeout(resolve,0));
}
test('Dropzone guest release during GAME OVER allows a fresh native FIRE without a receipt',async()=>{
 const x=setup({guest:true}),f=dropFixture(x),c=await f.mount();
 try{
  await until(()=>actions(x).length===1,'guest board');
  f.title(c);await turn();
  assert.equal(c.filterNativeFire(0xef),0xff);
  await turn();
  assert.equal(c.filterNativeFire(0xff),0xef,'first native pulse');
  f.tick(c,0,false,10);f.tick(c,280);
  assert.equal(c.filterNativeFire(0xef),0xef);
  f.tick(c,280,true,25);
  assert.equal(c.filterNativeFire(0xff),0xff);
  f.title(c);
  assert.equal(c.filterNativeFire(0xef),0xff);
  await turn();
  assert.equal(c.filterNativeFire(0xff),0xef,'second native pulse');
  assert.deepEqual(actions(x),['board']);
 }finally{c.dispose();}
});

test('Dropzone consecutive FIRE attempts preserve receipts across sign-in repeats and refresh the best',async()=>{
 const x=setup({personalBest:true}),f=dropFixture(x),c=await f.mount();
 try{
  await until(()=>actions(x).length===1,'board');f.title(c);
  const scores=[930,280,1250];
  for(const [i,score] of scores.entries()){
   if(i){
    if(i===1)assert.equal(c.filterNativeFire(0xff),0xff,'release during GAME OVER');
    else assert.equal(c.filterNativeFire(0xeb),0xfb,'mask early FIRE only');
    f.title(c);
    if(i===2){
     assert.equal(c.filterNativeFire(0xeb),0xfb,'held FIRE is not a fresh press');
     c.filterNativeFire(0xff);
    }
    await turn();
    assert.equal(actions(x).filter(a=>a==='start').length,i);
   }
   await startRanked(x,c);await until(()=>status(x,'STARTING GAME'),'armed');
   f.tick(c,0);f.tick(c,score);await repeatMemberSignIn(x);
   const renewed={user:{id:ID},access_token:jwt({sub:ID,session_id:SID,role:'authenticated',aud:'authenticated',iss:SOURCE+'/auth/v1',exp:Math.floor(Date.now()/1000)+1200})};
   x.win.dispatchEvent(new CustomEvent('ccg:auth-changed',{detail:{event:'TOKEN_REFRESHED',session:renewed}}));
   if(i===0)assert.equal(c.filterNativeFire(0xef),0xef,'hold FIRE through completion');
   f.tick(c,score,true,25);
   await until(()=>actions(x).filter(a=>a==='board').length===i+2,'automatic board refresh');
   const best=Math.max(...scores.slice(0,i+1)).toLocaleString('en-GB');
   await until(()=>x.stage.find(el=>el.className==='ccg-arena-cabinet-board').find(el=>el.tag==='strong'&&el.textContent===best),'best displayed');
   const suffix=i===1?' · UNCHANGED BY THIS GAME':'';
   await until(()=>entryControl(x,'PERSONAL BEST · '+best+' POINTS'+suffix),'private best after FIRE attempt');
   assert.equal(x.bestReads.length,i+2);
  }
  assert.deepEqual(x.requests.filter(r=>r.action==='finish').map(r=>r.body.p_request.score),scores);
  assert.equal(actions(x).filter(a=>a==='start').length,3);assert(!actions(x).includes('cancel'));
 }finally{c.dispose();}
});

for(const change of ['sign-out','profile change','consent removal','session replacement','refresh replacement']){
 test('Dropzone stops score submission on '+change,async()=>{
  const x=setup(),f=dropFixture(x),c=await f.mount();
  try{
   await until(()=>actions(x).length===1,'board');f.title(c);
   await startRanked(x,c);await until(()=>status(x,'STARTING GAME'),'armed');
   f.tick(c,0);f.tick(c,930);
   if(change==='sign-out')x.logout();
   if(change==='profile change'){x.win.ccgCommunityAuth.getProfile=()=>({id:ID,display_name:'Changed'});await repeatMemberSignIn(x);}
   if(change==='consent removal'){x.win.localStorage.setItem('ccg.arena.participation.v1.'+ID,'no');await repeatMemberSignIn(x);}
   if(change.endsWith('replacement')){
    const session={user:{id:ID},access_token:jwt({sub:ID,session_id:AID,role:'authenticated',aud:'authenticated',iss:SOURCE+'/auth/v1',exp:Math.floor(Date.now()/1000)+600})};
    x.win.dispatchEvent(new CustomEvent('ccg:auth-changed',{detail:{event:change==='refresh replacement'?'TOKEN_REFRESHED':'SIGNED_IN',session}}));
   }
   f.tick(c,930,true,30);await new Promise(resolve=>setTimeout(resolve,10));
   assert.equal(actions(x).filter(a=>a==='start').length,1);assert(!actions(x).includes('finish'));
  }finally{c.dispose();}
 });
}
test('Crossfire guest F1 before a fresh boundary preserves native fallback',async()=>{
 const x=setup({guest:true}),c=await mountCrossfirePreview(options(x));assert(c);
 await until(()=>entryControl(x,'SIGN IN')?.hidden===false,'guest entry');
 assert.equal(c.requestNativeF1(),false,'initial local input must not be swallowed');
 assert.deepEqual(actions(x),['board']);c.dispose();
});

test('Crossfire rapid F1 cannot discard a ranked receipt; consecutive higher and lower scores retain best',async()=>{
 const x=setup({personalBest:true}),c=await mountCrossfirePreview({...options(x),startF1:()=>true,releaseF1:()=>{}});assert(c);
 await until(()=>actions(x).length===1,'initial board');
 for(let i=0;i<25;i++)c.observe(ram(0,true),meta);
 await enableRanked(x);
 let previous=0;
 for(const [score,best] of [[3500,3500],[3630,3630],[2900,3630],[4000,4000]]){
  assert(c.requestNativeF1());
  await until(()=>status(x,'COMMUNITY GAME · SCORE NOT INDEPENDENTLY VERIFIED'),'fresh receipt');
  for(let i=0;i<33;i++)c.observe(ram(previous,true),meta);
  c.observe(ram(0),meta);c.observe(ram(score),meta);
  for(let i=0;i<24;i++)c.observe(ram(score,true),meta);
  assert(c.requestNativeF1(),'early F1 must not fall through to local input');
  c.observe(ram(score,true),meta);
  await until(()=>actions(x).filter(a=>a==='finish').length===([3500,3630,2900,4000].indexOf(score)+1),'final submitted');
  await until(()=>actions(x).filter(a=>a==='board').length===([3500,3630,2900,4000].indexOf(score)+2),'board refreshed');
  await until(()=>x.stage.find(el=>el.className==='ccg-arena-cabinet-board').find(el=>el.tag==='strong'&&el.textContent===best.toLocaleString('en-GB')),'best displayed');
  c.observe(ram(score,true),meta);previous=score;
 }
 assert.deepEqual(x.requests.filter(r=>r.action==='finish').map(r=>r.body.p_request.score),[3500,3630,2900,4000]);
 assert.equal(actions(x).filter(a=>a==='start').length,4);assert(!actions(x).includes('cancel'));c.dispose();
});

test('Crossfire refused ranked admission retains actionable local-only status',async()=>{
 const x=setup({refuseStart:true}),c=await mountCrossfirePreview({...options(x),startF1:()=>true,releaseF1:()=>{}});
 assert(c);try{
 await until(()=>actions(x).length===1,'initial board');
 for(let i=0;i<25;i++)c.observe(ram(0,true),meta);
 await startRanked(x,c);
 await until(()=>actions(x).includes('start'),'ranked admission requested');
 await until(()=>status(x,'RANKED GAME UNAVAILABLE · TRY AGAIN'),'specific admission failure visible');
 await turn();await turn();
 assert(status(x,'RANKED GAME UNAVAILABLE · TRY AGAIN'));
 assert(!actions(x).includes('finish'));
 }finally{c.dispose();}
});

test('Dropzone early FIRE through native CRT boot queues one admission only at the verified title',async()=>{
 const x=setup(),{machine,crt}=realMachine('dropzone.crt',DROPZONE_CRT.sha256,DROPZONE_CRT.bytes);
 const c=await mountDropzoneArenaPreview({entry:{...DROPZONE_CRT,approved:true},bytes:crt,stage:x.stage,doc:x.doc,subtle:globalThis.crypto.subtle,websiteOrigin:ORIGIN,scoreFetchImpl:x.scoreFetchImpl,getMachine:()=>machine});
 assert(c);
 try{
  await until(()=>actions(x).length===1,'initial board');await enableRanked(x);
  for(let i=0;i<30;i++){machine.joyPort2=c.filterNativeFire(255);frame(machine,c);}
  machine.joyPort2=c.filterNativeFire(239);assert.equal(machine.joyPort2,255);frame(machine,c);
  for(let i=0;i<200;i++){machine.joyPort2=c.filterNativeFire(255);frame(machine,c);}
  await turn();assert.deepEqual(actions(x),['board'],'boot FIRE must not lock a server receipt');
  let entered=false;
  for(let i=0;i<1800;i++){
   machine.joyPort2=c.filterNativeFire(255);frame(machine,c);
   if(i%10===0)await turn();
   if(status(x,'GAME IN PROGRESS · COMMUNITY SCORE NOT INDEPENDENTLY VERIFIED')){entered=true;break;}
  }
  assert(entered,'queued press reaches actual zero-HUD gameplay');assert.deepEqual(actions(x),['board','start']);
 }finally{c.dispose();}
});
test('Dropzone missing native start cancels its acknowledged receipt instead of looping',async()=>{
 const x=setup(),f=dropFixture(x),c=await f.mount();
 try{
  await until(()=>actions(x).length===1,'board');await enableRanked(x);f.title(c);
  await startRanked(x,c);await until(()=>status(x,'STARTING GAME'),'armed');
  // Simulate hardware ignoring the native FIRE pulse despite a valid title.
  for(let n=0;n<150;n++){c.filterNativeFire(255);f.title(c);}
  await until(()=>actions(x).includes('cancel'),'nonce-bound cancellation');
  assert(status(x,'RANKED RUN ENDED · SCORE NOT SAVED · NATIVE START NOT OBSERVED'));
  await startRanked(x,c);await until(()=>actions(x).filter(a=>a==='start').length===2,'fresh admission');
 }finally{c.dispose();}
});

test('Crossfire and Dropzone retain explicit ranked cap notice after native start fallback',async()=>{
 for(const game of ['crossfire','dropzone']){
  const x=setup({rateLimit:301}),f=game==='dropzone'?dropFixture(x):null;
  const c=f?await f.mount():await mountCrossfirePreview({...options(x),startF1:()=>true,releaseF1:()=>{}});
  assert(c);try{await until(()=>actions(x).length===1,'initial board');if(f)f.title(c);else for(let i=0;i<25;i++)c.observe(ram(0,true),meta);
   await startRanked(x,c);await until(()=>status(x,'RANKED LIMIT REACHED · TRY AGAIN IN ABOUT 6 MIN'),'rate notice visible');
   await turn();await turn();assert(status(x,'RANKED LIMIT REACHED · TRY AGAIN IN ABOUT 6 MIN'));
   assert.equal(actions(x).filter(a=>a==='start').length,1);assert(!actions(x).includes('finish'));assert(!actions(x).includes('cancel'));
   // Opt out deliberately, then start a genuine local run at the same boundary.
   entryClick(x,'AUTOMATIC LEADERBOARDS: ON');
   if(f){f.title(c);c.filterNativeFire(0xef);c.filterNativeFire(0xff);}else assert(c.requestNativeF1());
   await until(()=>status(x,'LOCAL PLAY · SCORE NOT SUBMITTED'),'local restart replaces ranked rate notice');
   assert(!status(x,'RANKED LIMIT REACHED · TRY AGAIN IN ABOUT 6 MIN'));
   await turn();assert.equal(actions(x).filter(a=>a==='start').length,1);assert(!actions(x).includes('finish'));assert(!actions(x).includes('cancel'));
  }finally{c.dispose();}
 }
});

test('Crossfire guest repeated F1 starts one local run per boundary and keeps both finishes local',async t=>{
 const x=setup({guest:true});
 let presses=0,releases=0,previous=0;
 const c=await mountCrossfirePreview({...options(x),startF1:()=>{presses++;return true;},releaseF1:()=>{releases++;}});
 assert(c);
 t.after(()=>c.dispose());
 await until(()=>entryControl(x,'SIGN IN')?.hidden===false,'guest ready');
 for(let i=0;i<25;i++)c.observe(ram(0,true),meta);
 for(const [index,score] of [170,110].entries()){
  for(let i=0;i<4;i++)assert(c.requestNativeF1());
  await turn();
  for(let i=0;i<33;i++)c.observe(ram(previous,true),meta);
  assert.equal(presses,index+1);
  assert.equal(releases,index+1);
  c.observe(ram(0),meta);
  c.observe(ram(score),meta);
  for(let i=0;i<25;i++)c.observe(ram(score,true),meta);
  await turn();
  assert(entryControl(x,'GAME OVER · '+score+' POINTS'));
  assert(entryControl(x,'To join the leaderboard, register for a CCG website account and sign in. Guest scores stay local. Check registration availability below.'));
  assert.equal(entryControl(x,'SIGN IN').hidden,false);
  assert.equal(entryControl(x,'ENABLE AUTOMATIC LEADERBOARDS').hidden,true);
  assert.deepEqual(actions(x),['board']);
  assert.deepEqual(x.bestReads,[]);
  previous=score;
 }
});

for(const gameKey of ['c64-crossfire-sierra-online','c64-dropzone']){
 test(gameKey+' entry and focus use the injected member-only best reader, logout clears access',async t=>{
  const x=setup();
  const c=gameKey==='c64-dropzone'?await dropFixture(x).mount():await mountCrossfirePreview(options(x));
  assert(c);
  t.after(()=>c.dispose());
  const expected={body:{p_game_key:gameKey},memberBearer:true};
  await until(()=>x.bestReads.length===1,'initial member best read');
  await turn();
  x.win.dispatchEvent(new Event('focus'));
  await until(()=>x.bestReads.length===2,'focus refresh');
  await turn();
  x.logout();
  await until(()=>entryControl(x,'SIGN IN')?.hidden===false,'guest after logout');
  x.win.dispatchEvent(new Event('focus'));
  await turn();await turn();
  assert.deepEqual(x.bestReads,[expected,expected]);
  assert(actions(x).every(action=>action==='board'));
 });
}

// Capture immutable response snapshots, then deliver them after another game.
// The fixture deliberately ignores abort so ownership checks must stand alone.
for(const game of ['Crossfire','Dropzone']){
 for(const firstReply of ['board','best']){
  test(game+' out-of-order cabinet refresh, late '+firstReply+' first',async t=>{
   const x=setup({personalBest:true}),fetchFixture=x.scoreFetchImpl;
   const counts={board:0,best:0},held={};
   x.scoreFetchImpl=async(url,options)=>{
    const response=await fetchFixture(url,options);
    const kind=url.endsWith('_board')?'board':url.endsWith('_personal_best')?'best':null;
    // Hold the opening snapshot and the first accepted result.
    if(kind&&++counts[kind]<=2){
     await new Promise(resolve=>{held[kind+counts[kind]]=resolve;});
    }
    return response;
   };
   const drop=game==='Dropzone'?dropFixture(x):null;
   const c=drop?await drop.mount():await mountCrossfirePreview({...options(x),startF1:()=>true,releaseF1:()=>{}});
   assert(c);
   t.after(()=>{c.dispose();for(const release of Object.values(held))release();});
   const visibleBest=()=>x.stage.find(el=>el.className==='ccg-arena-cabinet-board')
    ?.find(el=>el.tag==='strong'&&el.textContent==='1,250');
   const label='PERSONAL BEST · 1,250 POINTS';
   await until(()=>held.board1&&held.best1,'opening reads held');
   if(drop)drop.title(c);
   else for(let i=0;i<25;i++)c.observe(ram(0,true),meta);
   let previous=0;
   async function play(score){
    if(drop&&previous){
     assert.equal(c.filterNativeFire(0xff),0xff);
     drop.title(c);await turn();
    }
    await startRanked(x,c);
    if(drop){
     await until(()=>status(x,'STARTING GAME'),'fresh FIRE receipt');
     drop.tick(c,0);drop.tick(c,score);drop.tick(c,score,true,25);
    }else{
     await until(()=>status(x,'COMMUNITY GAME · SCORE NOT INDEPENDENTLY VERIFIED'),'fresh F1 receipt');
     for(let i=0;i<33;i++)c.observe(ram(previous,true),meta);
     c.observe(ram(0),meta);c.observe(ram(score),meta);
     for(let i=0;i<25;i++)c.observe(ram(score,true),meta);
    }
    previous=score;
   }
   await play(930);
   await until(()=>held.board2&&held.best2,'first settlement reads held');
   await play(1250);
   await until(()=>visibleBest()&&entryControl(x,label),'second result visible without waiting for old reads');
   const other=firstReply==='board'?'best':'board';
   for(const key of [firstReply+'2',other+'2',firstReply+'1',other+'1']){
    held[key]();await turn();await turn();
    assert(visibleBest(),key+' must not roll back the board');
    assert(entryControl(x,label),key+' must not roll back the member best');
   }
   await play(280);
   await until(()=>entryControl(x,label+' · UNCHANGED BY THIS GAME'),'lower game retains best');
   assert(visibleBest());
   assert.deepEqual(counts,{board:4,best:4});
   assert.deepEqual(x.requests.filter(r=>r.action==='finish').map(r=>r.body.p_request.score),[930,1250,280]);
   assert.equal(actions(x).filter(a=>a==='start').length,3);
   assert(!actions(x).includes('cancel'));
   assert(x.bestReads.every(r=>r.memberBearer));
   x.logout();
   await until(()=>entryControl(x,'SIGN IN')?.hidden===false,'guest controls restored');
   assert(!x.stage.before.find(el=>el.textContent.startsWith('PERSONAL BEST')));
   assert(visibleBest(),'logout preserves the public board');
  });
 }
}

// A page may regain focus before a cross-tab storage notification arrives.
// Exercise the real automatic panel, participation reader, host and transport.
// The injected client only records fixture requests and never accesses the site.
for(const game of ['Crossfire','Dropzone']){
 for(const change of ['unchanged','revoked','unreadable','revoked before lookup','revoked during lookup','revoked after finish']){
  test(game+' consent on focus: '+change,async t=>{
   const finished=change==='revoked after finish';
   let settle;
   const deferFinish=finished?new Promise(resolve=>{settle=resolve;}):null;
   const x=setup({deferFinish}),drop=game==='Dropzone'?dropFixture(x):null;
   const c=drop?await drop.mount():await mountCrossfirePreview({...options(x),startF1:()=>true,releaseF1:()=>{}});
   assert(c);t.after(()=>c.dispose());
   await until(()=>actions(x).includes('board'),'initial board');
   if(drop)drop.title(c);
   else for(let i=0;i<25;i++)c.observe(ram(0,true),meta);
   await startRanked(x,c);
   await until(()=>status(x,drop?'STARTING GAME':'COMMUNITY GAME · SCORE NOT INDEPENDENTLY VERIFIED'),'admission');
   if(drop){drop.tick(c,0);drop.tick(c,930);}
   else{
    for(let i=0;i<33;i++)c.observe(ram(0,true),meta);
    c.observe(ram(0),meta);c.observe(ram(930),meta);
   }
   const key='ccg.arena.participation.v1.'+ID;
   assert.equal(x.win.localStorage.getItem(key),'yes');
   function gameOver(){
    if(drop)drop.tick(c,930,true,25);
    else for(let i=0;i<25;i++)c.observe(ram(930,true),meta);
   }
   if(finished){
    gameOver();
    await until(()=>actions(x).includes('finish'),'finish request in flight');
   }
   const pending=change.endsWith('lookup');
   let resume;
   if(pending)x.win.ccgCommunityAuth.getProfileReady=()=>new Promise(resolve=>{
    resume=()=>resolve({id:ID,display_name:'Fixture Player'});
   });
   if(change.startsWith('revoked')&&change!=='revoked during lookup')x.win.localStorage.setItem(key,'no');
   if(change==='unreadable')x.win.localStorage.getItem=()=>{throw Error('storage unavailable');};
   x.win.dispatchEvent(new Event('focus'));
   if(pending){
    await until(()=>resume,'profile read pending');
    if(change==='revoked before lookup')gameOver();
    else x.win.localStorage.setItem(key,'no');
    resume();
   }
   await turn();await turn();
   const retained=change==='unchanged';
   assert(entryControl(x,retained?'AUTOMATIC LEADERBOARDS: ON':'ENABLE AUTOMATIC LEADERBOARDS'));
   if(finished)settle();
   else if(change!=='revoked before lookup')gameOver();
   await turn();await turn();
   assert.deepEqual(actions(x).filter(a=>a!=='board'),['start',retained||finished?'finish':'cancel']);
   if(!retained&&!finished){
    // A later event for the same preference cannot cause a second cancellation.
    x.win.dispatchEvent(Object.assign(new Event('storage'),{key}));
    await turn();
    assert.deepEqual(actions(x).filter(a=>a!=='board'),['start','cancel']);
   }
  });
 }
}

test('native Crossfire opt-out keeps the first game local and allows only a fresh F1 attempt',async t=>{
 const x=setup(),{machine,crt}=realMachine('crossfiresierraonline-0c60e852f438.crt',entry.sha256,entry.bytes);
 let presses=0,releases=0;
 const c=await mountCrossfirePreview({...options(x),bytes:crt,subtle:globalThis.crypto.subtle,
  startF1:()=>{machine.cia1.setKey(...KEY_MAP.F1,true);presses++;return true;},
  releaseF1:()=>{machine.cia1.setKey(...KEY_MAP.F1,false);releases++;}});
 assert(c);t.after(()=>c.dispose());
 const phase=()=>x.stage.after.attributes['data-local-run-phase'];
 await until(()=>actions(x).length===1,'initial board');
 await enableRanked(x);
 for(let game=1;game<=2;game++){
  let requested=false;
  for(let i=0;i<3600&&!requested;i++){frame(machine,c);requested=c.requestNativeF1();}
  assert(requested,'native F1 at GAME OVER');
  await until(()=>status(x,'COMMUNITY GAME · SCORE NOT INDEPENDENTLY VERIFIED'),'receipt admitted');
  let played=false;
  for(let i=0;i<3600;i++){
   frame(machine,c);
   if(releases===game&&phase()==='running'&&!played){
    played=true;
    if(game===1){
     x.win.localStorage.setItem('ccg.arena.participation.v1.'+ID,'no');
     x.win.dispatchEvent(new Event('focus'));
     await until(()=>actions(x).includes('cancel'),'unfinished receipt cancelled');
    }
    machine.joyPort2=0xee;
   }
   if(played&&phase()==='completed')break;
  }
  machine.joyPort2=0xff;
  assert(played);assert.equal(phase(),'completed');
  assert.equal(presses,game);assert.equal(releases,game);
  if(game===1){
   await turn();
   assert.deepEqual(actions(x),['board','start','cancel']);
   assert(x.stage.after.find(n=>/^LOCAL GAME OVER · [1-9][0-9,]* POINTS · NOT SUBMITTED$/.test(n.textContent)));
   await enableRanked(x);
   await turn();
   assert.deepEqual(actions(x),['board','start','cancel'],'no adoption of the earlier game');
  }
 }
 await until(()=>status(x,'SCORE ACCEPTED · SEE TOP 10'),'fresh attempt recorded by fixture');
 await until(()=>actions(x).filter(a=>a==='board').length===2,'one post-game board refresh');
 assert.deepEqual(actions(x),['board','start','cancel','start','finish','board']);
 assert(x.requests.find(r=>r.action==='finish').body.p_request.score>0);
});

function captureArenaPaint(x){
 const best=[],boards=[];
 const create=x.doc.createElement;
 x.win.Event=Event;
 x.stage.dispatchEvent=e=>{
  if(e.type==='ccg-board-paint')best.push(x.stage.before?.ccgPersonalBest);
  return true;
 };
 x.doc.createElement=tag=>{
  const el=create(tag);
  el.dispatchEvent=e=>{
   if(e.type==='ccg-board-paint'&&el.className==='ccg-arena-cabinet-board')boards.push(el.ccgPublicBoard);
   return true;
  };
  return el;
 };
 return {best,boards};
}

test('native Dropzone opt-out leaves the first result local and requires a fresh FIRE after the legend',async t=>{
 const x=setup(),paint=captureArenaPaint(x);
 const {machine,crt}=realMachine('dropzone.crt',DROPZONE_CRT.sha256,DROPZONE_CRT.bytes);
 const c=await mountDropzoneArenaPreview({entry:{...DROPZONE_CRT,approved:true},bytes:crt,
  stage:x.stage,doc:x.doc,subtle:globalThis.crypto.subtle,websiteOrigin:ORIGIN,
  scoreFetchImpl:x.scoreFetchImpl,getMachine:()=>machine});
 assert(c);t.after(()=>c.dispose());
 await until(()=>paint.boards.at(-1)?.status==='empty','initial cabinet board');
 for(let i=0;i<1850;i++)frame(machine,c);
 for(const game of [1,2]){
  await startRanked(x,c);
  await until(()=>status(x,'STARTING GAME'),'admission before native pulse');
  await turn();
  let pulses=0,playing=false,completed=false;
  for(let i=0;i<4900;i++){
   machine.joyPort2=c.filterNativeFire(0xff);
   if(!(machine.joyPort2&16))pulses++;
   frame(machine,c);
   if(!playing&&pulses===8&&status(x,'GAME IN PROGRESS · COMMUNITY SCORE NOT INDEPENDENTLY VERIFIED')){
    playing=true;
    if(game===1){
     x.win.localStorage.setItem('ccg.arena.participation.v1.'+ID,'no');
     x.win.dispatchEvent(new Event('focus'));
     await until(()=>actions(x).includes('cancel'),'unfinished attempt cancelled');
    }
   }
   if(playing&&entryControl(x,'GAME OVER · 280 POINTS')){completed=true;break;}
  }
  machine.joyPort2=0xff;
  assert(playing);assert(completed);assert.equal(pulses,8,'one native FIRE pulse');
  if(game===1){
   await turn();
   assert.deepEqual(actions(x),['board','start','cancel']);
   assert(!paint.best.some(Number.isInteger));
   assert.equal(paint.boards.at(-1).status,'empty');
   await enableRanked(x);
   assert.equal(c.filterNativeFire(0xef),0xff,'ignore FIRE during GAME OVER');
   c.filterNativeFire(0xff);
   let ready=false;
   for(let i=0;i<1850;i++){
    machine.joyPort2=c.filterNativeFire(0xff);
    assert.equal(machine.joyPort2,0xff,'no automatic continuation');
    frame(machine,c);
    if(machine.cia2.vicBank+((machine.vic2.regs[24]>>4)*1024)===0xf000&&
       Buffer.from(machine.mem.ram.subarray(0xf372,0xf379)).toString()==='android'){ready=true;break;}
   }
   assert(ready,'original restart legend');
   await turn();
   assert.deepEqual(actions(x),['board','start','cancel'],'no adoption on re-enable');
  }
 }
 await until(()=>paint.best.at(-1)===280&&paint.boards.at(-1)?.rows[0]?.score===280,'best and cabinet refreshed');
 assert.deepEqual(actions(x),['board','start','cancel','start','finish','board']);
 assert.equal(x.requests.at(-2).body.p_request.score,280);
 assert.equal(x.requests.at(-2).body.p_game_key,'c64-dropzone');
 x.logout();
 assert.equal(paint.best.at(-1),null,'clear personal best synchronously');
 await turn();
 assert.equal(paint.best.at(-1),null);
 assert.equal(paint.boards.at(-1).rows[0].score,280,'public row remains');
});

for(const game of ['Crossfire','Dropzone']){
 test(game+' delayed admission cannot start after consent is restored',async t=>{
  let release,presses=0,releases=0;
  const x=setup({deferStart:new Promise(resolve=>{release=resolve;})});
  const drop=game==='Dropzone'?dropFixture(x):null;
  const c=drop?await drop.mount():await mountCrossfirePreview({...options(x),
   startF1:()=>{presses++;return true;},releaseF1:()=>{releases++;}});
  assert(c);t.after(()=>{release();c.dispose();});
  await until(()=>actions(x).includes('board'),'initial board');
  function ready(){
   if(drop)drop.title(c);
   else for(let i=0;i<33;i++)c.observe(ram(0,true),meta);
  }
  ready();
  await startRanked(x,c);
  await until(()=>actions(x).includes('start'),'pending start');
  x.win.localStorage.setItem('ccg.arena.participation.v1.'+ID,'no');
  x.win.dispatchEvent(new Event('focus'));
  await until(()=>entryControl(x,'ENABLE AUTOMATIC LEADERBOARDS')?.disabled===false,'opt-out observed');
  await enableRanked(x);
  release();
  await until(()=>actions(x).includes('cancel'),'late receipt retired');
  await turn();
  ready();
  if(drop)assert.equal(c.filterNativeFire(0xff),0xff,'no stale FIRE');
  assert.equal(presses,0,'no stale F1');
  assert.deepEqual(actions(x),['board','start','cancel']);
  await startRanked(x,c);
  await until(()=>status(x,drop?'STARTING GAME':'COMMUNITY GAME · SCORE NOT INDEPENDENTLY VERIFIED'),'new admission');
  await turn();
  if(drop){
   assert.equal(c.filterNativeFire(0xff),0xef,'new FIRE');
   drop.tick(c,0);drop.tick(c,280);drop.tick(c,280,true,25);
  }else{
   ready();assert.equal(presses,1);assert.equal(releases,1);
   c.observe(ram(0),meta);c.observe(ram(280),meta);
   for(let i=0;i<25;i++)c.observe(ram(280,true),meta);
  }
  await until(()=>actions(x).filter(a=>a==='board').length===2,'fresh attempt refreshed');
  assert.deepEqual(actions(x),['board','start','cancel','start','finish','board']);
 });
}

import {createArenaAutomaticEntryPanel} from '../js/ccg-c64/arena/view/arena-entry-panel.mjs';
import {createArenaParticipation} from '../js/ccg-c64/arena/client/arena-participation.mjs';
import {normaliseArenaBoard,renderArenaCompactRows} from '../js/ccg-c64/arena/view/arena-board.mjs';

for(const [game,gameKey] of [['Crossfire','c64-crossfire-sierra-online'],['Dropzone','c64-dropzone'],
 ['Paradroid','c64-paradroid'],['Aztec Challenge','c64-aztec-challenge']]){
 test(game+' cabinet paint cannot recover a previous member best from late focus reads',async t=>{
  const x=setup(),paint=captureArenaPaint(x),pending=[];
  let panel;
  const participation=createArenaParticipation({win:x.win,onChange:()=>panel?.paint()});
  panel=createArenaAutomaticEntryPanel({doc:x.doc,stage:x.stage,game,gameKey,win:x.win,participation,
   makeBestTransport:({profile})=>({close(){},personalBest:({expectedMemberId})=>
    new Promise(resolve=>pending.push({resolve,expectedMemberId,key:profile.gameKey}))})});
  t.after(()=>{panel.dispose();participation.dispose();});
  await panel.refreshMember();
  assert.equal(pending[0].key,gameKey);assert.equal(pending[0].expectedMemberId,ID);
  pending[0].resolve({score:280});await turn();
  assert.equal(paint.best.at(-1),280);
  x.win.dispatchEvent(new Event('focus'));
  await until(()=>pending.length===2,'focus read held');
  x.logout();
  assert.equal(paint.best.at(-1),null,'sign-out immediately clears the secondary display');
  await until(()=>entryControl(x,'SIGN IN')?.hidden===false,'guest controls restored');
  assert(x.stage.before.find(el=>el.textContent.includes('Guest scores stay local.')));
  const next='44444444-4444-4444-8444-444444444444';
  x.win.ccgSupabase.getClient=async()=>({auth:{getSession:async()=>({data:{session:{
   user:{id:next},access_token:jwt({sub:next,session_id:AID,role:'authenticated',aud:'authenticated',
    iss:SOURCE+'/auth/v1',exp:Math.floor(Date.now()/1000)+600})}}})}});
  x.win.ccgCommunityAuth.getProfile=()=>({id:next,display_name:'Next Fixture'});
  x.win.dispatchEvent(new CustomEvent('ccg:auth-changed',{detail:{event:'SIGNED_IN'}}));
  await until(()=>pending.length===3,'next account read');
  assert.equal(pending[2].expectedMemberId,next);
  pending[2].resolve({score:90});await turn();
  assert.equal(paint.best.at(-1),90);
  const count=paint.best.length;
  pending[1].resolve({score:930});await turn();
  assert.equal(paint.best.length,count,'discard the late response before dispatch');
  assert(entryControl(x,'PERSONAL BEST · 90 POINTS'));
  assert(!paint.best.includes(930));
  assert.deepEqual(actions(x),[]);
 });
}

test('compact cabinet drops its public projection on private and closed transitions',()=>{
 const x=setup(),paint=captureArenaPaint(x),target=x.doc.createElement('div');
 target.className='ccg-arena-cabinet-board';
 const expected={community:true,gameKey:'c64-dropzone',board:'alltime'};
 const model=normaliseArenaBoard({...expected,ok:true,status:'available',records:[{playerName:'Fixture Player',score:280}]},expected);
 assert.equal(model.rows.length,1);
 for(const options of [{privateBoard:true},{closedNote:'SCORING CLOSED'},{closedNote:'PRIVATE ACCESS ENDED'}]){
  renderArenaCompactRows(x.doc,target,model);
  assert.equal(paint.boards.at(-1),model);
  renderArenaCompactRows(x.doc,target,model,options);
  assert.equal(paint.boards.at(-1),null);
  assert.equal(target.ccgPublicBoard,null);
 }
 assert.equal(paint.boards.length,6);
});

for(const game of ['Crossfire','Dropzone']){
 for(const change of ['TOKEN_REFRESHED','SIGNED_IN','new session','new account','consent withdrawn','sign out']){
  test(game+' pending membership read at native start / '+change,async()=>{
   const x=setup(),f=game==='Dropzone'?dropFixture(x):null;
   const c=f?await f.mount():await mountCrossfirePreview({...options(x),startF1:()=>true,releaseF1:()=>{}});
   const wait=Promise.withResolvers();
   try{
    await until(()=>actions(x).length===1,'board');
    if(f)f.title(c);else for(let i=0;i<25;i++)c.observe(ram(0,true),meta);
    await enableRanked(x);await turn();
    const client=await x.win.ccgSupabase.getClient(),{data:{session}}=await client.auth.getSession();
    let blocked=false;
    x.win.ccgSupabase.getClient=async()=>({auth:{getSession:()=>{
     if(blocked)return client.auth.getSession();
     blocked=true;return wait.promise;
    }}});
    await startRanked(x,c);await until(()=>blocked,'awaiting original session read');
    const repeat=['TOKEN_REFRESHED','SIGNED_IN'].includes(change);
    if(repeat)x.win.dispatchEvent(new CustomEvent('ccg:auth-changed',{detail:{event:change,session}}));
    if(change==='consent withdrawn')x.win.localStorage.setItem('ccg.arena.participation.v1.'+ID,'no');
    if(change==='sign out')x.logout();
    // A different auth read can precede the browser event, or an old read can resolve after sign-out.
    const id=change==='new account'?AID:ID;
    const other={user:{id},access_token:jwt({sub:id,session_id:change==='new account'?SID:AID,
     role:'authenticated',aud:'authenticated',iss:SOURCE+'/auth/v1',exp:Math.floor(Date.now()/1000)+600})};
    wait.resolve({data:{session:change.startsWith('new ')?other:session}});
    await turn();await turn();
    assert.deepEqual(actions(x),repeat?['board','start']:['board']);
    if(repeat)assert(status(x,f?'STARTING GAME':'COMMUNITY GAME · SCORE NOT INDEPENDENTLY VERIFIED'));
    if(f)assert.equal(c.filterNativeFire(255),repeat?239:255);
   }finally{wait.resolve({data:{session:null}});c.dispose();}
  });
 }
}

// A different tab can remove consent before its storage event is delivered.
for(const game of ['Crossfire','Dropzone']){
 for(const boundary of ['start reply','unreadable at start','terminal','finish lookup','busy retry','sent finish','lost finish','invalid finish']){
  test(game+' silent withdrawal / '+boundary,async t=>{
   const start=boundary.includes('start'),sent=boundary.endsWith(' finish'),ambiguous=sent&&boundary!=='sent finish';
   const hold=Promise.withResolvers(),read=Promise.withResolvers();
   const x=setup({deferStart:start?hold.promise:null,deferFinish:sent?hold.promise:null});
   const key='ccg.arena.participation.v1.'+ID;
   let presses=0,lookups=0,retries=0,client;
   const revoke=()=>x.win.localStorage.setItem(key,'no');
   const fetch=x.scoreFetchImpl;
   x.scoreFetchImpl=async(url,init)=>{
    const request=JSON.parse(init.body).p_request;
    if(boundary==='busy retry'&&request?.action==='finish'&&++retries===1){
     revoke();return json({status:'busy'});
    }
    const reply=await fetch(url,init);
    if(ambiguous&&request?.action==='finish'){
     if(boundary==='lost finish')throw Error('reply lost');
     // A response cannot impersonate the local pre-dispatch decision.
     return json({status:'finish-withheld'});
    }
    return reply;
   };
   const drop=game==='Dropzone'?dropFixture(x):null;
   const c=drop?await drop.mount():await mountCrossfirePreview({...options(x),startF1:()=>{presses++;return true;},releaseF1(){}});
   t.after(()=>{hold.resolve();read.resolve({data:{session:null}});c.dispose();});
   await until(()=>actions(x).includes('board'),'board');
   function ready(){if(drop)drop.title(c);else for(let i=0;i<33;i++)c.observe(ram(0,true),meta);}
   ready();await startRanked(x,c);await until(()=>actions(x).includes('start'),'start dispatched');
   if(start){
    if(boundary==='unreadable at start')x.win.localStorage.getItem=()=>{throw Error('storage unavailable');};
    else revoke();
    hold.resolve();await turn();await turn();ready();
    if(drop)assert.equal(c.filterNativeFire(255),255,'no stale FIRE');
    assert.equal(presses,0,'no stale F1');
   }else{
    await until(()=>status(x,drop?'STARTING GAME':'COMMUNITY GAME · SCORE NOT INDEPENDENTLY VERIFIED'),'admission');
    if(drop){drop.tick(c,0);drop.tick(c,930);}
    else{ready();c.observe(ram(0),meta);c.observe(ram(930),meta);}
    if(boundary==='finish lookup'){
     client=await x.win.ccgSupabase.getClient();
     x.win.ccgSupabase.getClient=async()=>({auth:{getSession:()=>++lookups===1?read.promise:client.auth.getSession()}});
    }
    if(boundary==='terminal')revoke();
    if(drop)drop.tick(c,930,true,25);else for(let i=0;i<25;i++)c.observe(ram(930,true),meta);
    if(boundary==='finish lookup'){
     await until(()=>lookups===1,'finish lookup');revoke();read.resolve(await client.auth.getSession());
    }
    if(boundary==='busy retry'){await until(()=>retries===1,'busy');await new Promise(r=>setTimeout(r,300));assert.equal(retries,1);}
    if(sent){await until(()=>actions(x).includes('finish'),'already sent');revoke();hold.resolve();}
   }
   await turn();await turn();
   const expected=ambiguous?['board','start','finish']:sent?['board','start','finish','board']:['board','start','cancel'];
   assert.deepEqual(actions(x),expected);
   if(!start){
    const d=JSON.parse(x.stage.attributes['data-ccg-arena-result']);
    assert.equal(d.observedScore,930);
    assert.equal(d.submittedScore,sent?930:null);
    assert.equal(d.receiptStatus,ambiguous?'submission-unknown':sent?'recorded':null);
   }
   if(ambiguous)assert.equal(entryControl(x,'CHECK SCORE STATUS')?.hidden,false);
   if(!sent){
    const {action,attemptId,nonce}=x.requests.at(-1).body.p_request;
    assert.deepEqual({action,attemptId,nonce},{action:'cancel',attemptId:AID,nonce:'a'.repeat(64)});
    assert(entryControl(x,'ENABLE AUTOMATIC LEADERBOARDS'));
    assert(!entryControl(x,'CHECK SCORE STATUS')||entryControl(x,'CHECK SCORE STATUS').hidden);
   }
   x.win.dispatchEvent(Object.assign(new Event('storage'),{key}));await turn();
   assert.deepEqual(actions(x),expected,'delayed event cannot repeat cleanup');
  });
 }
}

for(const game of ['Crossfire','Dropzone']){
 for(const replacement of ['member','session']){
  test(game+' silent withdrawal never cancels via replacement '+replacement,async t=>{
   const hold=Promise.withResolvers(),x=setup({deferStart:hold.promise});
   const drop=game==='Dropzone'?dropFixture(x):null;
   let presses=0,reads=0;
   const c=drop?await drop.mount():await mountCrossfirePreview({...options(x),startF1:()=>{presses++;return true;},releaseF1(){}});
   t.after(()=>{hold.resolve();c.dispose();});
   await until(()=>actions(x).includes('board'),'initial board');
   const ready=()=>{if(drop)drop.title(c);else for(let i=0;i<33;i++)c.observe(ram(0,true),meta);};
   ready();await startRanked(x,c);
   await until(()=>actions(x).includes('start'),'original request sent');
   x.win.localStorage.setItem('ccg.arena.participation.v1.'+ID,'no');
   const id=replacement==='member'?AID:ID;
   const session={user:{id},access_token:jwt({sub:id,session_id:replacement==='session'?AID:SID,
    role:'authenticated',aud:'authenticated',iss:SOURCE+'/auth/v1',exp:Math.floor(Date.now()/1000)+600})};
   x.win.ccgSupabase.getClient=async()=>({auth:{async getSession(){reads++;return {data:{session}};}}});
   hold.resolve();await turn();await turn();ready();
   assert.equal(reads,1,'cleanup must revalidate session');
   assert.equal(presses,0);
   if(drop)assert.equal(c.filterNativeFire(255),255);
   assert.deepEqual(actions(x),['board','start']);
  });
 }
}

// A later focus read races the same game's slow automatic board and PB.
// Each response is captured at dispatch and delivered through the real client.
for(const game of ['Crossfire','Dropzone']){
 for(const order of ['focus first','automatic first','sign out','stale focus first','stale focus last']){
  const stale=order.startsWith('stale focus');
  test(game+(stale?' preserves the confirmed private best / ':' keeps the newer focus snapshot / ')+order,async t=>{
   const x=setup({personalBest:true}),paint=captureArenaPaint(x),fetchFixture=x.scoreFetchImpl;
   const counts={board:0,best:0},held={};
   x.scoreFetchImpl=async(url,options)=>{
    const response=await fetchFixture(url,options);
    const kind=url.endsWith('_board')?'board':url.endsWith('_personal_best')?'best':null;
    if(!kind)return response;
    const n=++counts[kind];
    if(n===1)return response;
    const wait=Promise.withResolvers();held[kind+n]=wait;await wait.promise;
    if(n===2)return response;
    // A delayed replica may still report a previous private best.
    if(stale&&kind==='best')return json({score:200,achievedAt:'2026-12-27T12:00:00Z'});
    // A later snapshot from another session of the same fixture member.
    const point={score:1250,achievedAt:'2026-12-28T00:00:00Z'};
    return json(kind==='board'?[{displayName:stale?'Other player':'Fixture Player',...point}]:point);
   };
   const drop=game==='Dropzone'?dropFixture(x):null;
   const c=drop?await drop.mount():await mountCrossfirePreview({...options(x),startF1:()=>true,releaseF1:()=>{}});
   assert(c);t.after(()=>{c.dispose();for(const d of Object.values(held))d.resolve();});
   await until(()=>counts.board===1&&counts.best===1,'opening reads');await turn();
   if(drop)drop.title(c);
   else for(let i=0;i<25;i++)c.observe(ram(0,true),meta);
   await startRanked(x,c);
   if(drop){
    await until(()=>status(x,'STARTING GAME'),'fresh FIRE');
    drop.tick(c,0);drop.tick(c,930);drop.tick(c,930,true,25);
   }else{
    await until(()=>status(x,'COMMUNITY GAME · SCORE NOT INDEPENDENTLY VERIFIED'),'fresh F1');
    for(let i=0;i<33;i++)c.observe(ram(0,true),meta);
    c.observe(ram(0),meta);c.observe(ram(930),meta);
    for(let i=0;i<25;i++)c.observe(ram(930,true),meta);
   }
   await until(()=>held.board2&&held.best2,'settlement reads');
   x.doc.visibilityState='visible';x.win.dispatchEvent(new Event('focus'));
   await until(()=>held.board3&&held.best3,'later focus reads');
   const deliver=async n=>{held['board'+n].resolve();held['best'+n].resolve();await turn();await turn();};
   if(order==='sign out')x.logout();
   const automaticFirst=order==='automatic first'||order==='stale focus last';
   if(automaticFirst)await deliver(2);
   await deliver(3);
   if(!automaticFirst)await deliver(2);
   assert.equal(paint.boards.at(-1)?.rows[0]?.score,1250);
   assert.equal(paint.best.at(-1),order==='sign out'?null:stale?930:1250);
   if(order==='sign out'){
    assert(!paint.best.includes(930)&&!paint.best.includes(1250));
    assert(entryControl(x,'SIGN IN'));
   }else if(stale){
    assert(!paint.best.includes(200));
    assert(entryControl(x,'PERSONAL BEST · 930 POINTS'));
   }else assert(entryControl(x,'PERSONAL BEST · 1,250 POINTS'));
   assert.deepEqual(counts,{board:3,best:3});
   assert.deepEqual(actions(x),['board','start','finish','board','board']);
   assert(x.bestReads.every(r=>r.memberBearer));
  });
 }
}

test('Dropzone late best refresh keeps the earlier receipt separate from the next local game',async t=>{
 const x=setup({personalBest:true}),paint=captureArenaPaint(x),read=x.scoreFetchImpl,wait=Promise.withResolvers();
 x.scoreFetchImpl=async(url,options)=>{
  const response=await read(url,options);
  if(url.endsWith('_personal_best')&&x.bestReads.length===3)await wait.promise;
  return response;
 };
 const f=dropFixture(x),c=await f.mount();
 t.after(()=>{wait.resolve();c.dispose();});
 await until(()=>x.bestReads.length===1,'opening best');
 for(const score of [930,280]){
  f.title(c);await turn();
  await startRanked(x,c);await until(()=>status(x,'STARTING GAME'),'armed');
  f.tick(c,0);f.tick(c,score);f.tick(c,score,true,25);
  if(score===930){
   await until(()=>entryControl(x,'PERSONAL BEST · 930 POINTS'),'first best');
   c.filterNativeFire(0xff);
  }
 }
 await until(()=>x.bestReads.length===3,'second best pending');
 f.tick(c,0);f.tick(c,1250);f.tick(c,1250,true,25);
 assert(entryControl(x,'GAME OVER · 1,250 POINTS'));
 const previous='PREVIOUS RANKED GAME · 280 POINTS · SCORE ACCEPTED · COMMUNITY TOP 10 UNCHANGED';
 assert(entryControl(x,previous)&&status(x,previous),'both receipt labels must change before the private read returns');
 const before=paint.best.length;
 wait.resolve();
 await until(()=>paint.best.length>before,'delayed private best painted');
 assert.deepEqual(paint.best.slice(before),[930]);
 assert(entryControl(x,previous)&&status(x,previous));
 assert.deepEqual(actions(x),['board','start','finish','board','start','finish','board']);
 assert.equal(x.bestReads.length,3);
 assert(entryControl(x,'PERSONAL BEST · 930 POINTS'),'local game must not inherit an unchanged-best claim');
});

for(const scenario of ['board first','best first','after zero','consent while settling','same session','newer finish','manual refresh','sign out','dispose','third FIRE','lower replay before first best']){
 test('Dropzone quick replay with pending reads / '+scenario,async t=>{
  const x=setup({personalBest:true}),paint=captureArenaPaint(x),fetchFixture=x.scoreFetchImpl;
  const counts={board:0,best:0},held={};
  x.scoreFetchImpl=async(url,options)=>{
   const response=await fetchFixture(url,options);
   if(scenario==='consent while settling'&&JSON.parse(options.body).p_request?.action==='cancel'){
    held.cancel=Promise.withResolvers();await held.cancel.promise;
   }
   const kind=url.endsWith('_board')?'board':url.endsWith('_personal_best')?'best':null;
   if(!kind)return response;
   const n=++counts[kind];
   if(scenario==='consent while settling'&&kind==='best'&&n===3){
    // The member remains signed in. Hold the new profile read apart
    // from the two older replies that opt-out must retire.
    held.current=Promise.withResolvers();await held.current.promise;
   }
   if(scenario==='lower replay before first best'&&kind==='best'&&n===3)
    return json({score:200,achievedAt:'2026-12-27T12:00:00Z'});
   if(n===2||(n===3&&scenario==='third FIRE')){
    const gate=Promise.withResolvers();
    held[kind+n]={...gate,signal:options.signal};
    await gate.promise;
   }
   if(scenario==='manual refresh'&&n===3&&kind==='board')
    return json([{displayName:'Other',score:1250,achievedAt:'2026-12-28T00:00:00Z'}]);
   return response;
  };
  const f=dropFixture(x),c=await f.mount();
  t.after(()=>{c.dispose();for(const gate of Object.values(held))gate.resolve();});
  const release=async(...keys)=>{
   for(const key of keys)held[key].resolve();
   await turn();await turn();
  };
  const board=()=>paint.boards.at(-1)?.rows[0]?.score;
  const best=()=>paint.best.at(-1);
  async function fire(){
   c.filterNativeFire(0xff);f.title(c);
   await startRanked(x,c);await until(()=>status(x,'STARTING GAME'),'next admission');
   f.tick(c,0);
  }
  const finish=score=>{f.tick(c,score);f.tick(c,score,true,25);};
  await until(()=>counts.board===1&&counts.best===1,'initial reads');
  await fire();finish(930);
  await until(()=>held.board2&&held.best2,'first settlement reads');
  await fire();
  assert.deepEqual(actions(x),['board','start','finish','board','start']);
  const active='GAME IN PROGRESS · COMMUNITY SCORE NOT INDEPENDENTLY VERIFIED';
  assert(status(x,active));
  if(scenario==='consent while settling'){
   finish(0);
   await until(()=>held.cancel,'second attempt zero cancellation');
   assert(!held.board2.signal.aborted&&!held.best2.signal.aborted);
   const key='ccg.arena.participation.v1.'+ID;
   x.win.localStorage.setItem(key,'no');
   x.win.dispatchEvent(Object.assign(new Event('storage'),{key}));
   assert(held.board2.signal.aborted&&held.best2.signal.aborted);
   await until(()=>held.current,'fresh member read after participation changed');
   const painted=paint.best.length;
   await release('board2','best2','cancel');
   assert.notEqual(board(),930);
   assert(!paint.best.slice(painted).includes(930));
   await release('current');
   assert.equal(best(),930);
   assert(entryControl(x,'ENABLE AUTOMATIC LEADERBOARDS'));
   assert.deepEqual(actions(x),['board','start','finish','board','start','cancel']);return;
  }
  if(scenario==='same session')await repeatMemberSignIn(x);
  if(scenario==='sign out'||scenario==='dispose'){
   if(scenario==='sign out')x.logout();else c.dispose();
   assert(held.board2.signal.aborted&&held.best2.signal.aborted);
   await release('board2','best2');
   assert(!paint.best.includes(930));assert.notEqual(board(),930);return;
  }
  if(scenario==='third FIRE'){
   finish(1250);await until(()=>held.board3&&held.best3,'second settlement reads');
   await fire();
   assert(held.board2.signal.aborted&&held.best2.signal.aborted);
   await release('board2','best2');assert(!paint.best.includes(930));assert.notEqual(board(),930);
   await release('board3','best3');
   assert.equal(board(),1250);assert.equal(best(),1250);assert(status(x,active));
   assert.deepEqual(actions(x),['board','start','finish','board','start','finish','board','start']);return;
  }
  if(scenario==='lower replay before first best'){
   finish(150);
   await until(()=>counts.best===3&&board()===930,'lower replay settled');await turn();
   const before=best(),diagnostic=x.stage.attributes['data-ccg-arena-result'];
   const notice='SCORE ACCEPTED · COMMUNITY TOP 10 UNCHANGED';
   assert(entryControl(x,notice));
   await release('board2','best2');
   assert.equal(best(),930);assert.equal(before,null);
   assert(!paint.best.includes(200));assert(entryControl(x,notice));
   assert.equal(x.stage.attributes['data-ccg-arena-result'],diagnostic);
   assert.deepEqual(actions(x),['board','start','finish','board','start','finish','board']);
   assert.deepEqual(counts,{board:3,best:3});
   return;
  }
  if(scenario==='newer finish'){
   finish(1250);await until(()=>board()===1250&&best()===1250,'newer result');
   const before=[paint.boards.length,paint.best.length];
   await release('board2','best2');
   assert.deepEqual([paint.boards.length,paint.best.length],before);
   assert.equal(board(),1250);assert.equal(best(),1250);return;
  }
  if(scenario==='manual refresh'){
   click(x,'REFRESH TOP 10');await until(()=>board()===1250,'manual board');
   await release('board2','best2');
   assert.equal(board(),1250);assert.equal(best(),930);assert(status(x,active));return;
  }
  const zero=async()=>{
   finish(0);
   await until(()=>status(x,'GAME OVER · 0 POINTS · PRESS FIRE TO PLAY AGAIN'),'zero settled');
  };
  if(scenario==='after zero')await zero();
  const diagnostic=x.stage.attributes['data-ccg-arena-result'];
  if(scenario==='best first'){
   await release('best2');assert.equal(best(),930);assert.notEqual(board(),930);
  }else{
   await release('board2');assert.equal(board(),930);assert.notEqual(best(),930);
  }
  await release('board2','best2');
  assert.equal(x.stage.attributes['data-ccg-arena-result'],diagnostic);
  assert.equal(board(),930);assert.equal(best(),930);
  if(scenario!=='after zero'){assert(status(x,active));await zero();}
  assert(entryControl(x,'PERSONAL BEST · 930 POINTS'));
  assert(status(x,'GAME OVER · 0 POINTS · PRESS FIRE TO PLAY AGAIN'));
  assert.deepEqual(actions(x),['board','start','finish','board','start','cancel']);
  assert.deepEqual(counts,{board:2,best:2});
  assert(x.bestReads.every(r=>r.memberBearer));
 });
}

for(const scenario of ['before FIRE','after zero','manual refresh','sign out']){
 test('Dropzone settled timeout across restart / '+scenario,async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const x=setup({personalBest:true}),paint=captureArenaPaint(x),fixture=x.scoreFetchImpl;
  const held=Promise.withResolvers(),counts={board:0,best:0};
  const signals=[];
  x.scoreFetchImpl=async(url,opts)=>{
   const response=await fixture(url,opts);
   const kind=url.endsWith('_board')?'board':url.endsWith('_personal_best')?'best':null;
   if(!kind)return response;
   const n=++counts[kind];
   if(n===2)return new Promise((_,reject)=>{
    opts.signal.addEventListener('abort',()=>reject(opts.signal.reason),{once:true});
   });
   if(n===3){signals.push(opts.signal);await held.promise;}
   if(n===4&&kind==='board')return json([{displayName:'Other',score:1250,achievedAt:'2026-12-28T00:00:00Z'}]);
   return response;
  };
  const f=dropFixture(x),c=await f.mount();
  t.after(()=>{c.dispose();held.resolve();});
  async function fire(){
   c.filterNativeFire(0xff);f.title(c);await startRanked(x,c);
   await until(()=>status(x,'STARTING GAME'),'admitted FIRE');
   f.tick(c,0);
  }
  const board=()=>paint.boards.at(-1)?.rows[0]?.score;
  const best=()=>paint.best.at(-1);
  await until(()=>counts.board===1&&counts.best===1,'initial reads');
  await fire();f.tick(c,930);f.tick(c,930,true,25);
  await until(()=>counts.board===2&&counts.best===2,'both settlement requests');
  t.mock.timers.tick(10000);
  await until(()=>signals.length===2,'both expired reads recovered once');
  if(scenario==='before FIRE'){
   held.resolve();await until(()=>board()===930&&best()===930,'recovery before FIRE');
  }
  await fire();
  if(scenario==='sign out'){
   x.logout();assert(signals.every(s=>s.aborted));
   held.resolve();await turn();await turn();
   assert(!paint.best.includes(930));assert.notEqual(board(),930);return;
  }
  f.tick(c,0,true,25);
  const zero='GAME OVER · 0 POINTS · PRESS FIRE TO PLAY AGAIN';
  await until(()=>status(x,zero),'second game zero settled');
  const manual=scenario==='manual refresh';
  if(manual){
   click(x,'REFRESH TOP 10');await until(()=>board()===1250,'newer manual snapshot');
  }
  held.resolve();await until(()=>best()===930&&board()===(manual?1250:930),'earlier score visible');
  await turn();
  assert.equal(board(),manual?1250:930);assert(status(x,zero));
  assert(entryControl(x,'PERSONAL BEST · 930 POINTS'));
  assert.deepEqual(counts,{board:manual?4:3,best:3});
  assert.deepEqual(actions(x).filter(a=>a!=='board'),['start','finish','start','cancel']);
  assert(x.bestReads.every(r=>r.memberBearer));
  assert(x.requests.filter(r=>r.action==='board').every(r=>r.headers.Authorization===undefined));
 });
}

test('Dropzone auth deadline / FIRE after zero needs a new press and refreshes once',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const x=setup({personalBest:true}),paint=captureArenaPaint(x),f=dropFixture(x),c=await f.mount();
 t.after(()=>c.dispose());
 await until(()=>x.bestReads.length===1&&actions(x).length===1,'opening reads');
 f.title(c);await startRanked(x,c);
 await until(()=>status(x,'STARTING GAME'),'first game');
 f.tick(c,0);f.tick(c,0,true,25);
 await until(()=>status(x,'GAME OVER · 0 POINTS · PRESS FIRE TO PLAY AGAIN'),'zero settled');
 c.filterNativeFire(255);f.title(c);
 const getClient=x.win.ccgSupabase.getClient,wait=Promise.withResolvers();
 x.win.ccgSupabase.getClient=()=>wait.promise;
 assert.equal(c.filterNativeFire(239),255);
 await turn();t.mock.timers.tick(10000);
 await until(()=>status(x,'SCORE SERVICE NOT READY · RETRY FIRE OR TURN AUTOMATIC LEADERBOARDS OFF FOR LOCAL PLAY'),'retry prompt');
 x.win.ccgSupabase.getClient=getClient;
 wait.resolve(await getClient());await turn();
 for(let i=0;i<3;i++)assert.equal(c.filterNativeFire(239),255,'held FIRE stays suppressed after timeout');
 await turn();
 assert.equal(c.filterNativeFire(255),255);
 assert.deepEqual(actions(x),['board','start','cancel']);
 assert.equal(c.filterNativeFire(239),255);
 await until(()=>status(x,'STARTING GAME'),'fresh FIRE');
 f.tick(c,0);f.tick(c,930);f.tick(c,930,true,25);
 await until(()=>paint.boards.at(-1)?.rows[0]?.score===930&&paint.best.at(-1)===930,'automatic result');
 assert.deepEqual(actions(x),['board','start','cancel','start','finish','board']);
 assert.equal(x.bestReads.length,2);
 assert(x.bestReads.every(r=>r.memberBearer));
});

for(const mode of ['ranked','guest','local']){
 test('Dropzone membership retry / failed lookup then '+mode,async t=>{
  const x=setup({personalBest:true,guest:mode==='guest'}),f=dropFixture(x);
  if(mode==='ranked')x.win.localStorage.setItem('ccg.arena.participation.v1.'+ID,'yes');
  const getClient=x.win.ccgSupabase.getClient;
  let lookups=0;
  x.win.ccgSupabase.getClient=async()=>++lookups===1?null:getClient();
  const c=await f.mount();t.after(()=>c.dispose());
  await turn();f.title(c);
  assert.equal(lookups,1);assert.deepEqual(actions(x),['board']);
  assert.equal(c.filterNativeFire(239),255);
  await turn();
  assert(lookups>=2,'FIRE retries the failed lookup without waiting for focus');
  assert.equal(x.bestReads.length,mode==='guest'?0:1);
  assert.equal(c.filterNativeFire(239),255);
  assert.equal(c.filterNativeFire(255),255);
  await turn();assert.deepEqual(actions(x),['board']);
  assert.equal(c.filterNativeFire(239),255);
  await turn();assert.equal(c.filterNativeFire(255),239);
  f.tick(c,0);f.tick(c,930);f.tick(c,930,true,25);await turn();
  if(mode==='ranked'){
   assert.deepEqual(actions(x),['board','start','finish','board']);
   assert(entryControl(x,'PERSONAL BEST · 930 POINTS'));
  }else assert.deepEqual(actions(x),['board']);
 });
}

for(const scenario of ['expires','sign out','opt out','reset','dispose']){
 test('Dropzone ranked wait / '+scenario,async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:Date.now()});
  const x=setup({rateLimit:61}),f=dropFixture(x),c=await f.mount();
  t.after(()=>c.dispose());
  await until(()=>actions(x).length===1,'opening board');
  f.title(c);await enableRanked(x);
  assert.equal(c.filterNativeFire(239),255);await turn();
  const initial='RANKED LIMIT REACHED · TRY AGAIN IN ABOUT 2 MIN';
  const retry='PRESS FIRE TO RETRY RANKED PLAY';
  assert(status(x,initial));assert(entryControl(x,initial));
  if(scenario==='expires'){
   t.mock.timers.tick(1000);
   const minute='RANKED LIMIT REACHED · TRY AGAIN IN ABOUT 1 MIN';
   assert(status(x,minute));assert(entryControl(x,minute));
   assert(x.stage.before.find(el=>el.textContent.includes('Turn off automatic leaderboards to play locally.')));
   t.mock.timers.tick(60000);await turn();
   assert(status(x,retry));assert(entryControl(x,retry));
   assert.equal(c.filterNativeFire(239),255);await turn();
   assert.deepEqual(actions(x),['board','start']);
   assert.equal(c.filterNativeFire(255),255);assert.equal(c.filterNativeFire(239),255);await turn();
   assert.deepEqual(actions(x),['board','start','start']);
   assert(status(x,initial),'the server can still refuse a fresh press');
   return;
  }
  if(scenario==='sign out')x.logout();
  if(scenario==='opt out')entryClick(x,'AUTOMATIC LEADERBOARDS: ON');
  if(scenario==='reset')c.invalidate();
  if(scenario==='dispose')c.dispose();
  await turn();t.mock.timers.tick(61000);await turn();
  if(scenario!=='dispose'){assert(!status(x,initial));assert(!entryControl(x,initial));}
  assert(!status(x,retry));assert(!entryControl(x,retry));
  assert.deepEqual(actions(x),['board','start']);
 });
}

for(const delay of [5,60]){
 test('Dropzone ranked wait / short notice at '+delay+' seconds',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:Date.now()});
  const x=setup({rateLimit:delay}),f=dropFixture(x),c=await f.mount();
  t.after(()=>c.dispose());
  await until(()=>actions(x).length===1,'opening board');
  f.title(c);await enableRanked(x);
  let elapsed=0;
  x.win.performance={now:()=>elapsed};
  assert.equal(c.filterNativeFire(239),255);await turn();
  if(delay===60){
   assert(status(x,'RANKED LIMIT REACHED · TRY AGAIN IN ABOUT 1 MIN'));
   // A corrected system clock must not extend a relative wait.
   const wallNow=Date.now;
   t.mock.method(Date,'now',()=>wallNow()-3600000);
   elapsed=30000;t.mock.timers.tick(30000);
  }
  const short='RANKED LIMIT REACHED · TRY AGAIN SHORTLY';
  assert(status(x,short));assert(entryControl(x,short));
  const remaining=delay*1000-elapsed;
  elapsed+=remaining-1;t.mock.timers.tick(remaining-1);
  assert(status(x,short));
  elapsed++;t.mock.timers.tick(1);await turn();
  assert(status(x,'PRESS FIRE TO RETRY RANKED PLAY'));
  assert.deepEqual(actions(x),['board','start']);
 });
}

for(const outcome of ['recover','deadline','sign out']){
 test('Dropzone receipt clock rollback / '+outcome,async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const wall=Date.now();
  let elapsed=0,offset=0;
  t.mock.method(Date,'now',()=>wall+elapsed+offset);
  t.mock.method(performance,'now',()=>elapsed);
  const x=setup({personalBest:true}),fixture=x.scoreFetchImpl,paint=captureArenaPaint(x);
  const attempts=[];
  x.scoreFetchImpl=async(url,opts)=>{
   const req=JSON.parse(opts.body).p_request;
   if(req)attempts.push(req.action);
   if(req?.action==='status'){
    assert.equal(req.attemptId,AID);
    return json({status:'recorded',attemptId:AID,verification:TRUST,publicRankingUpdated:false});
   }
   const response=await fixture(url,opts);
   return req?.action==='finish'?json(null):response;
  };
  const f=dropFixture(x),c=await f.mount();
  t.after(()=>c.dispose());
  await until(()=>actions(x).includes('board'),'board');f.title(c);await startRanked(x,c);
  await until(()=>status(x,'STARTING GAME'),'admitted FIRE');
  f.tick(c,0);f.tick(c,930);f.tick(c,930,true,25);
  await until(()=>status(x,'CHECKING SCORE RECEIPT AUTOMATICALLY'),'missing reply');
  offset=-7200000;
  if(outcome==='sign out')x.logout();
  elapsed=4999;t.mock.timers.tick(elapsed);await turn();
  assert.deepEqual(attempts,['start','finish']);
  const next=outcome==='deadline'?3600000:5000;
  const step=next-elapsed;elapsed=next;t.mock.timers.tick(step);await turn();
  if(outcome==='sign out'){assert.deepEqual(attempts,['start','finish']);return;}
  if(outcome==='deadline'){
   const words='SCORE NOT CONFIRMED · PRESS FIRE AT THE NEXT TITLE';
   assert(status(x,words));assert(entryControl(x,words));
   assert.deepEqual(attempts,['start','finish']);
   assert.equal(x.bestReads.length,1);
  }else{
   assert.deepEqual(attempts,['start','finish','status']);
   await until(()=>paint.boards.at(-1)?.rows[0]?.score===930&&paint.best.at(-1)===930,'refresh after recovery');
   assert.equal(x.bestReads.length,2);
   assert.equal(actions(x).filter(a=>a==='board').length,2);
  }
  c.filterNativeFire(255);f.title(c);await startRanked(x,c);
  await until(()=>status(x,'STARTING GAME'),'fresh attempt');
  assert.equal(attempts.at(-1),'start');
  assert.equal(attempts.filter(a=>a==='finish').length,1);
 });
}

for(const refusal of ['busy','delayed busy','cancelled']){
 test('Dropzone unsaved result / '+refusal,async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const x=setup({finishBusy:true,personalBest:true}),fixture=x.scoreFetchImpl,attempts=[];
  x.scoreFetchImpl=async(url,opts)=>{
   const req=JSON.parse(opts.body).p_request;
   if(req)attempts.push(req.action);
   if(req?.action==='finish'&&refusal==='cancelled')return json(null);
   if(req?.action==='cancel'&&refusal==='delayed busy')return json(null);
   if(req?.action==='status'){
    assert.equal(req.attemptId,AID);
    return json({status:'cancelled',attemptId:AID,verification:TRUST,publicRankingUpdated:false});
   }
   return fixture(url,opts);
  };
  const f=dropFixture(x),c=await f.mount();
  // The last FIRE leaves a fresh attempt open. Let its asynchronous
  // cancellation clear its own timeout before the next mock clock starts.
  t.after(async()=>{c.dispose();await turn();});
  await until(()=>actions(x).includes('board'),'board');f.title(c);await startRanked(x,c);
  await until(()=>status(x,'STARTING GAME'),'admitted FIRE');
  f.tick(c,0,false,10);f.tick(c,930);f.tick(c,930,true,25);
  const wait='Wait for the result before pressing FIRE again.';
  const pending=Boolean(entryControl(x,wait));
  await turn();
  if(refusal!=='cancelled'){
   t.mock.timers.tick(250);await turn();t.mock.timers.tick(400);await turn();
  }
  const words=refusal==='cancelled'?'SCORE NOT SAVED · ATTEMPT CANCELLED':'SCORE NOT SAVED · SERVER BUSY';
  if(refusal!=='busy'){
   const delayed=refusal==='delayed busy';
   const checking=delayed?'SERVER BUSY · RECOVERING SCORE RECEIPT':'CHECKING SCORE RECEIPT AUTOMATICALLY';
   await until(()=>status(x,checking),'receipt recovery started');
   assert(entryControl(x,wait));assert(!status(x,words));assert(!entryControl(x,words));
   if(delayed){
    f.title(c);assert.equal(c.filterNativeFire(239),255,'FIRE blocked during recovery');
    await turn();assert.equal(attempts.filter(a=>a==='start').length,1);
   }
   t.mock.timers.tick(5000);
   await until(()=>status(x,words),'cancellation confirmed by status');
   if(delayed){
    assert.equal(c.filterNativeFire(239),255,'held FIRE cannot restart');
    await turn();assert.equal(attempts.filter(a=>a==='start').length,1);
   }
  }
  assert(status(x,words));assert(entryControl(x,words));assert(pending);
  assert(entryControl(x,'Release FIRE, then press it again at the title screen.'));
  const expected=refusal==='cancelled'?['start','finish','status']:['start','finish','finish','finish','cancel'];
  if(refusal==='delayed busy')expected.push('status');
  assert.deepEqual(attempts,expected);assert.equal(x.bestReads.length,1);
  assert.equal(actions(x).filter(a=>a==='board').length,1);
  c.filterNativeFire(255);f.title(c);await startRanked(x,c);
  await until(()=>status(x,'STARTING GAME'),'next FIRE');
  assert.deepEqual(attempts,[...expected,'start']);assert(!entryControl(x,words));
 });
}

test('Dropzone transient busy / confirmed retry replaces waiting text and refreshes once',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const x=setup({personalBest:true}),fixture=x.scoreFetchImpl,attempts=[],paint=captureArenaPaint(x);
 x.scoreFetchImpl=async(url,opts)=>{
  const req=JSON.parse(opts.body).p_request;
  if(req)attempts.push(req.action);
  if(req?.action==='finish'&&attempts.length===2)return json({status:'busy'});
  return fixture(url,opts);
 };
 const f=dropFixture(x),c=await f.mount();
 t.after(()=>c.dispose());
 await until(()=>actions(x).includes('board'),'board');f.title(c);await startRanked(x,c);
 await until(()=>status(x,'STARTING GAME'),'admitted FIRE');
 f.tick(c,0,false,10);f.tick(c,930);f.tick(c,930,true,25);await turn();
 const wait='Wait for the result before pressing FIRE again.';
 assert(entryControl(x,wait));assert(status(x,'RECORDING SCORE'));
 t.mock.timers.tick(250);
 await until(()=>paint.boards.at(-1)?.rows[0]?.score===930&&paint.best.at(-1)===930,'result refresh');
 assert(!entryControl(x,wait));assert(status(x,'SCORE ACCEPTED · SEE TOP 10'));
 assert.deepEqual(attempts,['start','finish','finish']);
 assert.equal(actions(x).filter(a=>a==='board').length,2);assert.equal(x.bestReads.length,2);
});
