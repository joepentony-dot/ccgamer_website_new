import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,"..");
const read=relative=>fs.readFileSync(path.join(root,relative),"utf8");

const main=read("js/game-main.js");
const play=read("js/game-play.js");
const config=read("js/config.js");
const deathCache=read("js/v10-4-death-cache.js");
const progressionRecovery=read("js/v10-41-progression-recovery.js");
const sanctuary=read("js/v10-41-sanctuary-azalea.js");
const radar=read("js/game-render.js");
const map=read("js/v10-41-solo-full-map.js");
const loader=read("js/version-check.js");
const index=read("index.html");

assert.match(main,/UI\.sound\.addEventListener\("click",toggleSound\)/,"sound/music must remain available from the top-corner button");
assert.doesNotMatch(main,/KeyM[^\n]*toggleSound|toggleSound[^\n]*KeyM/,"M must never toggle sound in the core keyboard handler");
assert.match(index,/M MAP/,"published keyboard help must identify M as the map key");
assert.doesNotMatch(index,/M SOUND/,"published keyboard help must not advertise M sound");

assert.match(map,/document\.fullscreenElement/,"full map must mount inside the active fullscreen element");
assert.match(map,/function clearMovementState/,"opening/closing the map must clear held movement state");
assert.match(map,/const MAP_MODE="fullmap"/,"full map must use a dedicated non-playing mode while visible");
assert.match(play,/if\(mode!=="playing"\)\{fireBuffer1=fireBuffer2=0;return\}/,"every non-playing mode, including the full map, must freeze simulation updates");
assert.match(map,/progressionRecoveryMarkers/,"full map must draw returned progression-item markers");
assert.match(map,/drawMarker\(context,p1,"#6cecff"/,"full map must draw the player marker");

assert.match(config,/name:"AZALEA"/,"AZALEA must replace Parsnip Celery in the active named-enemy roster");
assert.doesNotMatch(config,/name:"Parsnip Celery"/,"Parsnip Celery must no longer exist in the active named-enemy roster");
assert.match(sanctuary,/function drawAzalea/,"AZALEA must have a dedicated pixel-art renderer");
assert.match(sanctuary,/name!=="AZALEA"/,"AZALEA renderer must be isolated to that named enemy");

assert.match(sanctuary,/host\.sanctuaryScenes=scenes/,"sanctuary scenic variants must be stored on the live host state");
assert.match(sanctuary,/reserveLane\(reserved,doorway,centre,1\)/,"every sanctuary exit must retain a protected traversal lane");
assert.match(sanctuary,/sanctuaryRegeneration/,"sanctuary scene placement must protect regeneration tiles");
assert.match(sanctuary,/type:"sanctuaryLake"/,"lake water must have dedicated collision ownership");
// R284 replaces procedural fish pixels with artist-created, animated atlas frames.
// Keep the active completion contract and verify its actual new render path.
assert.match(sanctuary,/r245FishAtlas\.src="assets\/pixel\/visual-overhaul\/dawnlike\/fish-r245\.png"/,"sanctuary lakes must use the local artist-created fish atlas");
assert.match(sanctuary,/function r245FishPose\(lane,index,time,reduced\)[\s\S]*?frame:reduced\?0:Math\.floor\(\(elapsed\+index\*110\)\/180\)%2/,"fish must animate over time and hold a stable frame in reduced-motion mode");
assert.match(sanctuary,/const pose=r245FishPose\(lane,index,time,reduced\)/,"fish drawing must consume the animated pose");
assert.match(sanctuary,/ctx\.drawImage\(r245FishAtlas,pose\.frame\*16,pose\.kind\*16,16,16,/,"fish drawing must select artist animation frames");
assert.match(sanctuary,/function drawLake\(scene,time=performance\.now\(\)\)[\s\S]*?r245DrawFish\(scene,cascade,time,reduced\)/,"the active lake renderer must call the animated fish renderer");
assert.match(sanctuary,/drawSunlight/,"sanctuary scenes must include overhead sunlight");
assert.match(sanctuary,/function drawTree/,"sanctuary scenes must include trees");
assert.match(sanctuary,/function drawDancer/,"sanctuary scenes must include non-interactive pixel pin-up dancers");
assert.match(sanctuary,/"Hello big boy"/,"touching sanctuary dancers must trigger the requested greeting");
assert.match(sanctuary,/function drawRadarOverlay/,"tactical radar must receive map-marker polish");
assert.match(sanctuary,/progressionRecoveryMarkers/,"tactical radar must draw returned progression items");
// R181 has one canonical player glyph; the old Sanctuary compatibility layer
// must not paint a second player over the room-aware minimap.
assert.match(radar,/function renderRadarPanel\(p\)/,"the canonical radar renderer must still own the player marker");
assert.match(radar,/radarCtx\.fillStyle=P\.cyan;radarCtx\.strokeStyle=P\.white;[\s\S]*?radarCtx\.fillRect\(playerCx-playerSize\/2,playerCy-playerSize\/2,playerSize,playerSize\)/,"canonical tactical radar must draw the cyan player square");
const overlay=sanctuary.slice(sanctuary.indexOf("  function drawRadarOverlay(p){"),sanctuary.indexOf("  function wrapUpdateRuntime(){"));
assert.match(overlay,/__CCG_RADAR_DIAGNOSTICS__/,"compatibility markers must use the authoritative radar viewport");
assert.doesNotMatch(overlay,/fillStyle="#6cecff"|fillStyle=P\.cyan|playerCx|shape==="triangle"/,"compatibility overlay must never draw a second player marker");

assert.match(deathCache,/progressionKinds=new Set\(\["key","mainKey","bronze","bronzeKey","exitSigil","sigil"\]\)/,"essential keys and sigils must be protected from old-cache deletion");
assert.match(deathCache,/function restoreProgressionItems/,"old cache replacement must restore progression items instead of deleting them");
assert.match(deathCache,/item\?\.originX,item\?\.originY/,"restoration must prefer an item's original floor position");
assert.match(deathCache,/progressionRecoveryMarkers/,"restored essentials must create map markers");
assert.match(deathCache,/non-essential contents/,"only non-essential old-cache contents may be discarded on a later death");
assert.match(progressionRecovery,/KINDS=new Set\(\["key","mainKey","bronze","bronzeKey","exitSigil","sigil"\]\)/,"fresh V10.41 layer must independently protect progression kinds");
assert.match(progressionRecovery,/function restoreFromSnapshots/,"fresh V10.41 layer must recover essentials even if an older cached death-cache module is present");
assert.match(progressionRecovery,/progressionRecoveryMarkers/,"fresh recovery layer must publish tactical/full-map markers");

assert.doesNotMatch(loader,/v10-41-horde-combat-polish\.js|v10-41-horde-completion\.js/,"release loader must not reintroduce retired Horde runtime modules");
assert.match(loader,/v10-41-sanctuary-azalea\.js/,"release loader must include sanctuary scenes and AZALEA");
assert.match(loader,/v10-41-progression-recovery\.js/,"release loader must include fresh progression recovery hardening");
assert.match(loader,/v10-41-solo-full-map\.js\?v=\$\{encodeURIComponent\(RELEASE_CACHE\)\}/,"release loader must include the fullscreen-safe Solo map revision using the current release cache generation");

assert.doesNotMatch(index,/id="horde-mode-btn"|id="saboteurs-mode-btn"/,"retired special-mode launch controls must stay absent from the canonical menu");

console.log("C64 Dungeon Carnage V10.41 active completion regression checks passed.");
