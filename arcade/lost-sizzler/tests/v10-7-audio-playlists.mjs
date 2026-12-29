import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(here,'../../..');
const read=relative=>fs.readFileSync(path.join(repo,relative),'utf8');
const patch=read('arcade/lost-sizzler/js/lost-sizzler-playlist-audio.js');
const continuity=read('arcade/lost-sizzler/js/v10-7-continuous-exploration.js');
const core=read('arcade/lost-sizzler/js/game-core.js');
const play=read('arcade/lost-sizzler/js/game-play.js');
const assets=read('arcade/lost-sizzler/js/audio-assets.js');
const baseAudio=read('arcade/lost-sizzler/js/audio.js');
const overrides=read('arcade/lost-sizzler/js/admin-audio-overrides.js');
const owner=read('arcade/lost-sizzler/js/asset-overrides.js');
const admin=read('admin/js/arcade-assets.js');
const index=read('arcade/lost-sizzler/index.html');
const publicIndex=read('arcade/c64-dungeon-carnage/index.html');
const version=JSON.parse(read('arcade/lost-sizzler/version.json'));
const releaseToken=String(version.cacheToken||'');

const assert=(condition,message)=>{if(!condition)throw new Error(message);};
for(const state of ['normal','danger','sanctuary','named','stalker']){
  assert(assets.includes(`${state}:Object.freeze([`),`Bundled ${state} playlist is missing.`);
  assert(patch.includes(`"${state}"`),`Playlist patch does not recognise ${state}.`);
}
assert(patch.includes('const FADE_MS=0'),'Music transitions must be overlap-free.');
assert(patch.includes('CCGLostSizzlerMusicBus'),'Every Lost Sizzler music controller must share one exclusive owner bus.');
assert(patch.includes('url!==last'),'Immediate-repeat protection is missing.');
assert(patch.includes('stalkerNear?"stalker":roomMood'),'Count Loadula must retain music priority.');
assert(owner.includes('lost-sizzler-playlist-audio.js'),'Playlist patch is not loaded by the game.');
assert(owner.includes('admin-audio-overrides.js'),'Admin soundtrack hydration must be part of the ordered enhancement queue.');
assert(owner.includes('const criticalFiles=["admin-audio-overrides.js","lost-sizzler-playlist-audio.js","v10-42-r69-recorded-voices.js","v10-16-voice-director.js"'),'Advanced music and recorded voice owners must be release-critical.');
assert(patch.includes('function adminAudioPending()'),'Playlist owner must observe production admin soundtrack hydration state.');
assert(patch.includes('function customSources(state)'),'Playlist owner must isolate uploaded production soundtrack sources.');
assert(patch.includes('function packagedSources(state)'),'Packaged authored soundtrack sources must remain available if remote hydration is unavailable.');
assert(patch.includes('if(custom.length)return custom;'),'Uploaded playlists must take priority over packaged authored tracks.');
assert(patch.includes('if(adminAudioPending())return [];'),'Packaged authored music must wait until uploaded/admin soundtrack hydration has resolved.');
assert(patch.includes('return packagedSources(state);'),'Packaged authored tracks must remain the silence-prevention source after hydration resolves without a custom track.');
assert(patch.includes('function startFallback(){\n    fallbackActive=false;\n    return false;'),'Legacy/generated music fallback must be disabled outright.');
assert(!patch.includes('original.startMusic?.()'),'The advanced soundtrack owner must never invoke the legacy generated music engine.');
assert(baseAudio.includes('productionMusicExclusive=()=>Boolean(window.__CCG_LOST_SIZZLER_PLAYLIST_AUDIO__||window.CCGLostSizzlerPlaylistAudio)'),'Base audio must yield dynamically once the playlist owner is installed.');
assert(baseAudio.includes('if(productionMusicExclusive())return true'),'Base start must yield to the installed playlist owner.');
assert(baseAudio.includes('if(!started||productionMusicExclusive())return'),'Base startMusic must stop owning music after playlist takeover.');
// R283 public soundtrack routing: replace obsolete remote-pin assertions with
// an exact catalogue, local-file integrity and actual admin hydration contract.
const originalTrackMap=[["https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/lostSizzlerExploration/1787411626645-5-exploration-01.mp3","assets/audio/music/ccg-originals/exploration-01.mp3"],["https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/lostSizzlerDanger/1787411621547-0-combat-01.mp3","assets/audio/music/ccg-originals/combat-01.mp3"],["https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/lostSizzlerSanctuary/1787411634411-12-sanctuary-01.mp3","assets/audio/music/ccg-originals/sanctuary-01.mp3"],["https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/lostSizzlerNamed/1787411632588-10-named-01.mp3","assets/audio/music/ccg-originals/named-01.mp3"],["https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/lostSizzlerStalker/1787411624060-2-count-loadula-01.mp3","assets/audio/music/ccg-originals/count-loadula-01.mp3"],["https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/lostSizzlerExploration/1787411628149-6-exploration-02.mp3","assets/audio/music/ccg-originals/exploration-02.mp3"],["https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/lostSizzlerExploration/1787411629062-7-exploration-03.mp3","assets/audio/music/ccg-originals/exploration-03.mp3"],["https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/lostSizzlerExploration/1787411630429-8-exploration-04.mp3","assets/audio/music/ccg-originals/exploration-04.mp3"],["https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/lostSizzlerExploration/1787411631439-9-exploration-05.mp3","assets/audio/music/ccg-originals/exploration-05.mp3"],["https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/lostSizzlerDanger/1787411622953-1-combat-03.mp3","assets/audio/music/ccg-originals/combat-03.mp3"],["https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/lostSizzlerDanger/1787411636390-14-combat-02.mp3","assets/audio/music/ccg-originals/combat-02.mp3"],["https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/lostSizzlerSanctuary/1787411635463-13-sanctuary-02.mp3","assets/audio/music/ccg-originals/sanctuary-02.mp3"],["https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/lostSizzlerNamed/1787411633643-11-named-02.mp3","assets/audio/music/ccg-originals/named-02.mp3"],["https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/lostSizzlerNamed/1787411637581-15-named-03.mp3","assets/audio/music/ccg-originals/named-03.mp3"],["https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/lostSizzlerStalker/1787411624977-3-count-loadula-02.mp3","assets/audio/music/ccg-originals/count-loadula-02.mp3"],["https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/ccg-arcade-assets/music/lostSizzlerStalker/1787411625578-4-count-loadula-03.mp3","assets/audio/music/ccg-originals/count-loadula-03.mp3"]];
const originalCatalog=JSON.parse(read('arcade/lost-sizzler/assets/audio/music/ccg-originals/catalog.json'));
assert(originalCatalog.tracks.length===16&&originalCatalog.totalBytes===72233137,'All sixteen original tracks must be present.');
const originalCounts={normal:5,danger:3,sanctuary:2,named:3,stalker:3};
const originalPinned={};
const ownerPrefix=owner.slice(0,owner.indexOf('/* Offline packages must play bundled tracks'));
vm.runInNewContext(ownerPrefix,{window:originalPinned});
const pinnedMusic=originalPinned.CCG_ASSET_OVERRIDES.audio.music;
for(const [state,count] of Object.entries(originalCounts)){
  const list=Array.from(pinnedMusic.playlists[state]);
  assert(list.length===count&&new Set(list).size===count,state+' original playlist must preserve its full distinct track count.');
  assert(list.every(url=>url.startsWith('assets/audio/music/ccg-originals/')&&originalCatalog.tracks.some(t=>t.category===state&&url.endsWith('/'+t.filename))),state+' must pin the right local original tracks.');
}
for(const [oldUrl,localUrl] of originalTrackMap){
  assert(!owner.includes(oldUrl)&&owner.includes(localUrl),'Original music pin must use its verified same-origin route.');
  const track=originalCatalog.tracks.find(t=>localUrl.endsWith('/'+t.filename));
  const bytes=fs.readFileSync(path.join(repo,'arcade/lost-sizzler',localUrl));
  assert(bytes.length===track.sizeBytes&&createHash('sha256').update(bytes).digest('hex')===track.sha256,'Original track bytes must match the release catalogue: '+localUrl);
}
const originalRows=originalTrackMap.map(([public_url,local])=>({asset_group:'music',asset_key:public_url.split('/').at(-2)+'--'+local.split('/').at(-1),public_url}));
const originalVoice={asset_group:'voice',asset_key:'lostSizzlerVoice--welcome--01',public_url:'https://voice.example.test/voice.ogg'};
const newTrack={asset_group:'music',asset_key:'lostSizzlerDanger--new',public_url:'https://owner.example.test/extra.mp3'};
const lookalike={asset_group:'music',asset_key:'lostSizzlerNamed--new',public_url:originalRows[0].public_url+'?changed=1'};
let originalFetchCount=0;
const originalWindow={CCG_ASSET_OVERRIDES:{audio:{music:{playlists:{}},voice:{}}},CCG_SUPABASE_URL:'https://mock.invalid',CCG_SUPABASE_ANON_KEY:'mock',dispatchEvent(){}};
vm.runInNewContext(overrides,{window:originalWindow,location:{hostname:'www.cheekycommodoregamer.co.uk',protocol:'https:'},navigator:{webdriver:false,userAgent:'test'},URL,URLSearchParams,CustomEvent:class{},AbortController,setTimeout,clearTimeout,console,fetch:async()=>{originalFetchCount++;return{ok:true,json:async()=>[...originalRows,originalVoice,newTrack,lookalike,originalRows[0]]}}});
const originalHydration=await originalWindow.CCG_ADMIN_AUDIO_READY_PROMISE;
assert(originalWindow.CCG_ADMIN_AUDIO_READY&&originalFetchCount===1,'Original catalogue must hydrate once.');
const originalHydrated=Object.values(originalHydration.playlists).flat();
for(const [oldUrl,localUrl] of originalTrackMap)assert(originalHydrated.includes(localUrl)&&!originalHydrated.includes(oldUrl),'Hydrated original track must remain same-origin.');
assert(originalHydrated.filter(x=>x===originalTrackMap[0][1]).length===1,'Duplicate original catalogue rows must not duplicate playback.');
assert(originalHydration.voice.welcome[0]===originalVoice.public_url,'Unrelated recorded voices must retain their URL.');
assert(originalHydration.playlists.danger.includes(newTrack.public_url)&&originalHydration.playlists.named.includes(lookalike.public_url),'Unrelated uploads and unknown URL variants must be unchanged.');
assert(originalHydration.appliedMusic===19,'Catalogue row accounting must remain unchanged.');
// Exercise the actual skip branch, including its mutation of the live owner.
for(const offline of [false,true]){
  const skipWindow={CCGDungeonCarnageItchPackage:offline,dispatchEvent(){}};
  vm.runInNewContext(owner.split('/* Every enhancement URL inherits')[0],{window:skipWindow});
  const music=skipWindow.CCG_ASSET_OVERRIDES.audio.music;
  const expected=Object.fromEntries(Object.keys(originalCounts).map(state=>[state,Array.from(music.playlists[state])]));
  for(const state of Object.keys(expected)){
    music.playlists[state].push(originalTrackMap[0][0],"https://unrelated.example.test/extra.mp3","assets/audio/music/ccg-originals/unknown.mp3");
    if(!offline){
      const wrong=Object.entries(expected).find(([other])=>other!==state)[1][0];
      music.playlists[state].push(wrong,expected[state][0]);
      music[state==="normal"?"exploration":state]=originalTrackMap[0][0];
    }
  }
  let skipFetches=0;
  vm.runInNewContext(overrides,{window:skipWindow,location:{hostname:"127.0.0.1",protocol:"http:"},navigator:{webdriver:true,userAgent:"HeadlessChrome"},URL,URLSearchParams,CustomEvent:class{},AbortController,setTimeout,clearTimeout,console,fetch:async()=>{skipFetches++;throw new Error("Remote access forbidden")}});
  const skipped=await skipWindow.CCG_ADMIN_AUDIO_READY_PROMISE;
  assert(skipFetches===0&&skipped.remoteMediaSkipped&&skipWindow.CCG_ADMIN_AUDIO_READY,"Skipped media path must make zero catalogue requests and resolve readiness.");
  for(const [state,list] of Object.entries(expected)){
    assert(JSON.stringify(music.playlists[state])===JSON.stringify(list),"Skipped owner must preserve exact approved "+state+" playlist.");
    assert(JSON.stringify(skipped.playlists[state])===JSON.stringify(list),"Skipped diagnostics must match approved "+state+" playlist.");
    assert(music[state==="normal"?"exploration":state]===list[0],"Skipped owner must retain the approved first-track alias.");
  }
}
assert(assets.includes('deflect:"assets/audio/sfx/blade-hit.wav"'),'Sword projectile deflection must have an authored SFX route.');
assert(baseAudio.includes('deflect:()=>{tone(1180'),'Sword projectile deflection must retain a dedicated metallic fallback SFX.');
for(const html of [index,publicIndex]){
  const basePos=html.indexOf(`js/audio.js?v=${releaseToken}`);
  const playlistPos=html.indexOf(`js/lost-sizzler-playlist-audio.js?v=${releaseToken}`);
  assert(basePos>=0&&playlistPos>basePos,'Current public entries must preserve the qualified playlist owner immediately after base audio.');
}
assert(patch.includes('function retryUploadedMusicOnGesture(event)')&&patch.includes('event?.target?.closest?.("#solo-btn,#tutorial-zone-btn")'),'Mobile playback rejection and trusted launch must use an event-aware real-gesture recovery path.');
assert(patch.includes('window.addEventListener("touchstart",retryUploadedMusicOnGesture,{capture:true,passive:true})'),'Touch-first mobile playback must retry the soundtrack from a user gesture.');
assert(patch.includes('window.addEventListener("ccg:run-started"'),'Authoritative run start must force a fresh playlist takeover.');
assert(patch.includes('function recoverActiveRunMusic()'),'Playlist owner must recover music when it attaches after the run-start event.');
assert(patch.includes('(typeof document!=="undefined"&&document.body?.dataset?.runActive==="true")||String(window.mode||"")==="playing"'),'Active-run recovery must derive ownership from current canonical run state without assuming a DOM in contract harnesses.');
assert(!play.includes('S.sfx("room")'),'Canonical room entry must not emit the retired jingle even if an audio wrapper is unavailable.');
assert(overrides.includes('key.startsWith(`${prefix}--`)'),'Admin playlist rows are not collected by category prefix.');
assert(overrides.includes('window.CCG_ADMIN_AUDIO_READY_PROMISE=new Promise'),'Production audio loader must expose a readiness promise for the release gate.');
assert(overrides.includes('async function fetchRowsViaRest()'),'Production audio must support direct public REST hydration without depending on supabase-js startup timing.');
assert(overrides.includes('/rest/v1/arcade_assets?'),'Production audio REST hydration must read the arcade_assets catalogue directly.');
assert(overrides.includes('async function fetchRowsViaClient()'),'Supabase JS client remains a secondary recovery path after direct REST.');
assert(overrides.includes('for(let attempt=1;attempt<=3;attempt++)'),'Production audio hydration must retry transient catalogue failures before failing.');
assert(owner.includes('const adminAudio=requestedPath.endsWith("/admin-audio-overrides.js")'),'Release loader must identify admin audio as readiness-gated.');
assert(owner.includes('window.CCG_ADMIN_AUDIO_READY_PROMISE'),'Release loader must wait for production audio catalogue hydration, not merely script load.');
assert(owner.includes('const requiredStates=["normal","danger","sanctuary","named","stalker"]')&&owner.includes('missingStates=requiredStates.filter')&&owner.includes('missingStates.length'),'Live gameplay must not unlock unless every required uploaded soundtrack state is hydrated.');

