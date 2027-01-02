#!/usr/bin/env node
"use strict";
// Executes the real catalogue LOAD function in a synthetic browser context.
// SHA test doubles exercise the LOAD trigger, not a claim of CRT byte validity.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInContext, createContext } from "node:vm";
// Keep the new local disk qualification in the existing hosted Arena workflow.
import "./high-score-arena-owner-d64-boot.test.mjs";
import { isVerifiedSierraCrossfireCrt, SIERRA_CROSSFIRE_CRT }
  from "../js/ccg-c64/game-catalog.js";

const app=readFileSync(new URL("../js/ccg-c64/app.js",import.meta.url),"utf8");
const start=app.indexOf("async function loadSelectedLibraryEntry() {");
const end=app.indexOf('loadAnyMediaButton?.addEventListener("click"',start);
assert(start>=0 && end>start,"The existing LOAD function must stay identifiable");
const sierra={...SIERRA_CROSSFIRE_CRT,approved:true,preferOverOtherFormats:true};
const tron={id:"archive-02122",title:"Crossfire - Tron",format:"prg",dataBase64:"AA=="};
const oldPrg={id:"archive-02121",title:"Crossfire",format:"prg",dataBase64:"AA=="};
const other={id:"another",title:"Another C64 Game",format:"prg",dataBase64:"AA=="};
const all=[sierra,tron,oldPrg,other];
const site="https://www.cheekycommodoregamer.co.uk";
const fixtureBytes=new Uint8Array(SIERRA_CROSSFIRE_CRT.bytes);
const digestBytes=Uint8Array.from(Buffer.from(SIERRA_CROSSFIRE_CRT.sha256,"hex"));
let mounts=0,queuings=0,queueSucceeds=true,mountMedia=null,fetches=0;
const context=createContext({
  onlineLibraryLoadingGame:false,
  selectedLibraryEntryId:null,
  onlineLibraryEntries:all,
  onlineLibraryStatus:{textContent:""},
  stageNote:{textContent:""},
  onlineLibraryPackCache:new Map(),
  onlineLibraryDiskIndex:0,
  activeLibraryEntryId:null,
  pendingMedia:null,
  window:{location:{origin:site,href:site+"/emulator/c64/",search:""}},
  URL,
  crypto:{subtle:{
    async digest(algorithm,bytes){
      assert.equal(algorithm,"SHA-256");
      assert.equal(bytes.byteLength,SIERRA_CROSSFIRE_CRT.bytes);
      return digestBytes.slice().buffer;
    }
  }},
  Uint8Array, // A single realm is sufficient for these mocked media bytes.
  isVerifiedSierraCrossfireCrt,
  async fetch(url){
    fetches++;
    assert.equal(url,site+SIERRA_CROSSFIRE_CRT.url);
    return {ok:true,async arrayBuffer(){return fixtureBytes.slice().buffer}};
  },
  decodeLibraryBase64(){return Uint8Array.of(1,8,1)},
  setLibrarySuggestionsOpen(){},
  refreshOnlineLibrarySuggestions(){},
  updateSelectedLibraryGame(){},
  updateOnlineDiskUi(){},
  configureJump(){},
  async queueMedia(media){
    queuings++;
    assert(media?.bytes instanceof Uint8Array);
    return queueSucceeds;
  },
  mountSelectedArenaPreview(entry,bytes){
    mounts++;
    mountMedia={entry,bytes};
  }
});
runInContext(app.slice(start,end)+"\nglobalThis.load=loadSelectedLibraryEntry;",context);
async function selectAndLoad(entry){
  context.selectedLibraryEntryId=entry.id;
  await context.load();
}
await selectAndLoad(other);
await selectAndLoad(tron);
await selectAndLoad(oldPrg);
assert.equal(mounts,0,"Normal PRG, Atlantis and Tron must never mount Sierra Arena");
assert.equal(fetches,0,"Non-Sierra games do not fetch the CRT");
await selectAndLoad(sierra);
assert.equal(context.onlineLibraryStatus.textContent,"GAME STARTED");
assert.equal(mounts,1,"Sierra CRT must auto-mount even without URL flags");
assert.equal(mountMedia.entry.id,SIERRA_CROSSFIRE_CRT.id);
assert.equal(mountMedia.bytes.byteLength,SIERRA_CROSSFIRE_CRT.bytes);
assert.equal(fetches,1);
queueSucceeds=false;
await selectAndLoad(sierra);
assert.equal(mounts,1,"Failed/emulator-unavailable LOAD must not mount Arena");
queueSucceeds=true;
const invalid={...sierra,id:"spoofed-sierra",sha256:"f".repeat(64)};
context.onlineLibraryEntries=[...all,invalid];
await selectAndLoad(invalid);
assert.equal(context.onlineLibraryStatus.textContent,"LOAD FAILED");
assert.equal(mounts,1,"Mismatched CRT SHA must never mount Arena");
assert.equal(queuings,5,"Wrong SHA fails before emulator media is queued");
console.log("Crossfire normal LOAD auto-mount, Tron isolation and digest refusal passed.");

