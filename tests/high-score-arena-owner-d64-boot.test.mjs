import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash,webcrypto} from 'node:crypto';
import {createContext,runInContext} from 'node:vm';
import {createLocalDiskBootController,isLocalDirectoryBootCandidate} from '../js/ccg-c64/core/media/local-disk-boot.mjs';
import {D64,d64Variant} from '../js/ccg-c64/core/media/d64.js';
const digest='f9157e8ddcf63f01c0266ee7ca80a4efa6b481ec08896c7271a2ae1aa69c0e94';
const candidate={type:'d64',name:'synthetic.d64',freshBoot:true,bytes:new Uint8Array(174848),sourceKey:null,gameKey:null};
const ordinary='LOAD"*",8,1\r', selected='LOAD"-AZTEC CHALLENGE",8,1\r';
// A synthetic digest response tests the boundary, never the actual disk hash.
const matching=()=>Uint8Array.from(Buffer.from(digest,'hex')).buffer;
test('only a fresh exact-size local D64 can be hashed, never a filename/catalogue/saved-game claim',async()=>{
 let calls=0;const controller=createLocalDiskBootController({subtle:{async digest(alg,b){calls++;assert.equal(alg,'SHA-256');assert.equal(b,candidate.bytes);return matching();}}});
 for(const patch of [{type:'crt'},{type:'d71'},{freshBoot:false},{freshBoot:undefined},{sourceKey:'library:aztec'},{gameKey:'library:aztec'},{bytes:new Uint8Array(174849)}]){
  const x={...candidate,...patch};assert.equal(isLocalDirectoryBootCandidate(x),false);assert.equal(await controller.verify(x),false);
 }
 assert.equal(calls,0);assert.equal(await controller.verify(candidate),true);assert.equal(calls,1);
 assert.deepEqual(controller.steps(true),[{ready:true},{type:selected},{loadDone:true},{type:'SYS4096\r'},{postRun:'disk'}]);
 assert.deepEqual(controller.steps(),[{ready:true},{type:ordinary},{loadDone:true},{type:'RUN\r'},{postRun:'disk'}]);
});
test('hash mismatch, unavailable digest and provider failure retain ordinary LOAD/RUN',async()=>{
 for(const subtle of [null,webcrypto.subtle,{async digest(){throw Error('unavailable');}}]){
  const c=createLocalDiskBootController({subtle});assert.equal(await c.verify(candidate),false);assert.equal(c.steps()[1].type,ordinary);
 }
});
test('reset recognition is transient and strictly machine, disk, session and write protection bound',()=>{
 const c=createLocalDiskBootController(),disk={writeProtected:true,dirty:false},machine={currentD64:disk,truedriveEnabled:false};
 assert.equal(c.canRestart(machine,'local:a'),false);c.remember(machine,disk,'local:a');assert.equal(c.canRestart(machine,'local:a'),true);
 for(const [m,key] of [[{...machine},'local:a'],[machine,'local:b'],[null,'local:a']])assert.equal(c.canRestart(m,key),false);
 disk.dirty=true;assert.equal(c.canRestart(machine,'local:a'),false);disk.dirty=false;disk.writeProtected=false;assert.equal(c.canRestart(machine,'local:a'),false);disk.writeProtected=true;
 machine.truedriveEnabled=true;assert.equal(c.canRestart(machine,'local:a'),false);machine.truedriveEnabled=false;machine.currentD64={...disk};assert.equal(c.canRestart(machine,'local:a'),false);machine.currentD64=disk;
 c.clear();assert.equal(c.canRestart(machine,'local:a'),false);
});
const app=readFileSync(new URL('../js/ccg-c64/app.js',import.meta.url),'utf8');
const a=app.indexOf('async function openMediaBytes(media) {'),b=app.indexOf('async function queueMedia(media,',a);assert(a>=0&&b>a);
function setup(subtle,{trueDrive=false}={}){
 const localDiskBoot=createLocalDiskBootController({subtle}),steps=[],m={currentD64:null,truedriveEnabled:false,setD64(d){this.currentD64=d;},setTrueDrive(v){this.truedriveEnabled=v;}};
 const ctx=createContext({Uint8Array,D64,d64Variant,isG64:()=>false,isLocalDirectoryBootCandidate,localDiskBoot,machine:m,running:true,arenaPreviewGeneration:0,
  SUPPORTED_MEDIA_TYPES:new Set(['d64']),mountedDisk:null,mountedDiskKey:null,diskSideCache:new Map(),cloneMedia:v=>v,
  driveMode:trueDrive?'true':'fast',localStorage:{setItem(){}},vault:{getBytes:()=>trueDrive,snapshot:()=>({})},
  stageNote:{},diskSlotStatus:{},machineState:{},screen:{focus(){}},updateMediaControls(){},updateOnlineDiskUi(){},sessionForMedia:()=>({gameKey:'local:a'}),queueAutoStart(plan){steps.push(plan);}
 });runInContext(app.slice(a,b)+'\nglobalThis.open=openMediaBytes;',ctx);return {ctx,m,steps,localDiskBoot};
}
test('actual emulator disk LOAD selects only the verified local fast-drive plan',async()=>{
 for(const [subtle,patch,trueDrive,expected] of [
  [{async digest(){return matching();}},{},false,selected],
  [webcrypto.subtle,{},false,ordinary],
  [{async digest(){throw Error('must not hash catalogue');}},{gameKey:'library:aztec'},false,ordinary],
  [{async digest(){return matching();}},{},true,ordinary],
 ]){
  const x=setup(subtle,{trueDrive});assert.equal(await x.ctx.open({...candidate,...patch}),true);
  assert.equal(x.steps.length,1);assert.equal(x.steps[0][1].type,expected);
  assert.equal(x.localDiskBoot.canRestart(x.m,'local:a'),expected===selected);
 }
});
test('actual emulator refuses late verification after machine replacement, reset, power-off or another media load',async()=>{
 for(const invalidate of [ctx=>{ctx.machine={};},ctx=>{ctx.arenaPreviewGeneration++;},ctx=>{ctx.running=false;},ctx=>{ctx.localDiskBoot.clear();}]){
  let release;const gate=new Promise(r=>release=r);const x=setup({async digest(){await gate;return matching();}});
  const pending=x.ctx.open(candidate);invalidate(x.ctx);release();assert.equal(await pending,false);assert.equal(x.steps.length,0);assert.equal(x.m.currentD64,null);
 }
});
test('default-off Arena and local-file handling remain separate',()=>{
 assert(app.includes('freshBoot: freshBoot === true'));
 assert(app.includes('localDiskBoot.canRestart(machine, currentSessionGame.gameKey)'));
 assert(app.includes('isLocalDirectoryBootCandidate(media)'));
 assert.equal((app.match(/freshArenaBoot: true/g)||[]).length,1);
 const html=readFileSync(new URL('../emulator/c64/index.html',import.meta.url),'utf8');
 assert.match(html,/window\.CCG_ARENA_TOP5_AZTEC_ENABLED\s*=\s*false/);
 assert.match(html,/window\.CCG_ARENA_TOP5_AZTEC_PILOT_ENABLED\s*=\s*false/);
});