assert(admin.includes('lostSizzlerAutoPlaylist'),'Batch auto-categorisation slot is missing.');
assert(admin.includes('input.multiple=Boolean(slot.playlist)'),'Lost Sizzler category uploads must accept multiple files.');
assert(admin.includes(".from('arcade_assets').insert("),'Playlist uploads must append rows rather than replace a category.');
assert(admin.includes('/veyr|loadula|lodula|stalker|death/'),'Veyr and both legacy filename variants must be recognised.');

assert(core.includes('S=window.CCGSound'),'Game core no longer exposes the expected cached sound binding.');
assert(patch.includes('const original={'),'Playlist patch must snapshot the base audio methods before overriding them.');
assert(patch.includes('Object.assign(base,{'),'Playlist patch must mutate the cached CCGSound object in place.');
assert(patch.includes('window.CCGSound=base'),'Playlist patch must retain the original CCGSound object identity.');
assert(!patch.includes('window.CCGSound={\n    ...base'),'Playlist patch must not replace the cached CCGSound object.');
assert(patch.includes('original.stopMusic?.()'),'Playlist wrapper must call the captured base stop method without recursion.');
assert(!patch.includes('original.toggle?Boolean(original.toggle())'),'Sound toggling must not call the legacy toggle because that can start legacy music.');

