// Offline cartridge and controller replay. Physical inputs only, no saves,
// machine writes, hosted access, real accounts or persistent score storage.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {C64Machine} from '../../js/ccg-c64/core/machine.js';
import {HOSTED_C64_ROMS} from '../../js/ccg-c64/hosted-roms.js';
import {KEY_MAP} from '../../js/ccg-c64/core/cia.js';
import {mountAztecRankedCabinetCandidate} from '../../js/ccg-c64/arena/games/aztec-challenge/ranked-cabinet.mjs';
import {mountParadroidRankedCabinet} from '../../js/ccg-c64/arena/games/paradroid/ranked-cabinet.mjs';
import {createParadroidNativeController} from '../../js/ccg-c64/arena/games/paradroid/native-ranked-controller.mjs';
import {createAztecNativeControllerCandidate} from '../../js/ccg-c64/arena/games/aztec-challenge/native-ranked-controller.mjs';
import {createAztecLocalAttempt} from '../../js/ccg-c64/arena/games/aztec-challenge/local-attempt.mjs';
import {createLocalScoreReader} from '../../js/ccg-c64/arena/view/future-local-score.mjs';

import {createArenaSupabaseTransport} from '../../js/ccg-c64/arena/client/arena-supabase-transport.mjs';
import {aim,direction,tactics,aimedInput} from './paradroid-offline-input.mjs';
const game=process.argv[2];
const withdraw=process.argv[3]==='--withdraw';
const optOut=process.argv[3]==='--repeat-withdraw';
const repeat=optOut||process.argv[3]==='--repeat';
assert(!repeat||game==='paradroid','Repeat route requires Paradroid');
assert(repeat||process.argv[3]===undefined||process.argv[3]==='--session'||withdraw);
const sessionMode=process.argv[3]==='--session';
assert(['paradroid','aztec-challenge'].includes(game),'Choose paradroid or aztec-challenge');
const aztec=game==='aztec-challenge';
const title=aztec?'Aztec Challenge':'Paradroid';
const sha=aztec?'5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795':
 '996dce6db737481d2df473cc61247499cb19ce1c33597f4a01e3cf75314a18d8';
const read=path=>readFileSync(new URL('../../emulator/c64/'+path,import.meta.url));
function verified(path,size,digest){
 const bytes=read(path);
 assert.equal(bytes.length,size);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),digest);
 return new Uint8Array(bytes);
}
const media='media/cartridge-replacements/';
const catalog=JSON.parse(read(media+'active.json'));
assert.equal(catalog.ownerRedistributionAttested,true);
assert.deepEqual(catalog.games.filter(row=>row[1]===game+'.crt'),[[title,game+'.crt',65728,sha,19]]);
const m=new C64Machine();
m.loadROMs(Object.fromEntries(HOSTED_C64_ROMS.map(r=>[r.key,verified('firmware/'+r.file,r.bytes,r.sha256)])));
assert.equal(m.loadCartridge(verified(media+game+'.crt',65728,sha)).hwType,19);
m.joyPort1=m.joyPort2=255;

