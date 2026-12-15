import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
import path from "node:path";
import vm from "node:vm";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const read=p=>readFileSync(path.join(root,p));
const manifest=JSON.parse(read("assets/asset-manifest.json"));
const record=manifest.images?.visualOverhaul?.r135FreeCommercial;
const originalHashes=["df188678f04d6f1875e4c485fcf089d2fdf88cb004b99447a9d87fda48b05fac","b3ee6b134fef678b2c345b56e747b0a291b987bf59bc6886e692993ee1ae47b3","8e52b060fc94ad04d8a33a5646da849e51780c221256b596a42fd1ad81b8ab9d"];
const originalPaths=["assets/pixel/user-r135/will-tice-chest-0.png","assets/pixel/user-r135/will-tice-chest-1.png","assets/pixel/user-r135/will-tice-chest-2.png"];
assert.equal(record?.creator,"Will Tice","Original creator credit is required");
assert.match(record?.license||"",/Free commercial game use/);
assert.match(record?.license||"",/NOT CC0/);
assert.match(record?.license||"",/standalone reusable asset redistribution prohibited/);
assert.equal(record?.sourceArchiveSHA256,"9945dd9eb7e0a8848c5a7797319a9b18bcc60808ee886ff1d747ed59cd7ee002");
assert.deepEqual(record?.activeChestFrames,originalPaths);
assert.deepEqual(record?.activeFrameSHA256,originalHashes);
const overrides=read("js/asset-overrides.js").toString("utf8");
const render=read("js/game-render.js").toString("utf8");
const credits=read("assets/THIRD-PARTY-ART-CREDITS.md").toString("utf8");
const provenance=read("assets/pixel/user-r135/PROVENANCE.md").toString("utf8");
assert.match(credits,/Will Tice/);
const finalUi=read("js/v10-4-final-ui.js").toString("utf8");
assert.match(finalUi,/<b>ARTWORK CREDIT<\/b><span>Treasure chest artwork: Will Tice/,"Required creator attribution must be visible in the game's completion credits");
assert.match(finalUi,/if\(!campaignComplete\(\)\)\{existing\?\.remove\(\);return\}/,"Artwork credit must remain confined to the canonical completion screen");
assert.match(finalUi,/SPECIAL THANKS/,"Existing Patreon and supporter credits must be preserved");