assert(owner.includes('v10-7-continuous-exploration.js'),'Continuous exploration guard is not loaded by the game.');
assert(continuity.includes('if(room.sanctuary)return "sanctuary"'),'Sanctuary rooms must retain their dedicated music state.');
assert(continuity.includes('if(room.dangerous)return "danger"'),'Danger/combat rooms must retain their dedicated music state.');
assert(continuity.includes('return "normal";'),'Ordinary rooms and corridors must resolve to Exploration.');
assert(continuity.includes('roomMoodFor=continuousRoomMoodFor'),'Continuous exploration guard must replace the legacy room-theme music map.');
for(const legacy of ['C64_ARCHIVE','1541_WORKSHOP','BUDGET_BIN','DEMO_LOUNGE','ARMOURY','CPU_KITCHEN','SID_REACTOR','WARP_GALLERY','ZZAP_LIBRARY','TAPE_STORE','CARTRIDGE_BAY','CRACKED_INTRO','PIXEL_FOUNDRY','MODEM_EXCHANGE','HIGH_SCORE_CRYPT','CRT_MAZE','TREASURE_VAULT']){
  assert(!continuity.includes(legacy),`Legacy area music state ${legacy} must not return in the continuity guard.`);
}

assert(patch.includes('const stateSlots=new Map()'),'Playlist must retain a persistent slot for every music state.');
assert(patch.includes('function pauseSlot(slot)'),'Inactive themes must be paused rather than destroyed.');
assert(patch.includes('function ensureStateSlot(state,advance=false)'),'Theme transitions must reuse an existing state slot before creating a new one.');
assert(patch.includes('const existing=stateSlots.get(state)'),'Theme resume must retrieve the existing Audio slot.');
assert(patch.includes('if(stateSlots.get(previous.state)===previous)pauseSlot(previous)'),'Leaving a theme must park its current Audio object.');
assert(patch.includes('transition(true,true)'),'Natural track completion must still advance the playlist.');
assert(patch.includes('setDanger:()=>{}'),'Legacy per-frame danger intensity must not control music.');
assert(patch.includes('name==="room"?undefined'),'Room-boundary audio cue must remain suppressed.');
assert(assets.includes('room:"assets/audio/sfx/room-enter.wav"'),'Room-enter asset remains documented even though boundary playback is suppressed.');
assert(patch.includes('stopImmediatePropagation'),'Admin music readiness must not trigger the old stop/start refresh listener.');