test('actual fresh-file queue preserves intent through ROM setup; stale queued media cannot take over',async()=>{
 const from=app.indexOf('async function queueMedia(media,');
 const to=app.indexOf('async function queueMediaFile(file,',from);assert(from>=0&&to>from);
 const setupFrom=app.indexOf('finishSetup?.addEventListener("click", async () => {');
 const setupTo=app.indexOf('document.querySelector("[data-emulator-back]")',setupFrom);assert(setupFrom>=0&&setupTo>setupFrom);
 for(const running of [false,true]){
  const calls=[];let ready=false,finish;
  const ctx=createContext({Uint8Array,pendingMedia:null,running,machine:running?{}:null,vault:{snapshot:()=>({allRequiredReady:ready})},stageNote:{},
   hostedFirmwareReadyPromise:null,isLocalDirectoryBootCandidate,mediaTypeFromName:()=> 'd64',activeLibraryEntryId:null,onlineLibraryEntries:[],
   currentSessionGame:{},clearArenaPreview(){},mountVerifiedLocalDiskPreview(){calls.push('cabinet');},showSetup(){calls.push('setup');},hideSetup(){},
   clearMountedGameMedia(){calls.push('clear');},async powerOn(){calls.push('power');ctx.running=true;ctx.machine={};},
   async prepareFreshGameSession(){calls.push('fresh');},async openMediaBytes(media){calls.push('open');assert.equal(media.freshBoot,true);assert.notEqual(media.bytes,candidate.bytes);return true;},
   sessionForMedia:()=>({gameKey:'local:a'}),refreshVaultGameList(){},screen:{focus(){}},finishSetup:{addEventListener(type,cb){assert.equal(type,'click');finish=cb;}}
  });runInContext(app.slice(from,to)+'\n'+app.slice(setupFrom,setupTo)+'\nglobalThis.queue=queueMedia;',ctx);
  const {freshBoot,...file}=candidate;
  assert.equal(await ctx.queue(file,{freshBoot:true}),false);assert.equal(ctx.pendingMedia.freshBoot,true);assert.deepEqual(calls,['setup']);
  ready=true;await finish();assert.deepEqual(calls,running?['setup','fresh','open','cabinet']:['setup','clear','power','open','cabinet']);assert.equal(ctx.pendingMedia,null);
  // A newer queue replacing the pending file during asynchronous preparation
  // must not be cleared and must not open the now-stale disk.
  calls.length=0;ctx.pendingMedia={...candidate};ctx.running=true;
  const newer={...candidate,name:'newer.d64'};ctx.prepareFreshGameSession=async()=>{calls.push('fresh');ctx.pendingMedia=newer;};
  await finish();assert.deepEqual(calls,['fresh']);assert.equal(ctx.pendingMedia,newer);
 }
});