assert.match(provenance,/free-commercial/);
for(let i=0;i<3;i++){
  const source=originalPaths[i],bytes=read(source);
  const hash=createHash("sha256").update(bytes).digest("hex");
  assert.equal(hash,originalHashes[i],"Unverified chest binary must be rejected: "+i);
  assert.equal(bytes.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
  assert.equal(bytes.readUInt32BE(16),32);
  assert.equal(bytes.readUInt32BE(20),32);
  assert.ok(overrides.includes(`chestFrame${i}:"${source}"`));
  assert.ok(provenance.includes(hash));
}
assert.match(render,/chestFrames:\s*\[/,"Original frame-based chest renderer must remain");
assert.ok(render.includes('chestReplacement:make(selected("chestSheet"))'),"Explicit owner chest-sheet precedence must remain");
assert.ok(render.includes("frameArtReady=frameSet.length===3"),"Fallback remains when any chest frame does not load");
assert.match(render,/const opened=Boolean\(c\.opened\|\|c\.openedAt\)/,"Visual opening phase must derive from actual chest state");
assert.match(render,/phase=visual\.opened\?visual\.phase:0/,"Opening phase remains state-driven");
assert.match(render,/const index=phase===0\?0:phase===1\?1:2/,"Authored frame sequence");
assert.match(render,/emptyReady&&phase>=2\?emptyFrames\[phase===2\?1:2\]:frames\[index\]/,"Depleted frame choice and original fallback");
assert.ok(render.includes("drawAnimatedChestFallback"),"Rich Canvas chest fallback must remain present");

const from=render.indexOf("function r290DrawChestPresentation(");
const to=render.indexOf("\nfunction label(",from);
assert.ok(from>0 && to>from,"Real chest renderer must remain accessible");
const drawSource=render.slice(from,to)+"\ndrawChests();";
const approvedFrames=[0,1,2].map(i=>({name:"r135-"+i,complete:true,naturalWidth:32,naturalHeight:32}));
function probeDraw({now=2000,openedAt=0,opened=false,active=true,reduced=false,emptyFrames=[],locked=false,visible=true,inView=true,rarity="COMMON",near=false,frames=approvedFrames,custom=null,legacy={name:"legacy",complete:true,naturalWidth:160,naturalHeight:96}}={}){
  const drawn=[],rects=[],labels=[],rarities=[];
  let richFallback=0;
  const ctx={save(){},restore(){},beginPath(){},ellipse(){},fill(){},rect(){},clip(){},strokeRect(){},fillRect(x,y,w,h){rects.push({x,y,w,h,fill:this.fillStyle});},drawImage(image){drawn.push(image?.name||"unknown");}};
  const context={
    ctx,performance:{now:()=>now},
    lostSizzlerPixelAssets:{chestFrames:frames,chestReplacement:custom,chests:legacy,chestEmptyFrames:emptyFrames},
    dungeonReducedMotion:()=>reduced,
    dungeonRenderRichFx:()=>true,
    host:{chests:[{x:4,y:4,active,locked,opened,openedAt,loot:{rarity}}]},
    focus:{},PGR:{colourForRarity(x){rarities.push(x);return "#fff";}},P:{gold:"#ffa"},C:{tile:42},
    ws:(x,y)=>({x:x*42,y:y*42}),tileInRenderView:()=>inView,visibleTo:()=>visible,
    md:()=>near?1:999,label(...args){labels.push(args);},drawAnimatedChestFallback(){richFallback++;},
    chestRenderDiagnostics:{assetFrames:0,richFallbackFrames:0},Math
  };
  vm.runInNewContext(drawSource,context,{timeout:1000});
  return {drawn,rects,labels,rarities,mode:context.chestRenderDiagnostics.lastMode,richFallback};
}
assert.deepEqual(probeDraw().drawn,["r135-0"],"Unopened chests must use the closed source frame");
assert.deepEqual(probeDraw({openedAt:1850}).drawn,["r135-1"],"Opening chests must use the transitional frame");
assert.deepEqual(probeDraw({openedAt:1380}).drawn,["r135-2"],"Opened chests must use the fully opened frame");
const brokenFrames=[approvedFrames[0],{...approvedFrames[1],complete:false},approvedFrames[2]];
assert.deepEqual(probeDraw({frames:brokenFrames}).drawn,["legacy"],"Failed chest sprite must keep V10.34 sheet fallback");
assert.equal(probeDraw({frames:brokenFrames,legacy:null}).richFallback,1,"Missing assets must keep drawn Canvas fallback");
assert.deepEqual(probeDraw({custom:{name:"owner-custom",complete:true,naturalWidth:160,naturalHeight:96}}).drawn,["owner-custom"],"Explicit owner sheet must preserve precedence");

// These probes execute the real drawChests() function, not a reimplemented
// animation: locked overlays, rarity feedback and visibility must survive R135.
assert.deepEqual(probeDraw({locked:true}).drawn,["r135-0"],"Locked chest artwork must still render");
assert.ok(probeDraw({locked:true}).rects.some(r=>r.w===Math.round(42*.12)&&r.h===Math.round(42*.13)&&r.fill==="#ffa"),"Locked chest retains a gold padlock");
assert.equal(probeDraw().rects.filter(r=>r.w===Math.round(42*.12)&&r.h===Math.round(42*.13)&&r.fill==="#ffa").length,0,"Unrestricted chest must not render a lock");
assert.deepEqual(probeDraw({active:false}).drawn,[],"Inactive unopened chests stay hidden");
assert.deepEqual(probeDraw({active:false,openedAt:1800}).drawn,["r135-1"],"Opened inactive chest remains visible during opening");
assert.deepEqual(probeDraw({visible:false}).drawn,[],"Chests outside discovered visibility remain hidden");
assert.deepEqual(probeDraw({inView:false}).drawn,[],"Off-camera chests avoid drawing");
assert.deepEqual(probeDraw({rarity:"GOLD",near:true}).drawn,["r135-0"],"Rare chests retain the same frame sequence");
assert.equal(probeDraw({locked:true,near:true}).labels[0]?.[0],"LOCKED DUNGEON CHEST","Locked chest retains its interaction label");
assert.equal(probeDraw({active:false,openedAt:1800,near:true}).labels[0]?.[0],"CHEST OPENED","Opened chest retains its completion label");

const emptyFrames=[0,1,2].map(i=>({name:"empty-"+i,complete:true,naturalWidth:16,naturalHeight:16}));
assert.deepEqual(probeDraw({active:false,openedAt:1990,emptyFrames}).drawn,["r135-0"],"Initial opening retains closed artwork");
assert.deepEqual(probeDraw({active:false,openedAt:1850,emptyFrames}).drawn,["r135-1"],"Opening retains transitional artwork");
assert.deepEqual(probeDraw({active:false,openedAt:1675,emptyFrames}).drawn,["empty-1"],"Depleted transitional frame");
assert.deepEqual(probeDraw({active:false,opened:true,openedAt:1350,emptyFrames}).drawn,["empty-2"],"Depleted chest stays visible");
assert.deepEqual(probeDraw({active:false,opened:true,emptyFrames}).drawn,["empty-2"],"Restored opened state does not require a timestamp");
assert.deepEqual(probeDraw({active:false,opened:true,openedAt:1990,reduced:true,emptyFrames}).drawn,["empty-2"],"Reduced-motion chest settles immediately");
assert.equal(probeDraw({active:false,opened:true,openedAt:1000,emptyFrames}).rects.length,0,"Depleted chest does not continually emit rewards");
assert.deepEqual(probeDraw({active:false,opened:true,openedAt:1000,emptyFrames:[...emptyFrames.slice(0,2)]}).drawn,["r135-2"],"Missing empty sprites preserve approved original frames");
assert.deepEqual(probeDraw({active:false,opened:true,openedAt:1000,emptyFrames,custom:{name:"owner-custom",complete:true,naturalWidth:160,naturalHeight:96}}).drawn,["owner-custom"],"Owner override retains precedence after opening");
console.log("R135/R286 free-commercial chest source, original animation, depleted state, lock, rarity, visibility and fallbacks PASS");