class FakeAudio{
  static instances=[];
  static rejectOnce=new Set();
  constructor(url){
    this.url=url;
    this.paused=true;
    this.volume=0;
    this.currentTime=0;
    this.duration=180;
    this.listeners={};
    FakeAudio.instances.push(this);
  }
  play(){
    if(FakeAudio.rejectOnce.has(this.url)){FakeAudio.rejectOnce.delete(this.url);this.paused=true;return Promise.reject(new Error("mobile autoplay rejection"))}
    this.paused=false;return Promise.resolve()
  }
  pause(){this.paused=true}
  removeAttribute(){}
  load(){}
  addEventListener(name,fn){(this.listeners[name]||(this.listeners[name]=[])).push(fn)}
  emit(name){for(const fn of this.listeners[name]||[])fn()}
}
const sfxCalls=[];
let legacyDangerCalls=0,legacyFallbackCalls=0;
const baseSound={
  start:async()=>true,
  startMusic:()=>{legacyFallbackCalls++},
  stopMusic:()=>{},
  toggle:()=>true,
  isEnabled:()=>true,
  setDanger:()=>{legacyDangerCalls++},
  sfx:name=>sfxCalls.push(name),
  windWhistle:()=>{}
};
const eventListeners=new Map();
const fakeWindow={
  CCGSound:baseSound,
  CCG_AUDIO_ASSETS:{music:{
    normal:'explore-a.mp3',danger:'danger-a.mp3',sanctuary:'safe-a.mp3',named:'named-a.mp3',stalker:'loadula-a.mp3',
    playlists:{
      normal:['explore-a.mp3','explore-b.mp3'],
      danger:['danger-a.mp3','danger-b.mp3'],
      sanctuary:['safe-a.mp3','safe-b.mp3'],
      named:['named-a.mp3','named-b.mp3'],
      stalker:['loadula-a.mp3','loadula-b.mp3']
    }
  }},
  CCG_ASSET_OVERRIDES:{audio:{music:{playlists:{
    normal:['explore-a.mp3','explore-b.mp3'],
    danger:['danger-a.mp3','danger-b.mp3'],
    sanctuary:['safe-a.mp3','safe-b.mp3'],
    named:['named-a.mp3','named-b.mp3'],
    stalker:['loadula-a.mp3','loadula-b.mp3']
  }}}},
  CCG_ADMIN_AUDIO:{},
  addEventListener(name,fn){
    if(!eventListeners.has(name))eventListeners.set(name,[]);
    eventListeners.get(name).push(fn);
  },
  dispatchEvent(event){
    for(const fn of eventListeners.get(event.type)||[]){
      fn(event);
      if(event.__stopped)break;
    }
  }
};
const sandbox={
  window:fakeWindow,
  Audio:FakeAudio,
  URL,location:{href:"https://www.cheekycommodoregamer.co.uk/arcade/c64-dungeon-carnage/",hostname:"www.cheekycommodoregamer.co.uk",protocol:"https:"},
  navigator:{webdriver:false,userAgent:"Mozilla/5.0 Chrome/140.0 Safari/537.36"},
  performance:{now:()=>0},
  setInterval:()=>1,
  clearInterval:()=>{},
  setTimeout:()=>1,
  clearTimeout:()=>{},
  console
};
vm.runInNewContext(patch,sandbox,{filename:'lost-sizzler-playlist-audio.js'});
const playingCount=()=>FakeAudio.instances.filter(audio=>!audio.paused).length;