// The same fixture account regains consent before the delayed start reply.
// A controller must still discard that reply and wait for a fresh edge.
const id='11111111-1111-4111-8111-111111111111',name='Fixture Player';
let consent=true,controller,release,active=null,serial=0,best=null;
const calls=[],starts=[],boards=[],bests=[];
const deferred=new Promise(resolve=>{release=resolve;});
const turn=()=>new Promise(resolve=>setImmediate(resolve));
const win=Object.assign(new EventTarget(),{
 location:{origin:'https://www.cheekycommodoregamer.co.uk'},
 localStorage:{getItem:key=>key==='ccg.arena.participation.v1.'+id&&consent?'yes':'no'},
 ccgSupabase:{getClient:async()=>({auth:{getSession:async()=>({data:{session:{user:{id}}}})}})},
 ccgCommunityAuth:{getProfile:()=>({id,display_name:name})}
});
// The optional session replay uses the actual transport with a local-only RPC stub.
const sid='22222222-2222-4222-8222-222222222222',other='33333333-3333-4333-8333-333333333333';
const source='https://lcslgxpgmttaexsorxik.supabase.co';
function fixture(session_id=sid,revision=0){
 const data={sub:id,session_id,revision,role:'authenticated',aud:'authenticated',iss:source+'/auth/v1',exp:Math.floor(Date.now()/1000)+600};
 return {user:{id},access_token:'e30.'+Buffer.from(JSON.stringify(data)).toString('base64url')+'.fixture'};
}
let current=fixture(),pause=null;
const notify=event=>win.dispatchEvent(new CustomEvent('ccg:auth-changed',{detail:{event,session:current}}));
if(sessionMode||withdraw||repeat)Object.assign(win,{
 CCG_SUPABASE_URL:source,CCG_SUPABASE_ANON_KEY:'sb_publishable_fixture',
 ccgSupabase:{getClient:async()=>({auth:{getSession:async()=>{
  if(!pause)return {data:{session:current}};
  const pending=pause;pause=null;return pending.promise;
 }}})}
});
const wire=[],cancelled=[];
const attemptId=n=>n===1?'44444444-4444-4444-8444-444444444444':'55555555-5555-4555-8555-555555555555';
let issued=0;
// Record only non-sensitive checks. RPC errors are caught inside the transport,
// so assert the complete trace outside fetchImpl, including failed validation.
const reads=[],validated=[],accepted=[];
function localParadroidRPC(url,init,body){
 const key='c64-paradroid',auth=init.headers.Authorization;
 const point=best===null?null:{score:best,achievedAt:'2026-12-27T00:00:00Z'};
 validated.push(body.p_game_key===key&&init.method==='POST'&&init.credentials==='omit');
 if(url.endsWith('/ccg_arena_top5_board')){
  validated.push(auth===undefined&&body.p_limit===10);
  reads.push(['board',best]);return point?[{...point,displayName:name}]:[];
 }
 validated.push(auth==='Bearer '+current.access_token);
 if(url.endsWith('/ccg_arena_top5_personal_best')){
  reads.push(['best',best]);return point;
 }
 const r=body.p_request;
 validated.push(url.endsWith('/ccg_arena_top5_attempt'));
 wire.push(r.action);
 if(r.action==='start'){
  validated.push(active===null&&r.publishName===name&&r.gameKey===key&&r.mediaSha256===sha&&Object.keys(r).length===8);
  active=++issued;
  return {...receipt('started'),attemptId:attemptId(active),nonce:String(active).repeat(64),
   expiresAt:new Date(Date.now()+600000).toISOString()};
 }
 validated.push(active!==null&&r.attemptId===attemptId(active)&&r.nonce===String(active).repeat(64));
 const ticket=active;active=null;
 if(r.action==='cancel'){
  validated.push(!('score' in r));cancelled.push(ticket);
  return {status:'cancelled',publicRankingUpdated:false};
 }
 validated.push(r.action==='finish'&&r.score===observed?.score&&observed?.terminalDisplayStable===true&&
  r.diagnostic?.stableGameOverFrames===25&&r.diagnostic?.score===r.score&&r.diagnostic?.mediaSha256===sha);
 accepted.push(r.score);
 const improves=best===null||r.score>best;
 if(improves)best=r.score;
 return {...receipt(improves?'recorded':'not-ranked'),attemptId:r.attemptId};
}
function sessionTransport(opts){
 return createArenaSupabaseTransport({...opts,fetchImpl:async(url,init)=>{
  const json=v=>new Response(JSON.stringify(v),{headers:{'Content-Type':'application/json'}});
  const body=JSON.parse(init.body);
  if(repeat)return json(localParadroidRPC(url,init,body));
  if(url.endsWith('/ccg_arena_top5_board'))return json([]);
  if(url.endsWith('/ccg_arena_top5_personal_best'))return json(null);
  const request=body.p_request;
  wire.push({action:request?.action,current:init.headers.Authorization==='Bearer '+current.access_token,
   name:request?.publishName===name,fields:Object.keys(request??{}).length});
  if(withdraw&&request?.action==='cancel'){
   cancelled.push(request.attemptId===attemptId(issued)&&request.nonce===String(issued).repeat(64)?issued:null);
   return json({status:'cancelled',publicRankingUpdated:false});
  }
  if(request?.action!=='start')return json(null);
  if(withdraw){
   const n=++issued;
   if(n===1)await deferred;
   return json({...receipt('started'),attemptId:attemptId(n),nonce:String(n).repeat(64),
    expiresAt:new Date(Date.now()+60000).toISOString()});
  }
  await deferred;
  return json({...receipt('started'),attemptId:'44444444-4444-4444-8444-444444444444',
   nonce:'a'.repeat(64),expiresAt:new Date(Date.now()+60000).toISOString()});
 }});
}
// Exercise the real cabinet and automatic entry panel with a minimal local DOM.
const panels=[];
function element(){
 const attrs=new Map();
 return Object.assign(new EventTarget(),{children:[],textContent:'',
  append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},
  setAttribute(k,v){attrs.set(k,v);},getAttribute:k=>attrs.get(k),removeAttribute:k=>attrs.delete(k),
  insertAdjacentElement(_where,el){panels.push(el);},remove(){this.removed=true;}});
}
const doc={createElement:element,defaultView:win,visibilityState:'hidden'};
const shows=text=>panels.some(panel=>panel.children.some(n=>n.textContent===text));
async function change(value){
 consent=value;
 win.dispatchEvent(new Event('focus'));
 await turn();
 assert(shows(value?'AUTOMATIC LEADERBOARDS: ON':'ENABLE AUTOMATIC LEADERBOARDS'));
}
const receipt=status=>({status,verification:'community-unverified',publicRankingUpdated:status==='recorded'});
function makeTransport(){
 let ticket=null;
 return {enabled:true,close(){},
  async start({publishName,consent}){
   assert.equal(publishName,name);assert.equal(consent,true);assert.equal(active,null);
   active=ticket=++serial;calls.push('start '+ticket);
   if(ticket===1)await deferred;
   return receipt('started');
  },
  async cancel(){
   assert(ticket&&ticket===active);calls.push('cancel '+ticket);active=null;return true;
  },
  async finish(final){
   assert(ticket&&ticket===active);assert.equal(final.stableFrames,25);
   calls.push('finish '+ticket);active=null;best=final.score;return receipt('recorded');
  },
  async status(){calls.push('unexpected status');return null;},
  async board(limit){if(best===null)return [];calls.push('board '+limit);return [{displayName:name,score:best}];},
  async personalBest(){if(best===null)return null;calls.push('best');return {score:best,achievedAt:'2026-12-27T00:00:00Z'};}
 };
}
const create=aztec?createAztecNativeControllerCandidate:createParadroidNativeController;
const mount=aztec?mountAztecRankedCabinetCandidate:mountParadroidRankedCabinet;
const board=element(),phoneBoard=element(),lowerBoard=element();
const cabinet=mount({doc,stage:element(),board,phoneBoard,lowerBoard,mediaVerified:true,
 ...(aztec?{freshMachine:true,aztecAdmission:true,getMachine:()=>m}:{}),
 makeTransport:sessionMode||withdraw||repeat?sessionTransport:makeTransport,makeController:opts=>{
  controller=create({...opts,
   onStartStatus:s=>{starts.push(s);opts.onStartStatus(s);},
   onStatus:s=>{if(s.personalBest!==undefined)bests.push(s.personalBest);opts.onStatus(s);},
   onBoard:rows=>{if(rows?.length)boards.push(rows[0].score);opts.onBoard(rows);}});
  return controller;
 }});