// The existing C64 reset action must restore the local Aztec cabinet after
// disposing the old score reader, without loading media or enabling ranking.
const resetStart=app.indexOf("function resetMachine() {");
const resetEnd=app.indexOf("function setWarpLoad(value)",resetStart);
assert(resetStart>=0&&resetEnd>resetStart);
const aztec={id:"owner-crt-more-aztec-challenge",format:"crt"};
function resetFixture({entry=aztec,activeTouchProfile=null,media=true,running=true,session="library:"+entry.id,catalogued=true}={}){
 const events=[],bytes=new Uint8Array(65728);
 const ctx=createContext({
  activeTouchProfile,releaseAllInput(){events.push("release");},
  running,machine:{reset(){events.push("reset");}},paused:true,warpLoadActive:true,frameAccumulator:1,lastFrameTime:1,
  activeLibraryEntryId:entry.id,currentSessionGame:{gameKey:session},mountedCartridge:media?{kind:"crt",bytes}:null,
  mountedTape:null, localDiskBoot:{canRestart(){return false;}}, onlineLibraryEntries:catalogued?[entry]:[],Uint8Array,machineState:{},stageNote:{},vault:{snapshot(){return {};}},
  clearArenaPreview(){events.push("dispose");},cancelAutoStart(){},resetAudioForMachine(){},setAudioPaused(){},
  applyJoystickInput(){},setControlState(){},
  mountSelectedArenaPreview(e,b,options){assert.equal(e,entry);assert.equal(b,bytes);assert.equal(options,undefined,"ordinary RESET never certifies fresh ranked boot");events.push("remount");}
 });
 runInContext(app.slice(resetStart,resetEnd)+"\nglobalThis.reset=resetMachine;",ctx);
 ctx.reset();
 return events;
}
assert.deepEqual(resetFixture(),["dispose","reset","remount"]);
assert.deepEqual(resetFixture({entry:{id:"owner-crt-more-paradroid"}}),["dispose","reset"]);
// An active touch layout must release held inputs before a machine reset.
const dropzoneReset={entry:{id:"owner-crt-more-dropzone"},activeTouchProfile:[{code:"Space"},{code:"KeyC"}]};
assert.deepEqual(resetFixture(dropzoneReset),["dispose","release","reset"]);
assert.deepEqual(resetFixture({...dropzoneReset,running:false}),[]);
assert.deepEqual(resetFixture({media:false}),["dispose","reset"]);
assert.deepEqual(resetFixture({session:"session:other"}),["dispose","reset"]);
assert.deepEqual(resetFixture({catalogued:false}),["dispose","reset"]);
assert.deepEqual(resetFixture({running:false}),[]);
console.log("Aztec local cabinet remount after native reset and isolation checks passed.");

const aztecEntry={id:"owner-crt-more-aztec-challenge",title:"Aztec Challenge",format:"crt",filename:"aztec-challenge.crt",url:"/emulator/c64/media/cartridge-replacements/aztec-challenge.crt",bytes:65728,sha256:"5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795",approved:true};
const aztecBytes=new Uint8Array(aztecEntry.bytes);
const aztecLoads=[];
let aztecQueue=true;
const aztecCtx=createContext({
 onlineLibraryLoadingGame:false,selectedLibraryEntryId:aztecEntry.id,onlineLibraryEntries:[aztecEntry],onlineLibraryStatus:{},stageNote:{},
 onlineLibraryPackCache:new Map(),onlineLibraryDiskIndex:0,activeLibraryEntryId:null,pendingMedia:null,
 window:{location:{origin:site,href:site+"/emulator/c64/",search:"?arena-pilot=1"}},URL,Uint8Array,
 crypto:{subtle:{async digest(algorithm,bytes){assert.equal(algorithm,"SHA-256");assert.equal(bytes.length,aztecEntry.bytes);return Uint8Array.from(Buffer.from(aztecEntry.sha256,"hex")).buffer;}}},
 isVerifiedSierraCrossfireCrt,isFutureArenaCabinetEntry:e=>e.id===aztecEntry.id,
 async fetch(url){assert.equal(url,site+aztecEntry.url);return {ok:true,async arrayBuffer(){return aztecBytes.slice().buffer;}};},
 setLibrarySuggestionsOpen(){},refreshOnlineLibrarySuggestions(){},updateSelectedLibraryGame(){},updateOnlineDiskUi(){},configureJump(){},
 async queueMedia(media,opts){assert.equal(media.gameKey,"library:"+aztecEntry.id);assert.equal(opts.freshBoot,true);return aztecQueue;},
 mountSelectedArenaPreview(entry,bytes,opts){assert.equal(entry,aztecEntry);assert.equal(bytes.length,aztecEntry.bytes);aztecLoads.push(opts.freshArenaBoot);}
});
runInContext(app.slice(start,end)+"\nglobalThis.load=loadSelectedLibraryEntry;",aztecCtx);
await aztecCtx.load();assert.deepEqual(aztecLoads,[true]);assert.equal(aztecCtx.onlineLibraryStatus.textContent,"GAME STARTED");
aztecQueue=false;await aztecCtx.load();assert.deepEqual(aztecLoads,[true]);
const html=readFileSync(new URL("../emulator/c64/index.html",import.meta.url),"utf8");
assert.equal((html.match(/window\.CCG_ARENA_TOP5_AZTEC_ENABLED\s*=\s*false;/g)||[]).length,1);
assert(!/window\.CCG_ARENA_TOP5_AZTEC_ENABLED\s*=\s*true/.test(html));
assert.equal((app.match(/freshArenaBoot: true/g)||[]).length,1,"only successful fresh library LOAD certifies boot");
assert(app.includes("window.CCG_ARENA_TOP5_ENABLED===true && window.CCG_ARENA_TOP5_AZTEC_ENABLED===true"));
console.log("Aztec dedicated default-off flag; only genuine fresh library LOAD certifies boot.");

assert.equal((html.match(/window\.CCG_ARENA_TOP5_AZTEC_PILOT_ENABLED\s*=\s*false;/g)||[]).length,1);
assert(!/window\.CCG_ARENA_TOP5_AZTEC_PILOT_ENABLED\s*=\s*true/.test(html));
assert(app.includes("window.CCG_ARENA_TOP5_ENABLED===true && window.CCG_ARENA_TOP5_AZTEC_PILOT_ENABLED===true"));
console.log("Aztec private pilot default-off and fresh LOAD-only.");