await fakeWindow.CCGSound.start();
await Promise.resolve();
assert(FakeAudio.instances.length===1,'Starting Exploration should create exactly one music instance.');
assert(playingCount()===1,'Exactly one music element may play after startup.');
const exploration=FakeAudio.instances[0];
exploration.currentTime=47.25;

fakeWindow.CCGSound.setRoomMood('normal');
fakeWindow.CCGSound.setRoomMood('archive');
fakeWindow.CCGSound.setRoomMood('normal');
await Promise.resolve();
assert(FakeAudio.instances.length===1,'Room/corridor Exploration requests must not create a replacement track.');
assert(FakeAudio.instances[0]===exploration,'Corridors must keep the exact same Exploration Audio object.');
assert(exploration.currentTime===47.25,'Corridor entry must not reset Exploration playback position.');

fakeWindow.CCGSound.setRoomMood('danger');
await Promise.resolve();
assert(playingCount()===1,'Danger music must replace Exploration without overlap.');
const danger=FakeAudio.instances[1];
danger.currentTime=31.5;
fakeWindow.CCGSound.setRoomMood('normal');
await Promise.resolve();
assert(FakeAudio.instances.length===2,'Returning from Danger must reuse Exploration, not create another track.');
assert(exploration.currentTime===47.25,'Exploration must resume from its saved position.');
fakeWindow.CCGSound.setRoomMood('danger');
await Promise.resolve();
assert(FakeAudio.instances.length===2,'Re-entering Danger must reuse its paused track.');
assert(FakeAudio.instances[1]===danger,'Danger must keep the same Audio object.');
assert(danger.currentTime===31.5,'Danger must resume from its saved position.');