assert(cabinet&&controller);
const reader=createLocalScoreReader(game),local=aztec?createAztecLocalAttempt():null;
let frame=0,observed=null,final=null;
function tick(byte=255){
 frame++;
 if(aztec&&(frame===950||frame===958))m.cia1.setKey(...KEY_MAP.F1,frame===950);
 m.joyPort2=cabinet.filterNativeFire(byte);
 const delivered=m.joyPort2;
 assert.equal(m.runFrame(),true);
 const v=m.vic2.regs;
 const sample={ram:m.mem.ram,screenBase:(m.cia2.vicBank+((v[24]>>>4)&15)*1024)&65535,
  vic:{d011:v[17],d016:v[22],d018:v[24]},ran:true};
 observed=reader.observe(sample);
 final=local?.observe(sample,observed);
 cabinet.observe({...sample,observation:observed,firstFailure:final,meta:{ran:true,mask:255^delivered}});
 return delivered;
}
async function replaySessions(){
 // Lose the original session before the first lookup completes, with no event yet.
 const stale=pause=Promise.withResolvers();
 assert.equal(tick(239),255);await turn();assert.equal(pause,null);
 stale.resolve({data:{session:fixture(other)}});await turn();
 assert.deepEqual(wire,[]);assert.equal(starts.at(-1),'not-ready');
 assert.equal(tick(239),255);assert.equal(tick(),255);assert(controller.canArm);
 // A new edge is allowed to proceed through rotation within the original session.
 const valid=pause=Promise.withResolvers();
 assert.equal(tick(239),255);await turn();assert.equal(pause,null);
 current=fixture(sid,1);notify('TOKEN_REFRESHED');notify('SIGNED_IN');await turn();
 for(let i=0;i<12;i++)assert.equal(tick(239),255);
 assert.deepEqual(wire,[]);
 valid.resolve({data:{session:current}});await turn();
 const expected=[{action:'start',current:true,name:true,fields:8}];
 assert.deepEqual(wire,expected);
 current=fixture(sid,2);notify('TOKEN_REFRESHED');await turn();
 for(let i=0;i<12;i++)assert.equal(tick(239),255);
 release();await turn();assert.equal(controller.observerPhase,'armed');
 for(let i=0;i<8;i++)assert.equal(tick(),239);
 if(aztec){
  for(let i=0;i<60;i++)tick();
  if(controller.observerPhase==='armed')for(let i=0;i<60;i++)tick(239);
 }
 while(frame<1700&&controller.observerPhase==='armed')tick();
 assert.equal(controller.observerPhase,'running');assert.equal(controller.phase,'running');
 const firstRunning=frame;
 current=fixture(sid,3);notify('SIGNED_IN');await turn();
 assert.equal(controller.phase,'running');
 // Same member, new sign-in. Neither finish nor cancel may use its token.
 current=fixture(other);notify('TOKEN_REFRESHED');await turn();
 assert.equal(controller.phase,'idle');assert(!shows('AUTOMATIC SCORE ACTIVE'));
 for(let i=0;i<100;i++)tick();
 await turn();assert.deepEqual(wire,expected);assert.deepEqual(boards,[]);assert.deepEqual(bests,[]);
 assert.equal(starts.filter(v=>v==='ranked-started').length,1);
 console.log(JSON.stringify({game,frame,firstRunning,starts,wire,afterReplacement:controller.phase,network:false}));
}
async function replayWithdrawal(){
 const actions=()=>wire.map(r=>r.action);
 assert.equal(tick(239),255);await turn();assert.deepEqual(actions(),['start']);
 // No focus or storage event. A late positive reply must release no input.
 consent=false;
 for(let i=0;i<12;i++)assert.equal(tick(),255);
 release();await turn();
 assert.deepEqual(actions(),['start','cancel']);assert.deepEqual(cancelled,[1]);
 assert(shows('ENABLE AUTOMATIC LEADERBOARDS'));
 assert(!starts.includes('ranked-started'));
 for(let i=0;i<30;i++)assert.equal(tick(),255);
 assert(controller.canArm);await change(true);assert.equal(controller.canArm,true);
 assert.deepEqual(actions(),['start','cancel']);
 assert.equal(cabinet.filterNativeFire(239),255);await turn();
 assert.equal(controller.observerPhase,'armed');
 for(let i=0;i<8;i++)assert.equal(tick(),239);
 if(aztec){
  for(let i=0;i<60;i++)tick();
  if(controller.observerPhase==='armed')for(let i=0;i<60;i++)tick(239);
 }
 while(frame<1700&&controller.observerPhase==='armed')tick();
 assert.equal(controller.observerPhase,'running');
 const firstRunning=frame;
 assert.equal(starts.filter(v=>v==='ranked-started').length,1);
 assert.deepEqual(actions(),['start','cancel','start']);
 consent=false;
 if(aztec){
  while(frame<2200&&!final)tick();
  assert(final?.score>0&&final.stableFrames===25&&final.eligibleForSubmission===false);
  await turn();assert(shows('ENABLE AUTOMATIC LEADERBOARDS'));
 }else{
  assert.equal(observed.score,0);
  for(let i=0;i<50;i++)tick();
  // The second Paradroid attempt is still active. End it via ordinary focus.
  await change(false);
 }
 assert.deepEqual(actions(),['start','cancel','start','cancel']);
 assert.deepEqual(cancelled,[1,2]);assert(wire.every(r=>r.current));
 assert.deepEqual(boards,[]);assert.deepEqual(bests,[]);
 console.log(JSON.stringify({game,frame,firstRunning,firstFinal:final?.score,starts,actions:actions(),cancelled,network:false}));
}
// Same physical route as qualify-paradroid-positive, now through the mounted
// cabinet, participation checks and transport. No emulator or observer resets.
async function replayParadroid(){
 const tactic=tactics[0],events=[];
 const step=mask=>assert.equal(tick(255^mask),255^mask,'unexpected joystick input at '+frame);
 async function admit(n){
  assert(controller.canArm);
  assert.equal(cabinet.filterNativeFire(239),255);
  await turn();
  assert.equal(controller.observerPhase,'armed');
  assert.equal(active,n);assert.equal(issued,n);
 }
 async function rotate(n){
  current=fixture(sid,n);notify('TOKEN_REFRESHED');notify('SIGNED_IN');await turn();
  assert.equal(controller.phase,'running');
 }
 async function terminal(n){
  const score=observed.score;
  assert.equal(observed.stableFrames,25);
  assert.equal(observed.terminalDisplayStable,true);
  assert(score>0);
  await turn();
  events.push({n,frame,score,phase:controller.phase});
  console.log(JSON.stringify({events,wire,reads,boards,bests,cancelled}));
  assert(shows('GAME OVER · '+score+' POINTS'));
  assert.equal(active,null);assert(validated.every(Boolean));
  if(optOut&&n===1){
   assert.deepEqual(wire,['start','cancel']);assert.deepEqual(cancelled,[1]);
   assert(shows('ENABLE AUTOMATIC LEADERBOARDS'));
   assert.equal(cabinet.scoreNote(observed),null);
   assert.equal(best,null);assert.deepEqual(accepted,[]);
  }else{
   assert.equal(controller.observerPhase,'completed');
   assert.equal(cabinet.scoreNote(observed),'SCORE ACCEPTED');
   assert.equal(best,score);assert.equal(accepted.at(-1),score);
   assert(shows('PERSONAL BEST · '+score+' POINTS'));
   for(const surface of [board,phoneBoard,lowerBoard]){
    const rows=surface.children[1].children;
    assert.equal(rows.length,10);assert.equal(rows[0].children[1].textContent,String(score));
   }
  }
  assert.deepEqual(boards,accepted);assert.deepEqual(bests,accepted);
  for(const read of ['board','best'])
   assert.deepEqual(reads.filter(([k,v])=>k===read&&v!==null).map(([,v])=>v),accepted);
 }
 await admit(1);
 let mask=0,positive=false;
 while(frame<18000){
  const next=frame+1;
  mask=next<958?16:next<tactic.start||positive?0:aimedInput(m,tactic,next,mask);
  step(mask);
  if(frame===1000){
   assert.equal(controller.observerPhase,'running');assert.equal(observed.score,0);
   assert.equal(controller.displayBoundary,'game-on');
  }
  if(!positive&&observed?.kind==='displayed'&&observed.score>0&&observed.stableFrames===25){
   assert.equal(cabinet.scoreNote(observed),'AUTOMATIC SCORING ACTIVE');
   positive=true;await rotate(1);
   // No event announces this change. The finish must check the stored choice.
   if(optOut)consent=false;
  }
  if(observed?.terminalDisplayStable)break;
 }
 assert(positive);await terminal(1);
 if(optOut)await change(true);
 for(let i=0;i<100;i++)step(0);
 let until=0,secondZero=null;
 for(let i=1;i<=4800;i++){
  if(issued===1&&controller.canArm){
   assert.equal(cabinet.isReceiptFinal(observed),false);
   await admit(2);until=i+8;
  }else if(issued===1&&[1,300,600,900,1200].includes(i))until=i+8;
  step(i<until?16:0);
  if(controller.observerPhase==='running'){
   assert.equal(issued,2);assert.equal(observed.score,0);
   assert.equal(controller.displayBoundary,'game-on');
   assert.equal(cabinet.scoreNote(observed),'AUTOMATIC SCORING ACTIVE');
   secondZero=frame;until=Math.max(0,until-i-1);break;
  }
 }
 assert(secondZero,'fresh GAME ON required');
 const previous=accepted.slice();
 let scoring=false,elapsed=0;
 mask=0;
 for(let offset=0;offset<3000;offset++){
  mask=offset<until?16:offset<330?0:scoring?tactic.patrol[Math.floor(offset/90)%tactic.patrol.length]:aimedInput(m,tactic,tactic.start+offset-330,mask);
  step(mask);
  if(observed?.score>0)scoring=true;
  assert(!observed?.terminalDisplayStable);
  if(observed?.kind==='displayed'&&observed.score>0&&observed.stableFrames===25){
   await rotate(2);
   assert.deepEqual(boards,previous);assert.deepEqual(bests,previous);
   assert.equal(best,previous.at(-1)??null);
   for(elapsed=1;elapsed<=12000;elapsed++){
    const target=elapsed%30===1?aim(m):null;
    if(target)mask=direction(target.dx,target.dy);
    else if(elapsed%30===0)mask=0;
    step(mask);
    if(observed?.terminalDisplayStable)break;
   }
   break;
  }
 }
 assert(elapsed>0&&elapsed<=12000);await terminal(2);
 assert.deepEqual(events.map(e=>[e.frame,e.score]).slice(0,1),[[5004,50]]);
 assert.equal(events[1].score,75);
 assert.deepEqual(wire,['start',optOut?'cancel':'finish','start','finish']);
 assert.deepEqual(cancelled,optOut?[1]:[]);
 assert.deepEqual(accepted,optOut?[75]:[50,75]);
 assert.equal(starts.filter(v=>v==='ranked-started').length,2);
 console.log(JSON.stringify({game,optOut,secondZero,events,wire,accepted,network:false}));
}
async function replay(){
 await turn();assert(shows('AUTOMATIC LEADERBOARDS: ON'));
 while(frame<(aztec?999:949))assert.equal(tick(),255);
 assert(controller.canArm,'expected original ready screen');
 if(repeat)return replayParadroid();
 if(withdraw)return replayWithdrawal();
 if(sessionMode)return replaySessions();
 assert.equal(tick(239),255);assert.deepEqual(calls,['start 1']);
 await change(false);await change(true);
 for(let i=0;i<25;i++)assert.equal(tick(239),255,'held FIRE escaped');
 assert(controller.canArm,'ready screen lost before reply');
 release();await turn();
 assert.deepEqual(calls,['start 1','cancel 1']);
 assert.equal(tick(239),255);assert.equal(tick(),255);
 assert.equal(starts.includes('ranked-started'),false);
 assert.equal(cabinet.filterNativeFire(239),255);
 await turn();
 assert.equal(controller.observerPhase,'armed');
 for(let i=0;i<8;i++)assert.equal(tick(),239,'fresh start pulse');
 if(aztec){
  // An eight-frame pulse on the original ready card may leave it unchanged.
  // A deliberate second press is physical input, never an automatic retry.
  for(let i=0;i<60;i++)assert.equal(tick(),255);
  assert.equal(controller.observerPhase,'armed');
  assert.equal(observed?.kind,'scorecard');
  assert(shows('HOLD FIRE TO START THE GAME'));assert(!shows('AUTOMATIC SCORE ACTIVE'));
  assert.deepEqual(calls,['start 1','cancel 1','start 2']);
  for(let i=0;i<60;i++)assert.equal(tick(239),239);
 }else assert.equal(tick(),255);
 while(frame<1700&&controller.observerPhase==='armed')tick();
 assert.equal(controller.observerPhase,'running');
 const firstRunning=frame;
 if(aztec){
  assert(shows('AUTOMATIC SCORE ACTIVE'));assert(!shows('HOLD FIRE TO START THE GAME'));
  while(frame<2100&&!final)tick();
  await turn();
  assert(final&&final.score>0&&final.stableFrames===25);
  assert.equal(final.eligibleForSubmission,false);
  assert.equal(best,final.score);
  assert.deepEqual(calls,['start 1','cancel 1','start 2','finish 2','board 10','best']);
  assert.deepEqual(boards,[best]);assert.deepEqual(bests,[best]);
  assert(shows('SCORE ACCEPTED'));assert(shows('PERSONAL BEST · '+best+' POINTS'));
  for(const surface of [board,phoneBoard,lowerBoard]){
   assert.equal(surface.children[1].children.length,10);
   assert.equal(surface.children[1].children[0].children[1].textContent,String(best));
  }
  const first=final;
  for(let i=0;i<600;i++){assert.equal(tick(i>=160&&i<280?239:255),i>=160&&i<280?239:255);assert.equal(final,first);}
  assert.equal(controller.canArm,false);
  assert(observed?.players?.[0]?.score>best,'native continuation must advance beyond retained final');
 }else{
  assert.equal(observed?.score,0);
  await change(false);await change(true);
  for(let i=0;i<90;i++)assert.equal(tick(),255);
  assert.equal(controller.canArm,false);
  assert.deepEqual(calls,['start 1','cancel 1','start 2','cancel 2']);
  assert.equal(best,null);assert.deepEqual(boards,[]);assert.deepEqual(bests,[]);
 }
 await turn();
 assert.equal(active,null);assert.equal(serial,2);
 assert.equal(starts.filter(s=>s==='ranked-started').length,1);
 console.log(JSON.stringify({game,frame,firstRunning,calls,firstFinal:final?.score,continuation:observed?.players?.[0]?.score,network:false}));
}
try{await replay();}finally{release();cabinet.dispose();}
