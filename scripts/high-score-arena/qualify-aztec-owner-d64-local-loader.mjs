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
async function makeCabinet(){
 const panels=[],siblings=[],attrs=new Map();
 const node=()=>({children:[],textContent:'',append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},remove(){this.removed=true;},setAttribute(){}});
 const toggle={setAttribute(){},addEventListener(){},removeEventListener(){}};
 const forbidden=()=>{throw Error('Network or scoring access forbidden');};
 const doc={createElement:node,defaultView:{location:{origin:'https://www.cheekycommodoregamer.co.uk',search:'?arena-pilot=1'},CCG_ARENA_TOP5_ENABLED:true,CCG_ARENA_TOP5_AZTEC_PILOT_ENABLED:true,matchMedia:()=>({matches:true}),get ccgSupabase(){return forbidden();}}};
 const stage={ownerDocument:doc,append(...items){panels.push(...items);},insertAdjacentElement(_where,item){siblings.push(item);},hasAttribute:k=>attrs.has(k),getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),closest:()=>({classList:{contains:()=>true},querySelector:()=>toggle})};
 const c=await mountFutureCabinet({localDisk:true,entry:null,bytes,stage,subtle:webcrypto.subtle,isCurrent:()=>boot.canRestart(m,ctx.currentSessionGame.gameKey),getMachine:()=>m,load:async()=>({remove(){}}),aztecRankedEnabled:true,aztecFreshMachine:true,aztecPilotEnabled:true,loadPilot:forbidden,loadAztecRanked:forbidden});
 assert(c);assert.equal(c.filterNativeFire,null);
 for(const b of [panels[1],panels[2].children[4],siblings[0]]){assert.equal(b.children[1].children.length,10);assert.equal(b.children[2].textContent,'LOCAL DISK · SCORING CLOSED');}
 return {c,panels,siblings};
}
async function run(label){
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
  if(final){
   assert.equal(observer.final,final);if(seen?.players?.[0]?.score>final.score)increased=true;
   assert.equal(panel.children[0].textContent,'FIRST FINAL SCORE');assert.equal(panel.children[1].textContent,final.score.toLocaleString('en-GB'));
   assert.equal(phone.children[1].textContent,'FIRST FINAL SCORE');assert.equal(phone.children[2].textContent,panel.children[1].textContent);
   assert.equal(panel.children[2].textContent,'FIRST FINAL · '+panel.children[1].textContent+' · NOT SUBMITTED');
  }
 }
 const summary={label,card,live,fifth,finalFrame:final?.frame??null,stable:final?.stableFrames??null,continued,increased,phase:observer.phase,localCabinetRetained:true,warpStopped:!ctx.autoStartSteps&&!ctx.warpLoadActive,sourceUnchanged:hash(disk.img)===digest,eligibleForLeaderboard:false,network:false};
 console.log(JSON.stringify(summary));
 assert(card&&live&&fifth&&final&&continued&&increased, 'Expected a first final and later local continuation');
 assert.equal(final.stableFrames,25);assert.equal(final.verified,false);assert.equal(final.eligibleForSubmission,false);
 assert(summary.warpStopped&&summary.sourceUnchanged);assert.equal(disk.dirty,false);
 c.dispose();assert(panel.removed&&board.removed&&phone.removed&&siblings[0].removed);
 return {...summary,label:undefined};
}
const first=await run('fresh local file');ctx.reset();assert.equal(resetCabinetRequests,1);assert.equal(m.currentD64,disk);assert.equal(ctx.autoStartSteps[1].type,'LOAD"-AZTEC CHALLENGE",8,1\r');
const second=await run('same-machine cold RESET');assert.deepEqual(second,first,'cold reset did not reproduce the native attempt');
console.log(JSON.stringify({passes:2,actualAppLoader:true,actualAppReset:true,identical:true,network:false,eligibleForLeaderboard:false}));