fakeWindow.CCGSound.setRoomMood('sanctuary');
await Promise.resolve();
assert(playingCount()===1,'Sanctuary music must replace the prior mood without overlap.');
const sanctuary=FakeAudio.instances[2];
sanctuary.currentTime=12.75;
fakeWindow.CCGSound.setRoomMood('normal');
await Promise.resolve();
fakeWindow.CCGSound.setRoomMood('sanctuary');
await Promise.resolve();
assert(FakeAudio.instances.length===3,'Re-entering Sanctuary must reuse its paused track.');
assert(FakeAudio.instances[2]===sanctuary&&sanctuary.currentTime===12.75,'Sanctuary must resume its saved track/time.');

fakeWindow.CCGSound.setRoomMood('named');
await Promise.resolve();
assert(playingCount()===1,'Named-enemy music must remain the only playing element.');
const named=FakeAudio.instances[3];
named.currentTime=8.5;
fakeWindow.CCGSound.setRoomMood('normal');
await Promise.resolve();
fakeWindow.CCGSound.setRoomMood('named');
await Promise.resolve();
assert(FakeAudio.instances.length===4,'Re-entering Named Enemy music must reuse its paused track.');
assert(FakeAudio.instances[3]===named&&named.currentTime===8.5,'Named Enemy music must resume its saved track/time.');

fakeWindow.CCGSound.setRoomMood('normal');
await Promise.resolve();
fakeWindow.CCGSound.setStalkerNear(true);
await Promise.resolve();
assert(playingCount()===1,'Count Loadula music must stop every competing theme before it plays.');
const stalker=FakeAudio.instances[4];
stalker.currentTime=19.25;
fakeWindow.CCGSound.setStalkerNear(false);
await Promise.resolve();
fakeWindow.CCGSound.setStalkerNear(true);
await Promise.resolve();
assert(FakeAudio.instances.length===5,'Re-entering Count Loadula music must reuse its paused track.');
assert(FakeAudio.instances[4]===stalker&&stalker.currentTime===19.25,'Count Loadula music must resume its saved track/time.');

fakeWindow.CCGSound.sfx('room');
assert(!sfxCalls.includes('room'),'Room-entry boundary cue must be suppressed.');
fakeWindow.CCGSound.sfx('pickup');
assert(sfxCalls.includes('pickup'),'Normal gameplay SFX must remain available.');
fakeWindow.CCGSound.setDanger(.9);
assert(legacyDangerCalls===0,'Legacy per-frame danger intensity must not reach the old music engine.');

let legacyAdminRefreshCalls=0;
fakeWindow.addEventListener('ccg:admin-audio-ready',()=>{legacyAdminRefreshCalls++});
const adminReadyEvent={type:'ccg:admin-audio-ready',stopImmediatePropagation(){this.__stopped=true}};
fakeWindow.dispatchEvent(adminReadyEvent);
await Promise.resolve();
assert(legacyAdminRefreshCalls===0,'Playlist handler must block the old admin stop/start refresh listener.');
assert(FakeAudio.instances.length===5,'Admin readiness must not recreate any persistent music state.');

fakeWindow.CCGSound.setStalkerNear(false);
fakeWindow.CCGSound.setRoomMood('normal');
await Promise.resolve();
exploration.emit('ended');
await Promise.resolve();
assert(FakeAudio.instances.length===6,'Natural Exploration completion must advance to another track.');
assert(FakeAudio.instances[5].url!==exploration.url,'Natural advance should avoid an immediate Exploration repeat.');