test('actual local cabinet mount requires the transient verified disk and survives no stale async result',async()=>{
 const from=app.indexOf('async function mountVerifiedLocalDiskPreview('),to=app.indexOf('async function mountSelectedArenaPreview(',from);assert(from>=0&&to>from);
 for(const mode of ['exact','unverified','wrong-kind','other-media','stale-import','stale-mount','wrong-session','dirty']){
  const disk={writeProtected:true,dirty:false},machine={currentD64:disk,truedriveEnabled:false},boot=createLocalDiskBootController();
  if(mode!=='unverified')boot.remember(machine,disk,'local:a');
  const stage={},controller={disposed:false,dispose(){this.disposed=true;}};
  const ctx=createContext({machine,running:true,screenStage:stage,mountedDisk:{kind:mode==='wrong-kind'?'d71':'d64',bytes:candidate.bytes},mountedTape:mode==='other-media'?{}:null,
   mountedCartridge:null,currentSessionGame:{gameKey:mode==='wrong-session'?'local:b':'local:a'},arenaPreviewGeneration:0,localDiskBoot:boot,activeVisualArenaCabinet:null});
  if(mode==='dirty')disk.dirty=true;
  runInContext(app.slice(from,to)+'\nglobalThis.mount=mountVerifiedLocalDiskPreview;',ctx);
  let imports=0,mounts=0;
  await ctx.mount(async()=>{imports++;if(mode==='stale-import')ctx.arenaPreviewGeneration++;
   return {async mountFutureCabinet(opts){mounts++;assert.equal(opts.localDisk,true);assert.equal(opts.entry,null);assert.equal(opts.bytes,candidate.bytes);assert.equal(opts.stage,stage);
    assert.equal(opts.getMachine(),machine);assert.equal(opts.isCurrent(),true);assert(!('aztecFreshMachine' in opts));assert(!('aztecRankedEnabled' in opts));
    if(mode==='stale-mount')boot.clear();return controller;}};
  });
  assert.equal(imports,['exact','stale-import','stale-mount'].includes(mode)?1:0,mode);
  assert.equal(mounts,['exact','stale-mount'].includes(mode)?1:0,mode);
  assert.equal(ctx.activeVisualArenaCabinet,mode==='exact'?controller:null,mode);
  assert.equal(controller.disposed,mode==='stale-mount',mode);
 }
});

