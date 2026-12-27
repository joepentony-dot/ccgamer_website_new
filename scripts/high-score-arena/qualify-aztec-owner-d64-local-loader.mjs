#!/usr/bin/env node
// Local/native qualification of the actual browser app's loader and RESET.
// No supplied game/ROM bytes, real credentials or network calls are exported.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,webcrypto} from 'node:crypto';
import {resolve} from 'node:path';
import {createContext,runInContext} from 'node:vm';
import {C64Machine} from '../../js/ccg-c64/core/machine.js';
import {D64,d64Variant} from '../../js/ccg-c64/core/media/d64.js';
import {createLocalDiskBootController,isLocalDirectoryBootCandidate} from '../../js/ccg-c64/core/media/local-disk-boot.mjs';
import {HOSTED_C64_ROMS} from '../../js/ccg-c64/hosted-roms.js';
import {KEY_MAP} from '../../js/ccg-c64/core/cia.js';
import {mountFutureCabinet} from '../../js/ccg-c64/arena/view/future-cabinet.mjs';
import {readAztecLocalScore} from '../../js/ccg-c64/arena/view/future-local-score.mjs';
import {createAztecFirstGauntletBoundary} from '../../js/ccg-c64/arena/games/aztec-challenge/first-gauntlet-boundary.mjs';
const digest='f9157e8ddcf63f01c0266ee7ca80a4efa6b481ec08896c7271a2ae1aa69c0e94';
const path=process.argv[2];assert(path,'Provide the locally held accepted D64 path');
const bytes=new Uint8Array(readFileSync(path)),hash=b=>createHash('sha256').update(b).digest('hex');
assert.equal(hash(bytes),digest);
const root=resolve(import.meta.dirname,'../..'),roms={};
for(const spec of HOSTED_C64_ROMS){const b=new Uint8Array(readFileSync(resolve(root,'emulator/c64/firmware',spec.file)));assert.equal(hash(b),spec.sha256);roms[spec.key]=b;}
const m=new C64Machine();m.loadROMs(roms);
const app=readFileSync(resolve(root,'js/ccg-c64/app.js'),'utf8');
function slice(start,end){const a=app.indexOf(start),b=app.indexOf(end,a);assert(a>=0&&b>a);return app.slice(a,b);}
const boot=createLocalDiskBootController({subtle:webcrypto.subtle});
let resetCabinetRequests=0;
const ctx=createContext({ Uint8Array, D64,d64Variant,isG64:()=>false, isLocalDirectoryBootCandidate,localDiskBoot:boot,
 machine:m,running:true,paused:false,warpLoadActive:false,automaticWarpActive:false,automaticWarpFramesRemaining:0,
 autoStartSteps:null,autoStartTypeRest:'',autoStartSawBusy:false,autoStartBudget:0,autoWarpFrameCount:0,autoWarpPostRunStart:null,
 autoWarpLastActivity:0,autoWarpObservedLoads:0,autoWarpLoadEvents:0,autoWarpTrackedMachine:null,autoWarpPreviousLoadTrap:null,
 AUTO_WARP_POST_RUN_MIN_FRAMES:300,AUTO_WARP_POST_RUN_QUIET_FRAMES:125,AUTO_WARP_POST_RUN_MAX_FRAMES:12000,
 arenaPreviewGeneration:0, SUPPORTED_MEDIA_TYPES:new Set(['d64']),mediaTypeFromName:()=> 'd64',mountedDisk:null,mountedDiskKey:null,
 mountedCartridge:null,mountedTape:null,diskSideCache:new Map(),cloneMedia:media=>({...media,bytes:media.bytes.slice()}),
 driveMode:'fast',localStorage:{setItem(){}},vault:{getBytes:()=>null,snapshot:()=>({})},machineState:{},stageNote:{},diskSlotStatus:{},
 sessionForMedia:()=>({gameKey:'local:qualification'}),currentSessionGame:{gameKey:'local:qualification'},
 updateMediaControls(){},updateOnlineDiskUi(){},screen:{focus(){}},setWarpLoad(value){ctx.warpLoadActive=!!value;},
 clearArenaPreview(){ctx.arenaPreviewGeneration++;},mountVerifiedLocalDiskPreview(){resetCabinetRequests++;},resetAudioForMachine(){},setAudioPaused(){},applyJoystickInput(){},setControlState(){},
 frameAccumulator:0,lastFrameTime:0,activeLibraryEntryId:null,onlineLibraryEntries:[],
 fetch(){throw Error('Network forbidden')},
});
runInContext(slice('function basicReady() {','// A fresh game must not inherit')+'\n'+slice('async function openMediaBytes(media) {','async function queueMedia(media,')+'\n'+slice('function resetMachine() {','function setWarpLoad(value) {')+'\nglobalThis.open=openMediaBytes;globalThis.service=serviceAutoStart;globalThis.reset=resetMachine;',ctx);
const input={name:'owner-local.d64',type:'d64',bytes,freshBoot:true,sourceKey:null,gameKey:null};
assert.equal(await ctx.open(input),true);assert.equal(ctx.autoStartSteps[1].type,'LOAD"-AZTEC CHALLENGE",8,1\r');
const disk=m.currentD64;assert(disk.writeProtected);
async function makeCabinet(appMount=null){
 const panels=[],siblings=[],attrs=new Map();
 const node=()=>({children:[],textContent:'',append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},remove(){this.removed=true;},setAttribute(){}});
 const toggle={setAttribute(){},addEventListener(){},removeEventListener(){}};
 const forbidden=()=>{throw Error('Network or scoring access forbidden');};
 const doc={createElement:node,defaultView:{location:{origin:'https://www.cheekycommodoregamer.co.uk',search:'?arena-pilot=1'},CCG_ARENA_TOP5_ENABLED:true,CCG_ARENA_TOP5_AZTEC_PILOT_ENABLED:true,matchMedia:()=>({matches:true}),get ccgSupabase(){return forbidden();}}};
 const stage={ownerDocument:doc,append(...items){panels.push(...items);},insertAdjacentElement(_where,item){siblings.push(item);},hasAttribute:k=>attrs.has(k),getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),closest:()=>({classList:{contains:()=>true},querySelector:()=>toggle})};
 const mount=(options,load=async()=>({remove(){}}))=>mountFutureCabinet({...options,subtle:webcrypto.subtle,load,aztecRankedEnabled:true,aztecFreshMachine:true,aztecPilotEnabled:true,loadPilot:forbidden,loadAztecRanked:forbidden});
 const c=appMount?await appMount(stage,mount):await mount({localDisk:true,entry:null,bytes,stage,isCurrent:()=>boot.canRestart(m,ctx.currentSessionGame.gameKey),getMachine:()=>m});
 assert(c);assert.equal(c.filterNativeFire,null);
 for(const b of [panels[1],panels[2].children[4],siblings[0]]){assert.equal(b.children[1].children.length,10);assert.equal(b.children[2].textContent,'LOCAL DISK · SCORING CLOSED');}
 return {c,panels,siblings};
}
async function run(label,priorScore=null){
 const {c,panels,siblings}=await makeCabinet();
 const [panel,board,phone]=panels;
 const observer=createAztecFirstGauntletBoundary({localDiagnosticMediaSha256:digest});
 let observing=false,card=null,live=null,fifth=null,final=null,continued=null,increased=false;
 // Identical queue service in the browser, bounded four-frame warp batches;
 // after warp ends every PAL frame is ordinary 1x input/observation.
 for(let frame=1;frame<=3500;frame++){
  if(frame===1100||frame===1108)m.cia1.setKey(...KEY_MAP.F1,frame===1100);
  const fire=[[1250,1350],[2050,2150],[2850,2950]].some(([a,b])=>frame>=a&&frame<b);
  m.joyPort1=255;m.joyPort2=fire?239:255;assert.equal(m.runFrame(),true);
  if(ctx.autoStartSteps){ctx.autoWarpFrameCount++;if(frame%4===0)ctx.service();}
  const ram=m.mem.ram,v=m.vic2.regs,screenBase=(m.cia2.vicBank+((v[24]>>>4)*1024))&65535;
  const sample={ram,screenBase,vic:{d011:v[17],d016:v[22],d018:v[24]},ran:true,frame};
  c.observe(ram,{ran:true});
  const seen=readAztecLocalScore(ram,screenBase,sample.vic);
  if(seen?.kind==='scorecard'&&seen.selectedPlayers===1&&seen.players[0].score===0){card??=frame;observing=true;}
  if(!observing)continue;
  if(seen?.kind==='live-ram'&&seen.selectedPlayers===1){live??=frame;if(final&&frame>final.frame)continued??=frame;}
  if(!final&&ram[8]===1&&ram[3]===0x31&&ram[2]===5)fifth??=frame;
  observer.observe(sample);
  if(!final&&observer.final)final=observer.final;
  if(priorScore!==null&&!final){
   assert.notEqual(panel.children[0].textContent,'FIRST FINAL SCORE');
   assert.notEqual(phone.children[1].textContent,'FIRST FINAL SCORE');
   assert.notEqual(panel.children[1].textContent,priorScore.toLocaleString('en-GB'));
   assert.notEqual(phone.children[2].textContent,priorScore.toLocaleString('en-GB'));
  }
  if(final){
   assert.equal(observer.final,final);if(seen?.players?.[0]?.score>final.score)increased=true;
   assert.equal(panel.children[0].textContent,'FIRST FINAL SCORE');assert.equal(panel.children[1].textContent,final.score.toLocaleString('en-GB'));
   assert.equal(phone.children[1].textContent,'FIRST FINAL SCORE');assert.equal(phone.children[2].textContent,panel.children[1].textContent);
   assert.equal(panel.children[2].textContent,'FIRST FINAL · '+panel.children[1].textContent+' · NOT SUBMITTED');
  }
 }
 const summary={label,card,live,fifth,score:final?.score,finalFrame:final?.frame??null,stable:final?.stableFrames??null,continued,increased,phase:observer.phase,localCabinetRetained:true,warpStopped:!ctx.autoStartSteps&&!ctx.warpLoadActive,sourceUnchanged:hash(disk.img)===digest,eligibleForLeaderboard:false,network:false};
 console.log(JSON.stringify(summary));
 assert(card&&live&&fifth&&final&&continued&&increased, 'Expected a first final and later local continuation');
 assert.equal(final.stableFrames,25);assert.equal(final.verified,false);assert.equal(final.eligibleForSubmission,false);
 assert(summary.warpStopped&&summary.sourceUnchanged);assert.equal(disk.dirty,false);
 c.dispose();assert(panel.removed&&board.removed&&phone.removed&&siblings[0].removed);
 return {...summary,label:undefined};
}
// Explicit offline replay of recorded native stage-clear input. The fixture
// contains joystick commands only, with the exact local disk and ROM pins.
async function runGauntlet(holdFrames,stairsMode=null,templeMode=null){
 const stairsFinal=stairsMode==='final',stairsClear=stairsMode==='clear';
 assert(stairsMode===null||stairsFinal||stairsClear);
 const templeFinal=templeMode==='final';assert(templeMode===null||(stairsClear&&templeFinal));
 const fixtureBytes=readFileSync(resolve(root,'tests/fixtures/aztec-owner-d64-gauntlet-native-input.json'));
 assert.equal(hash(fixtureBytes),'069e4f46c3ac41379a1cfe8bbf0e108462dbd7a9480b943ec20ccb7927958e93');
 const fixture=JSON.parse(fixtureBytes);assert.equal(fixture.mediaSha256,digest);
 const route=fixture.routes.find(r=>r.holdFrames===holdFrames);assert(route,'Select hold 24 or 30');
 const {expected}=fixture;assert.equal(route.inputs.length,37);
 let stairs=null,temple=null,events=route.inputs;
 if(stairsMode){
  const stairsBytes=readFileSync(resolve(root,'tests/fixtures/aztec-owner-d64-stairs-'+stairsMode+'-native-input.json'));
  assert.equal(hash(stairsBytes),stairsFinal?'54b74c9b3f778ff26ea475e3b7aa8bb02da9d43e874aa5cae620a3c143f01ccd':'5fa94295a0ac8a6decbd4d118b46e71245ae31859def66e707c5841edd073d54');
  stairs=JSON.parse(stairsBytes);assert.equal(stairs.mediaSha256,digest);
  assert.equal(stairs.gauntletFixtureSha256,hash(fixtureBytes));assert.equal(holdFrames,24);
  if(stairsFinal)assert.equal(stairs.offset,expected.frame-7005);
  events=events.concat(stairs.inputs);
  for(const [i,event] of stairs.inputs.entries()){
   assert(Number.isSafeInteger(event.frame)&&event.frame>expected.frame&&event.frame<=stairs.expected.endFrame);
   assert([0,1,2,4,8,16].includes(event.mask));if(i)assert(event.frame>stairs.inputs[i-1].frame);
  }
  assert.equal(events.at(-1).mask,0);
 }
 if(templeFinal){
  const raw=readFileSync(resolve(root,'tests/fixtures/aztec-owner-d64-temple-final-native-input.json'));
  assert.equal(hash(raw),'c9f85116fbe31ac2d8ffaf20caded6330b016da62017a65879b8a17c74504bd9');
  temple=JSON.parse(raw);assert.equal(temple.mediaSha256,digest);
  assert.equal(temple.stairsClearFixtureSha256,'5fa94295a0ac8a6decbd4d118b46e71245ae31859def66e707c5841edd073d54');
  for(const [i,event] of temple.inputs.entries()){
   assert(Number.isSafeInteger(event.frame)&&event.frame>stairs.expected.endFrame&&event.frame<=temple.expected.endFrame);
   assert([0,1,2,4,8,16].includes(event.mask));if(i)assert(event.frame>temple.inputs[i-1].frame);
  }
  events=events.concat(temple.inputs);assert.equal(events.at(-1).mask,0);
 }
 const finalExpected=templeFinal?temple.expected:stairsFinal?stairs.expected:null;

 for(const [i,event] of route.inputs.entries()){
  assert(Number.isSafeInteger(event.frame)&&event.frame>=1&&event.frame<=expected.frame);
  assert([0,1,2,16].includes(event.mask));if(i)assert(event.frame>route.inputs[i-1].frame);
 }
 assert.deepEqual(route.inputs[0],{frame:1,mask:0});assert.equal(route.inputs.at(-1).mask,0);
 const {c,panels,siblings}=await makeCabinet(),[panel,board,phone]=panels;
 const observer=createAztecFirstGauntletBoundary({localDiagnosticMediaSha256:digest});
 let card=null,live=null,cursor=0,mask=0,maximumLosses=0,stairsLive=null,fifth=null,firstFinal=null,continued=null,terminalRam=null,stairsCard=null,stairsMaximumLosses=0,templeLive=null,templeFifth=null;
 for(let frame=1;frame<=(temple?.expected.endFrame??stairs?.expected.endFrame??expected.frame);frame++){
  if(frame===1100||frame===1108)m.cia1.setKey(...KEY_MAP.F1,frame===1100);
  if(events[cursor]?.frame===frame)mask=events[cursor++].mask;
  m.joyPort1=255;m.joyPort2=255^mask;assert(m.runFrame());
  if(ctx.autoStartSteps){ctx.autoWarpFrameCount++;if(frame%4===0)ctx.service();}
  const ram=m.mem.ram,v=m.vic2.regs,screenBase=(m.cia2.vicBank+((v[24]>>>4)*1024))&65535;
  const sample={ram,screenBase,vic:{d011:v[17],d016:v[22],d018:v[24]},ran:true,frame};
  c.observe(ram,{ran:true});
  const seen=readAztecLocalScore(ram,screenBase,sample.vic);
  if(seen?.kind==='scorecard'&&seen.selectedPlayers===1&&seen.players[0].score===0)card??=frame;
  if(card===null)continue;
  if(seen?.kind==='live-ram'){
   live??=frame;
   if(frame<=expected.frame)maximumLosses=Math.max(maximumLosses,ram[2]);
   if(ram[3]===0x32){stairsLive??=frame;stairsMaximumLosses=Math.max(stairsMaximumLosses,ram[2]);if(stairsFinal&&firstFinal&&frame>firstFinal.frame)continued??=frame;}
   if(templeFinal&&ram[3]===0x33){templeLive??=frame;if(firstFinal&&frame>firstFinal.frame)continued??=frame;}
  }
  if(stairsClear&&seen?.kind==='scorecard'&&seen.selectedPlayers===1&&seen.players[0].level===3)stairsCard??=frame;
  if(stairs&&ram[8]===1&&ram[3]===0x32&&ram[2]===5)fifth??=frame;
  if(templeFinal&&ram[8]===1&&ram[3]===0x33&&ram[2]===5)templeFifth??=frame;
  observer.observe(sample);
  assert.notEqual(observer.phase,'invalid');
  if(!firstFinal&&observer.final){firstFinal=observer.final;terminalRam=hash(ram);}
  if(!finalExpected||frame<finalExpected.finalFrame){
   assert.equal(observer.final,null);assert.notEqual(panel.children[0].textContent,'FIRST FINAL SCORE');
  }else{
   assert.equal(observer.final,firstFinal);assert.equal(firstFinal?.score,finalExpected.score);
   assert.equal(firstFinal?.frame,finalExpected.finalFrame);
   assert.equal(panel.children[0].textContent,'FIRST FINAL SCORE');
   assert.equal(panel.children[1].textContent,firstFinal.score.toLocaleString('en-GB'));
   assert.equal(phone.children[1].textContent,'FIRST FINAL SCORE');
   assert.equal(phone.children[2].textContent,panel.children[1].textContent);
   assert.equal(panel.children[2].textContent,'FIRST FINAL · '+panel.children[1].textContent+' · NOT SUBMITTED');
  }
 }
 const clear=observer.stageClear;
 assert.deepEqual({firstCard:card,firstLive:live,frame:clear?.frame,level:clear?.level,phase:clear?.phase,score:clear?.score,deaths:clear?.deaths,stableFrames:clear?.stableFrames},expected);
 assert.equal(observer.phase,finalExpected?'completed':stairsClear?'stairs-cleared':'stage-cleared');assert.equal(maximumLosses,0);assert.equal(cursor,events.length);
 assert.equal(clear.verified,false);assert.equal(clear.eligibleForSubmission,false);
 let display=clear;
 if(stairsClear){
  const evidence=observer.stairsClear,e=stairs.expected;
  assert.deepEqual({live:stairsLive,firstCard:stairsCard,frame:evidence?.frame,level:evidence?.level,phase:evidence?.phase,score:evidence?.score,deaths:evidence?.deaths,stableFrames:evidence?.stableFrames,endFrame:e.endFrame},e);
  assert.equal(evidence.kind,'aztec-stairs-clear-evidence');assert.equal(evidence.verified,false);assert.equal(evidence.eligibleForSubmission,false);
  assert.equal(stairsMaximumLosses,e.deaths);assert.equal(fifth,null);
  display=evidence;
 }
 if(finalExpected){
  if(stairsFinal){assert.equal(stairsLive,stairs.expected.live);assert.equal(fifth,stairs.expected.fifth);}
  if(templeFinal){assert.equal(templeLive,temple.expected.live);assert.equal(templeFifth,temple.expected.fifth);assert.equal(continued,temple.expected.continued);}
  assert.equal(firstFinal?.kind,templeFinal?'aztec-third-challenge-evidence':'aztec-second-challenge-evidence');
  assert.equal(firstFinal?.stableFrames,finalExpected.stableFrames);
  assert.equal(firstFinal?.verified,false);assert.equal(firstFinal?.eligibleForSubmission,false);assert(continued,'Expected genuine local continuation after the first final');
 }else{
  assert.equal(firstFinal,null);
  assert.equal(panel.children[0].textContent,'LAST SCORECARD');assert.equal(panel.children[1].textContent,display.score.toLocaleString('en-GB'));assert.equal(panel.children[2].textContent,'LOCAL · NOT SUBMITTED');
  assert.equal(phone.children[1].textContent,'LAST SCORECARD');assert.equal(phone.children[2].textContent,panel.children[1].textContent);
 }
 for(const b of [board,phone.children[4],siblings[0]]){assert.equal(b.children[1].children.length,10);assert.equal(b.children[2].textContent,'LOCAL DISK · SCORING CLOSED');}
 assert(!ctx.autoStartSteps&&!ctx.warpLoadActive);assert.equal(hash(disk.img),digest);assert.equal(disk.dirty,false);
 console.log(JSON.stringify({holdFrames,card,live,maximumLosses,clear,...(stairsClear?{stairsLive,stairsCard,stairsMaximumLosses,stairsClear:observer.stairsClear}:{}),...(templeFinal?{templeLive,templeFifth}:{}),...(finalExpected?{firstFinal,continued,terminalRamSha256:terminalRam,...(stairsFinal?{stairsLive,fifth}:{})}:{}),ramSha256:hash(m.mem.ram),localCabinet:true,network:false,eligibleForLeaderboard:false}));
 c.dispose();assert(panel.removed&&board.removed&&phone.removed&&siblings[0].removed);
 return firstFinal;
}
function resetLocalDisk(){
 ctx.reset();
 assert.equal(resetCabinetRequests,1);
 assert.equal(m.currentD64,disk);
 assert.equal(ctx.autoStartSteps[1].type,'LOAD"-AZTEC CHALLENGE",8,1\r');
 assert(disk.writeProtected&&!disk.dirty);
 assert.equal(hash(disk.img),digest);
}
// Exercise the app's own visual-controller lifetime. Only the module loader,
// document and stylesheet are local fixtures. No machine state is restored.
async function resetBoundary({swap=false,overlap=false}={}){
 Object.assign(ctx,{activeArenaPreview:null,activeVisualArenaCabinet:null,console:{warn(...args){throw Error(args.join(' '));}}});
 runInContext(slice('function clearArenaPreview() {','async function mountSelectedArenaPreview('),ctx);
 const mountPreview=ctx.mountVerifiedLocalDiskPreview;
 let pending;
 ctx.mountVerifiedLocalDiskPreview=()=>pending=makeCabinet(async(stage,mount)=>{
  ctx.screenStage=stage;
  await mountPreview(async()=>({mountFutureCabinet:mount}));
  return ctx.activeVisualArenaCabinet;
 });
 // Start two RESET mounts on one stage. Let the first stylesheet
 // finish one frame before the second cabinet confirms its local final.
 let stale,releaseStyle,removed=0;
 if(overlap){
  const loading=Promise.withResolvers(),style=Promise.withResolvers();
  releaseStyle=()=>style.resolve({remove(){removed++;}});
  const normal=ctx.mountVerifiedLocalDiskPreview;
  pending=makeCabinet(async(stage,render)=>{
   ctx.screenStage=stage;
   let first;
   const slow=opts=>render(opts,()=>{loading.resolve();return style.promise;});
   ctx.mountVerifiedLocalDiskPreview=()=>first=mountPreview(async()=>({mountFutureCabinet:slow}));
   ctx.reset();
   await Promise.race([loading.promise,first.then(()=>{throw Error('first mount did not await styles');})]);
   stale=first;
   let fresh;
   ctx.mountVerifiedLocalDiskPreview=()=>fresh=mountPreview(async()=>({mountFutureCabinet:render}));
   ctx.reset();await fresh;
   ctx.mountVerifiedLocalDiskPreview=normal;
   return ctx.activeVisualArenaCabinet;
  });
 }else await ctx.mountVerifiedLocalDiskPreview();
 for(const stop of overlap?[1684]:swap?[1683]:[1683,1684]){
  const {c,panels,siblings}=await pending;
  const [panel,board,phone]=panels;
  const observer=createAztecFirstGauntletBoundary({localDiagnosticMediaSha256:digest});
  let confirmations=0,observing=false;
  for(let frame=1;frame<=stop;frame++){
   if(frame===1100||frame===1108)m.cia1.setKey(...KEY_MAP.F1,frame===1100);
   m.joyPort1=255;m.joyPort2=frame>=1250&&frame<1350?239:255;
   assert(m.runFrame());
   if(ctx.autoStartSteps){ctx.autoWarpFrameCount++;if(frame%4===0)ctx.service();}
   ctx.observeArenaPreviewFrame({ran:true});
   assert.equal(ctx.activeVisualArenaCabinet,c);
   const ram=m.mem.ram,v=m.vic2.regs,screenBase=(m.cia2.vicBank+((v[24]>>>4)*1024))&65535;
   const vic={d011:v[17],d016:v[22],d018:v[24]};
   const seen=readAztecLocalScore(ram,screenBase,vic);
   if(seen?.kind==='scorecard'&&seen.selectedPlayers===1&&seen.players[0].score===0)observing=true;
   if(observing)observer.observe({ram,screenBase,vic,ran:true,frame});
   if(observer.phase==='confirming'||observer.final)confirmations++;
   if(overlap&&frame===1683){
    assert.equal(confirmations,24);assert.equal(removed,0);
    releaseStyle();await stale;
    assert.equal(removed,1);assert.equal(ctx.activeVisualArenaCabinet,c);
    assert.equal(panels.length,3);assert.equal(siblings.length,1);
    assert(!panel.removed&&!board.removed&&!phone.removed&&!siblings[0].removed);
    assert(ctx.screenStage.hasAttribute('data-ccg-arena-frame'));
   }
   const confirmed=frame===1684;
   assert.equal(Boolean(observer.final),confirmed);
   assert.equal(panel.children[0].textContent==='FIRST FINAL SCORE',confirmed);
   assert.equal(phone.children[1].textContent==='FIRST FINAL SCORE',confirmed);
  }
  assert.equal(confirmations,stop===1683?24:25);
  if(stop===1684){
   assert.equal(observer.final.stableFrames,25);assert.equal(observer.final.score,10);
   ctx.observeArenaPreviewFrame({ran:false});
   assert.equal(panel.children[1].textContent,'10');assert.equal(phone.children[2].textContent,'10');
   assert.equal(panel.children[2].textContent,'FIRST FINAL · 10 · NOT SUBMITTED');
  }else assert.equal(observer.phase,'confirming');
  const prior=pending;
  if(swap){
   // Same bytes, different disk insertion. The CPU can keep playing, but an
   // old cabinet must never inherit the next (decisive) frame after SWAP.
   runInContext(slice('function createDiskFromMedia(media) {','function currentVaultSlot() {')+
    '\n'+slice('function swapMountedDisk(media,','function onlineDiskSides('),ctx);
   assert(boot.canRestart(m,ctx.currentSessionGame.gameKey));
   const before=m.mem.ram.slice();
   assert.equal(ctx.swapMountedDisk({name:input.name,type:'d64',bytes:bytes.slice()}),true);
   assert.notEqual(m.currentD64,disk);assert.deepEqual(m.mem.ram,before);
   assert.equal(hash(m.currentD64.img),digest);
   assert.equal(hash(disk.img),digest);assert(disk.writeProtected&&!disk.dirty);
   assert(!boot.canRestart(m,ctx.currentSessionGame.gameKey));
   assert.equal(ctx.activeVisualArenaCabinet,null);
   assert(panel.removed&&board.removed&&phone.removed&&siblings[0].removed);
   assert(m.runFrame());
   const ram=m.mem.ram,v=m.vic2.regs,screenBase=(m.cia2.vicBank+((v[24]>>>4)*1024))&65535;
   observer.observe({ram,screenBase,vic:{d011:v[17],d016:v[22],d018:v[24]},ran:true,frame:stop+1});
   assert.equal(observer.final?.stableFrames,25);assert.equal(observer.final.score,10);
   assert.equal(observer.final.eligibleForSubmission,false);
   ctx.observeArenaPreviewFrame({ran:true});
   c.observe(ram,{ran:true});
   assert.notEqual(panel.children[0].textContent,'FIRST FINAL SCORE');
   assert.notEqual(phone.children[1].textContent,'FIRST FINAL SCORE');
   ctx.reset();
   assert.equal(pending,prior);assert.equal(ctx.activeVisualArenaCabinet,null);
   assert(!ctx.autoStartSteps);assert(!boot.canRestart(m,ctx.currentSessionGame.gameKey));
   assert.equal(hash(m.currentD64.img),digest);assert.equal(hash(bytes),digest);
   console.log(JSON.stringify({stop,confirmations,controlFinal:observer.final.score,
    swappedCabinetDisposed:true,restarted:false,network:false,eligibleForLeaderboard:false}));
   break;
  }
  ctx.reset();
  assert.notEqual(pending,prior);
  assert(panel.removed&&board.removed&&phone.removed&&siblings[0].removed);
  const next=await pending;
  assert.notEqual(next.c,c);
  assert.equal(m.currentD64,disk);assert(disk.writeProtected&&!disk.dirty);
  assert.equal(hash(disk.img),digest);
  assert.equal(ctx.autoStartSteps[1].type,'LOAD"-AZTEC CHALLENGE",8,1\r');
  assert.notEqual(next.panels[0].children[0].textContent,'FIRST FINAL SCORE');
  assert.notEqual(next.panels[2].children[1].textContent,'FIRST FINAL SCORE');
  console.log(JSON.stringify({stop,confirmations,final:observer.final?.score??null,freshCabinet:true,...(overlap?{staleStylesRemoved:removed}:{}),network:false,eligibleForLeaderboard:false}));
 }
 ctx.clearArenaPreview();
 assert.equal(ctx.activeVisualArenaCabinet,null);
}
if(['--reset-boundary','--swap-boundary','--reset-overlap'].includes(process.argv[3])){
 assert.equal(process.argv.length,4);
 await resetBoundary({swap:process.argv[3]==='--swap-boundary',overlap:process.argv[3]==='--reset-overlap'});
}else if(process.argv[3]==='--repeat-lower'){
 // A higher first final must not become a floor for a fresh local attempt.
 assert.equal(process.argv.length,4);
 const first=await runGauntlet(24,'final');
 resetLocalDisk();
 const second=await run('fresh Gauntlet after Stairs RESET',first.score);
 assert(second.card<second.live&&second.live<second.fifth&&second.fifth<second.finalFrame);
 assert(second.score<first.score);
 console.log(JSON.stringify({passes:2,actualAppReset:true,first:first.score,second:second.score,network:false,eligibleForLeaderboard:false}));
}else if(['--gauntlet','--stairs-final','--stairs-clear','--temple-final'].includes(process.argv[3])){
 assert.equal(process.argv.length,5);await runGauntlet(Number(process.argv[4]),process.argv[3]==='--stairs-final'?'final':['--stairs-clear','--temple-final'].includes(process.argv[3])?'clear':null,process.argv[3]==='--temple-final'?'final':null);
}else{
 assert.equal(process.argv.length,3,'Use local disk path or append --reset-overlap or --swap-boundary or --reset-boundary or --repeat-lower or --gauntlet 24|30 or --stairs-final 24 or --stairs-clear 24 or --temple-final 24');
 const first=await run('fresh local file');
 resetLocalDisk();
 const second=await run('same-machine cold RESET');
 assert.deepEqual(second,first,'cold reset did not reproduce the native attempt');
 console.log(JSON.stringify({passes:2,actualAppLoader:true,actualAppReset:true,identical:true,network:false,eligibleForLeaderboard:false}));
}