const uploadedNormal="https://lcslgxpgmttaexsorxik.supabase.co/storage/v1/object/public/arcade-assets/music/exploration-01.mp3";
const uploadedDanger=uploadedNormal.replace("exploration-01","combat-01");
const beforeReady=FakeAudio.instances.length,oldNormal=FakeAudio.instances.at(-1);
fakeWindow.CCG_ASSET_OVERRIDES.audio.music.playlists.normal=[uploadedNormal];
fakeWindow.CCG_ASSET_OVERRIDES.audio.music.playlists.danger=[uploadedDanger];
const ready=()=>fakeWindow.dispatchEvent({type:"ccg:admin-audio-ready",stopImmediatePropagation(){this.__stopped=true}});
ready();await Promise.resolve();
const customNormal=FakeAudio.instances.at(-1);
assert(customNormal.url===uploadedNormal,"A production playlist update must immediately replace the previous exploration track.");
assert(oldNormal.paused&&playingCount()===1,"Replacing production music must stop the old track without overlap.");
assert(customNormal.loop===true,"Uploaded Supabase tracks must retain local looping to avoid repeated downloads.");
customNormal.currentTime=23.75;ready();await Promise.resolve();
assert(FakeAudio.instances.length===beforeReady+1&&customNormal.currentTime===23.75,"Repeated readiness for unchanged uploaded sources must preserve Audio object and position.");
fakeWindow.CCGSound.setRoomMood("danger");await Promise.resolve();
assert(FakeAudio.instances.at(-1).url===uploadedDanger&&danger.paused&&playingCount()===1,"A parked production category must refresh when its uploaded source changes.");
fakeWindow.CCGSound.setRoomMood("normal");await Promise.resolve();
assert(!customNormal.paused&&customNormal.currentTime===23.75&&playingCount()===1,"Uploaded exploration must resume from its saved time after combat.");

FakeAudio.rejectOnce.add(uploadedDanger);
fakeWindow.CCGSound.setRoomMood("danger");
await Promise.resolve();await Promise.resolve();
let mobileState=fakeWindow.CCGLostSizzlerPlaylistAudio.getState();
assert(mobileState.pendingGestureState==="danger","A mobile play rejection must retain the uploaded Danger state for gesture recovery.");
assert(mobileState.fallbackActive===false,"A mobile play rejection must not start the legacy generated-music fallback when an uploaded playlist exists.");
assert(legacyFallbackCalls===0,"The legacy generated music engine must remain unused while uploaded production music owns the requested state.");

fakeWindow.dispatchEvent({type:"touchstart"});
await Promise.resolve();await Promise.resolve();
mobileState=fakeWindow.CCGLostSizzlerPlaylistAudio.getState();
assert(mobileState.pendingGestureState==="","The next mobile touch must clear pending uploaded-music recovery.");
assert(mobileState.fallbackActive===false,"Gesture recovery must keep the legacy fallback stopped.");
assert(FakeAudio.instances.at(-1).url===uploadedDanger&&!FakeAudio.instances.at(-1).paused,"The next mobile touch must restart the uploaded Danger track rather than legacy music.");

// R155: the game's actual sound toggle must also stop the separately
// owned victory music. Do not alter earlier gameplay playlist assertions.
let creditsMuteStops=0;
fakeWindow.CCGEndCreditsMusic={stop(){creditsMuteStops++}};
assert(fakeWindow.CCGSound.toggle()===false,'Sound toggle must switch the shared game to mute.');
assert(creditsMuteStops===1,'Muting must stop an already-playing victory cue immediately.');
assert(playingCount()===0,'Muting must still stop all existing dungeon playlist tracks.');
assert(fakeWindow.CCGSound.toggle()===true,'Sound toggle must restore the established game setting.');
assert(creditsMuteStops===1,'Unmuting must not stop the victory cue again.');

// The existing MUSIC LEVEL slider must propagate its compensated value into
// the separate credits owner, including explicit zero percent.
const creditsSliderLevels=[];
fakeWindow.CCGEndCreditsMusic.syncVolume=value=>creditsSliderLevels.push(value);
fakeWindow.CCGSound.setMusicLevel(0);
assert(creditsSliderLevels.at(-1)===0,'Music Level 0% must propagate to the credits owner.');
fakeWindow.CCGSound.setMusicLevel(.075);
assert(Math.abs(creditsSliderLevels.at(-1)-.15)<1e-8,'Saved Music Level 30% must propagate with the established gain compensation.');
assert(Math.abs(fakeWindow.CCGSound.getMusicLevel()-.15)<1e-8,'Credits should read the active playlist music level on first playback.');

console.log('Lost Sizzler multi-track playlist, mobile recovery and late uploaded soundtrack contracts passed.');



/* The production site must play uploaded songs normally; automated CI, local
 * browser tests, and authorised offline packages must never fetch Supabase
 * Storage tracks pinned in asset-overrides.js. */