test('actual SWAP DISK and drive-mode handlers revoke the local cabinet without touching ordinary game previews',()=>{
 const swapFrom=app.indexOf('function swapMountedDisk(media,'),swapTo=app.indexOf('function onlineDiskSides(',swapFrom);
 const driveFrom=app.indexOf('driveModeButton?.addEventListener("click",'),driveTo=app.indexOf('loadTapeButton?.addEventListener',driveFrom);
 assert(swapFrom>=0&&swapTo>swapFrom&&driveFrom>=0&&driveTo>driveFrom);
 for(const action of ['swap','drive'])for(const recognized of [true,false]){
  const disk={writeProtected:true,dirty:false},machine={currentD64:disk,truedriveEnabled:false,setD64(d){this.currentD64=d;},setTrueDrive(v){this.truedriveEnabled=v;}};
  const boot=createLocalDiskBootController(),events=[];if(recognized)boot.remember(machine,disk,'local:a');
  let drive;
  const ctx=createContext({machine,running:true,mountedDisk:{name:'old.d64',kind:'d64',bytes:candidate.bytes},mountedDiskKey:'local:old',currentSessionGame:{gameKey:'local:a'},
   Uint8Array,localDiskBoot:boot,d64Variant,isG64:()=>false,diskSideCache:new Map(),cloneMedia:m=>m,createDiskFromMedia:()=>({writeProtected:true,dirty:false}),
   captureMutableMedia(){},cancelAutoStart(){},clearArenaPreview(){events.push('clear');},driveMode:'fast',vault:{getBytes:()=>true,snapshot:()=>({})},
   localStorage:{setItem(){}},updateMediaControls(){},updateDriveModeUi(){},diskSlotStatus:{},machineState:{},stageNote:{},screen:{focus(){}},
   driveModeButton:{addEventListener(_type,cb){drive=cb;}}
  });
  runInContext(app.slice(swapFrom,swapTo)+'\n'+app.slice(driveFrom,driveTo)+'\nglobalThis.swap=swapMountedDisk;',ctx);
  if(action==='swap'){assert.equal(ctx.swap({type:'d64',name:'new.d64',bytes:candidate.bytes}),true);assert.notEqual(machine.currentD64,disk);}
  else {drive();assert.equal(machine.truedriveEnabled,true);drive();assert.equal(machine.truedriveEnabled,false);}
  assert.deepEqual(events,recognized?['clear']:[]);assert.equal(boot.canRestart(machine,'local:a'),false);
 }
});


// These are native joystick events only. Keep the privately provided game
// absent from hosted CI; this test guards the fixture pins, not a claim that CI
// ran the D64 or that the fixture is an admitted scoring profile.
test('owner disk stage-progression fixtures are exact ordinary joystick events only',()=>{
 const read=(name,pin)=>{
  const b=readFileSync(new URL('./fixtures/'+name,import.meta.url));
  assert.equal(createHash('sha256').update(b).digest('hex'),pin);return JSON.parse(b);
 };
 const gauntletPin='069e4f46c3ac41379a1cfe8bbf0e108462dbd7a9480b943ec20ccb7927958e93';
 const g=read('aztec-owner-d64-gauntlet-native-input.json',gauntletPin);
 const stairs=read('aztec-owner-d64-stairs-final-native-input.json','54b74c9b3f778ff26ea475e3b7aa8bb02da9d43e874aa5cae620a3c143f01ccd');
 assert.equal(g.mediaSha256,digest);assert.equal(stairs.mediaSha256,digest);assert.equal(stairs.gauntletFixtureSha256,gauntletPin);
 const valid=(events,start,end,allowed)=>{
  let last=start-1;for(const e of events){assert.deepEqual(Object.keys(e).sort(),['frame','mask']);assert(Number.isSafeInteger(e.frame)&&e.frame>last&&e.frame<=end);assert(allowed.includes(e.mask));last=e.frame;}assert.equal(events.at(-1).mask,0);
 };
 assert.deepEqual(g.routes.map(r=>r.holdFrames),[24,30]);assert.notDeepEqual(g.routes[0].inputs,g.routes[1].inputs);
 for(const r of g.routes){assert.equal(r.inputs.length,37);assert.deepEqual(r.inputs[0],{frame:1,mask:0});valid(r.inputs,1,g.expected.frame,[0,1,2,16]);}
 assert.deepEqual(g.expected,{firstCard:1103,firstLive:1287,frame:5273,level:2,phase:1,score:1180,deaths:0,stableFrames:25});
 assert.equal(stairs.offset,g.expected.frame-7005);assert.equal(stairs.inputs.length,58);
 valid(stairs.inputs,g.expected.frame+1,stairs.expected.endFrame,[0,1,2,4,8,16]);
 assert.deepEqual(stairs.expected,{live:5397,fifth:8401,finalFrame:8430,score:1260,level:2,stableFrames:25,endFrame:9220});
 const cleared=read('aztec-owner-d64-stairs-clear-native-input.json','5fa94295a0ac8a6decbd4d118b46e71245ae31859def66e707c5841edd073d54');
 assert.equal(cleared.mediaSha256,digest);assert.equal(cleared.gauntletFixtureSha256,gauntletPin);
 assert.equal(cleared.inputs.length,154);valid(cleared.inputs,g.expected.frame+1,cleared.expected.endFrame,[0,1,2,4,8,16]);
 assert.deepEqual(cleared.expected,{live:5397,firstCard:10899,frame:10923,level:3,phase:1,score:2300,deaths:3,stableFrames:25,endFrame:10923});
 const temple=read('aztec-owner-d64-temple-final-native-input.json','c9f85116fbe31ac2d8ffaf20caded6330b016da62017a65879b8a17c74504bd9');
 assert.equal(temple.mediaSha256,digest);assert.equal(temple.stairsClearFixtureSha256,'5fa94295a0ac8a6decbd4d118b46e71245ae31859def66e707c5841edd073d54');
 assert.equal(temple.inputs.length,4);valid(temple.inputs,cleared.expected.endFrame+1,temple.expected.endFrame,[0,16]);
 assert.deepEqual(temple.expected,{live:11047,fifth:12426,finalFrame:12455,score:2360,stableFrames:25,continued:12579,endFrame:13105});
});

