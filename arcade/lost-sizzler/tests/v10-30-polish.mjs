import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,"..");
const read=relative=>fs.readFileSync(path.join(root,relative),"utf8");
const loader=read("js/asset-overrides.js"),core=read("js/game-core.js"),rpg=read("js/v10-5-rpg-balance.js"),localRuntime=read("js/game-local-runtime.js"),render=read("js/game-render.js"),polish=read("js/v10-30-polish.js"),css=read("css/v10-30-polish.css"),index=read("index.html");

assert.match(loader,/const CCG_POLISH_REV=CCG_RELEASE_REV;/,"V10.30 must inherit the current published release token");
assert.match(loader,/CCGLostSizzlerReleaseGate=\{state,finish\}/,"launches must be protected by a release-ready gate");
assert.match(loader,/state\.pendingId=button\.id/,"an early mode selection must be queued rather than discarded");
assert.match(loader,/document\.getElementById\(id\)\?\.click\(\)/,"the queued mode selection must replay after enhancement completion");
assert.ok(loader.indexOf("v10-30-polish.js")>loader.indexOf("v10-29-achievements.js"),"V10.30 must load after achievements and all earlier runtime wrappers");
assert.match(index,/data-release-ready="false"/,"the HTML must begin in a release-gated state");

const follower=core.slice(core.indexOf("function followerLightVisibleTo"),core.indexOf("function visibleTo"));
// Execute the real visibility code with both door lookup paths. The same-room
// case blocks only the observer's ray, so removing the room exception fails.
{
  const win={};
  for(const file of ["config","world","ai"])new Function("window",read("js/"+file+".js"))(win);
  const world={
    map:Array.from({length:5},()=>Array(26).fill(0)),
    rooms:[{id:0,x:1,y:1,w:8,h:2},{id:1,x:11,y:1,w:13,h:2}]
  };
  const enemy={x:14,y:2,alive:true,follower:true};
  const host={enemies:[enemy],doors:[],blockingDecor:[]};
  const visible=new Function("C","W","A","world","host","effectiveSight",
    '"use strict";\n'+follower+'\nreturn followerLightVisibleTo;')(
      win.CCG_CONFIG,win.CCGWorld,win.CCGAI,world,host,()=>4);
  const here={x:12,y:2},near={x:7,y:2},far={x:1,y:2};
  for(const indexed of [false,true]){
    const lit=(p,x=16)=>visible(p,x,2,indexed?win.CCGAI.explorationBlockers(host):null);
    host.doors=[{x:13,y:2,open:false,locked:false}];
    assert.equal(lit(null),false,"light requires an observer");
    assert.equal(lit(here),true,"the observer shares the illuminated room");
    assert.equal(lit(near),false,"a closed door hides remote light");
    host.doors[0].open=true;
    assert.equal(lit(near),true,"an unobstructed nearby observer can see the light");
    host.doors[0].locked=true;
    assert.equal(lit(near),false,"a locked door blocks remote light");
    host.doors=[];
    world.map[2][10]=1;
    assert.equal(lit(near),false,"a wall hides remote light");
    world.map[2][10]=0;
    host.blockingDecor=[{x:15,y:2}];
    assert.equal(lit(here),false,"the enemy cannot light a tile through furniture");
    host.blockingDecor=[];
    assert.equal(lit(here,9),false,"light stays in the enemy's room");
    assert.equal(lit(far),true,"the second room is still within the combined range");
    enemy.x=17;
    assert.equal(lit(far),false,"clear sight cannot reveal a distant room beyond range");
    enemy.x=14;
  }
}

assert.match(rpg,/firearmUsable=Boolean\(player\.firearmUnlocked&&player\.weapon&&Number\(player\.mana\|\|0\)>0\)/,"adaptive combat power must ignore an empty firearm");
assert.match(rpg,/player\.meleeWeapon\|\|\{power:1,cooldown:390\}/,"adaptive combat power must use melee when the firearm cannot fire");
assert.match(rpg,/enemy\._v105ThreatLocked=true/,"enemy threat must lock after its first evaluation");
assert.match(rpg,/enemy\._v105ThreatLocked\)return/,"locked enemies must not gain health during an existing encounter");

assert.match(localRuntime,/function resourcePickupBlock\(/,"health and ammunition pickups must have a resource-waste guard");
assert.match(localRuntime,/The health pack stays on the floor until you have taken damage/,"full-health collection must preserve the health pack");
assert.match(localRuntime,/free<Math\.ceil\(pack\*\.25\)/,"ammunition must remain on the floor when less than a quarter would fit");
assert.match(localRuntime,/resourceSnapshot:\{health:p\.health,maxHealth:p\.maxHealth,mana:p\.mana,maxMana:p\.maxMana\}/,"online hosts must receive enough state to enforce the same pickup rules");
assert.match(localRuntime,/function reserveAmmoCollection\(/,"the final-objective reserve must support partial collection");
assert.match(localRuntime,/i\.ammoRounds=Math\.max\(0,available-rounds\)/,"unused reserve rounds must stay in the cache for a later visit");

assert.match(polish,/const POTION_TARGETS=\[3,4,4,5,5\]/,"ground potion density must rise gradually by floor");
assert.match(polish,/startWorld=function startWorldV130Polish/,"every generated floor must receive the final potion pass");
assert.match(polish,/Release branding is intentionally one-shot here/,"V10.30 must document one-shot release branding ownership");
assert.match(polish,/version-check\.js remains the canonical owner/,"version-check must remain the canonical release-label owner");
assert.doesNotMatch(polish,/new MutationObserver\(/,"legacy V10.30 branding must not restore the observer loop that fought the V10.41 release UI");
assert.match(render,/function drawAmbientMotes\(\)/,"rooms must have restrained motif-aware ambient detail");
assert.match(render,/prefers-reduced-motion: reduce/,"ambient motion must respect reduced-motion preference");
assert.match(render,/function drawThreatEdgeIndicators\(p\)/,"incoming off-screen projectiles must have a directional warning");
assert.match(render,/candidates\.slice\(0,3\)/,"projectile warnings must remain bounded");
assert.match(css,/grid-template-columns:minmax\(0,1fr\) clamp\(220px,18vw,280px\)!important/,"desktop must reserve a wide dungeon column and narrow tactical sidebar");
assert.match(css,/\.ccg-game>\.game-area\s*\{[\s\S]*?grid-column:1!important[\s\S]*?grid-row:5!important/,"desktop gameplay must be pinned to the wide left column");
assert.match(css,/\.ccg-game>\.tactical-zone\s*\{[\s\S]*?grid-column:2!important[\s\S]*?grid-row:5!important/,"desktop tactical intelligence must be pinned to the narrow right column");
assert.match(css,/\.ccg-game>\.player-hub\s*\{[\s\S]*?grid-column:1\/-1!important[\s\S]*?grid-row:6!important/,"desktop player hub must span both columns below gameplay");

console.log("Lost Sizzler V10.30 release gate, visibility, balance, pickup, graphical polish and desktop layout checks passed.");