async function egressFixture({hostname,protocol,webdriver,userAgent,itchPackage}){
  const callbacks=[];
  const custom={audio:{music:{
    exploration:uploadedNormal,
    playlists:{normal:[uploadedNormal]}
  }}};
  const fake={
    CCGSound:{start:async()=>true,startMusic(){},stopMusic(){},isEnabled:()=>true},
    CCG_AUDIO_ASSETS:{music:{playlists:{normal:["assets/audio/music/exploration.wav"]}}},
    CCG_ASSET_OVERRIDES:custom,
    CCG_ADMIN_AUDIO:{},
    CCGDungeonCarnageItchPackage:itchPackage,
    addEventListener:(name,fn)=>callbacks.push([name,fn])
  };
  const location={
    href:`${protocol}//${hostname.includes(":")&&!hostname.startsWith("[")?`[${hostname}]`:hostname}/arcade/c64-dungeon-carnage/`,
    protocol,hostname
  };
  const sandbox={
    window:fake,location,URL,Audio:FakeAudio,
    navigator:{webdriver,userAgent},
    performance:{now:()=>0},
    setInterval:()=>1,clearInterval(){},setTimeout:()=>1,clearTimeout(){},
    console
  };
  const firstAudio=FakeAudio.instances.length;
  vm.runInNewContext(patch,sandbox,{filename:"lost-sizzler-playlist-audio.js"});
  await fake.CCGSound.start();
  await Promise.resolve();
  const sources=Array.from(fake.CCGLostSizzlerPlaylistAudio.getPlaylist("normal"));
  const played=FakeAudio.instances.slice(firstAudio);
  assert(played.length===1&&sources.includes(played[0].url),"Actual playback must construct exactly one selected track.");
  return sources;
}
const site={hostname:"www.cheekycommodoregamer.co.uk",protocol:"https:",webdriver:false,userAgent:"Mozilla/5.0 Chrome/140.0 Safari/537.36",itchPackage:false};
const uploaded=await egressFixture(site);
assert(uploaded.includes(uploadedNormal),"Real website players must retain the published production soundtrack.");
for(const hostname of ["[::ffff:126.255.255.255]","[::ffff:128.0.0.1]","[2001:db8::1]"]){
  assert((await egressFixture({...site,hostname})).includes(uploadedNormal),hostname+" must retain non-local uploaded music.");
}
for(const [label,environment] of [
  ["headless browser on production hostname",{...site,webdriver:true,userAgent:"HeadlessChrome/140"}],
  ["webdriver alone on public hostname",{...site,webdriver:true}],
  ["headless user agent without webdriver",{...site,userAgent:"HeadlessChrome/140"}],
  ["localhost with webdriver flag disabled",{...site,hostname:"127.0.0.1"}],
  ["bracketed IPv6 localhost with webdriver disabled",{...site,hostname:"[::1]",protocol:"http:"}],
  ["IPv6 loopback without brackets",{...site,hostname:"::1",protocol:"http:"}],
  ["bracketed IPv6 bind-all without webdriver",{...site,hostname:"[::]",protocol:"http:"}],
  ["IPv6 bind-all without brackets or webdriver",{...site,hostname:"::",protocol:"http:"}],
  ...["[::ffff:127.0.0.1]","[::ffff:7f00:1]","::ffff:7f00:2","[::ffff:127.255.255.254]","[::ffff:7fff:fffe]","[::ffff:0.0.0.0]","[0:0:0:0:0:0:0:1]","[0:0:0:0:0:0:0:0]"].map(hostname=>["mapped/expanded local IPv6 "+hostname,{...site,hostname,protocol:"http:"}]),
  ["exact localhost without webdriver",{...site,hostname:"localhost",webdriver:false,protocol:"http:"}],
  ["trailing-dot localhost without webdriver",{...site,hostname:"localhost.",webdriver:false,protocol:"http:"}],
  ["trailing-dot localhost subdomain",{...site,hostname:"play.localhost.",webdriver:false,protocol:"http:"}],
  ["trailing-dot IPv4 localhost",{...site,hostname:"127.0.0.2.",webdriver:false,protocol:"http:"}],
  ["alternate IPv4 loopback 127.0.0.2",{...site,hostname:"127.0.0.2",protocol:"http:"}],
  ["upper IPv4 loopback range",{...site,hostname:"127.255.255.254",protocol:"http:"}],
  ["nested localhost domain",{...site,hostname:"play.localhost",protocol:"http:"}],
  ["local bind-all host",{...site,hostname:"0.0.0.0",protocol:"http:"}],
  ["headless on localhost with test asset flag irrelevant",{...site,hostname:"localhost",webdriver:true}],
  ["offline itch/desktop release",{...site,itchPackage:true}],
  ["local file executable",{...site,protocol:"file:"}]
]){
  const sources=await egressFixture(environment);
  assert(!sources.some(url=>/\.supabase\.co\/storage\/v1\/object\//i.test(url)),label+" requested billable Supabase audio.");
  assert(sources.includes("assets/audio/music/exploration.wav"),label+" must use its bundled authored track.");
}
console.log("Dungeon audio egress contracts passed: zero Supabase Storage music for automation/local/itch/file, live production preserved.");