// Test the release URLs, including both the local and the unmodified ranked
// call chains that share the boundary. A new SW namespace alone does not
// guarantee that an already cached dynamic-import URL is fresh.
test('local disk release pins the complete emulator and Aztec import chain',()=>{
 const rev='20261226_aztec_owner_d64_local_v2';
 const src=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const paths=[
  ['emulator/c64/index.html','/js/ccg-c64/coi-bootstrap.js'],
  ['js/ccg-c64/coi-bootstrap.js','/js/ccg-c64/app.js'],
  ['js/ccg-c64/app.js','./core/media/local-disk-boot.mjs'],
  ['js/ccg-c64/app.js','./arena/view/future-cabinet.mjs',2],
  ['js/ccg-c64/arena/view/future-cabinet.mjs','../../core/media/local-disk-boot.mjs'],
  ['js/ccg-c64/arena/view/future-cabinet.mjs','../games/aztec-challenge/local-attempt.mjs'],
  ['js/ccg-c64/arena/view/future-cabinet.mjs','../games/aztec-challenge/ranked-cabinet.mjs'],
  ['js/ccg-c64/arena/games/aztec-challenge/local-attempt.mjs','./first-gauntlet-boundary.mjs'],
  ['js/ccg-c64/arena/games/aztec-challenge/ranked-cabinet.mjs','./native-ranked-controller.mjs'],
  ['js/ccg-c64/arena/games/aztec-challenge/native-ranked-controller.mjs','./ranked-observer.mjs'],
  ['js/ccg-c64/arena/games/aztec-challenge/ranked-observer.mjs','./first-gauntlet-boundary.mjs'],
 ];
 for(const [p,path,count=1] of paths){
  const expected=['/js/ccg-c64/coi-bootstrap.js','/js/ccg-c64/app.js'].includes(path)
    ? '20261230_game_actions_v3' : [
    './arena/view/future-cabinet.mjs','../games/aztec-challenge/ranked-cabinet.mjs','./native-ranked-controller.mjs'].includes(path)?'20261229_community_arena_v1':rev;
  const text=src(p);assert.equal(text.split(path+'?ccg_rev='+expected).length-1,count,p);
  assert(!text.includes('20261226_aztec_vermin_d6_v2'),p);
  assert(!text.includes('20261226_aztec_owner_d64_local_v1'),p);
 }
 // The already qualified Crossfire/Dropzone closure-message fix
 // must replace the old browser-cached preview as well.
 for(const path of ['./arena/games/dropzone/preview.mjs','./arena-preview.js']){
  const appSource=src('js/ccg-c64/app.js');
  assert.equal(appSource.split(path+'?ccg_rev=20261229_community_arena_v1').length-1,1);
  assert(!appSource.includes(path+'?ccg_rev=20261220_arena_membership_v1'));
 }
 assert.match(src('service-worker.js'),/const CODE_CACHE_VERSION = "2026-12-30-public-code-v382";/);
});
