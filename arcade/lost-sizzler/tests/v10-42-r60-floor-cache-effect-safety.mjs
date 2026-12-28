import assert from "node:assert/strict";
import fs from "node:fs";

const root=new URL("../",import.meta.url);
const core=fs.readFileSync(new URL("js/game-core.js",root),"utf8");
const main=fs.readFileSync(new URL("js/game-main.js",root),"utf8");
const play=fs.readFileSync(new URL("js/game-play.js",root),"utf8");
const local=fs.readFileSync(new URL("js/game-local-runtime.js",root),"utf8");
const firearm=fs.readFileSync(new URL("js/v10-42-r47-firearm-evolution.js",root),"utf8");
const warden=fs.readFileSync(new URL("js/v10-42-warden-domain-progression.js",root),"utf8");
const notices=fs.readFileSync(new URL("js/v10-41-landing-notification-polish.js",root),"utf8");
const index=fs.readFileSync(new URL("index.html",root),"utf8");
const railCss=fs.readFileSync(new URL("css/v10-41-r29.css",root),"utf8");
const alias=fs.readFileSync(new URL("../c64-dungeon-carnage/index.html",root),"utf8");
const version=JSON.parse(fs.readFileSync(new URL("version.json",root),"utf8"));

assert.match(version.build,/^V10\.42 r\d+$/);
assert.match(version.cacheToken,/^\d{8}r\d+$/);

for(const html of [index,alias]){
  assert.match(html,/id="stay-floor-btn">Stay on This Floor</,"floor-clear overlay must expose a stay-on-floor choice");
  assert.match(html,/id="descend-btn"[^>]*>Descend Deeper</,"floor-clear overlay must retain descent");
  assert.match(html,/id="extract-btn">Bank Loot & Exit</,"floor-clear overlay must retain extraction");
}
assert.match(core,/stay:\$\("stay-floor-btn"\)/,"core UI map must own the stay-on-floor control");
assert.match(main,/UI\.descend\?\.addEventListener\("click",\(\)=>descendFloor\(\)\)/,"descent click must resolve the late authoritative Warden wrapper at click time");
assert.match(main,/UI\.stay\?\.addEventListener\("click",stayOnFloor\)/,"stay-on-floor control must be wired");
assert.match(core,/function stayOnFloor\(\)[\s\S]*run\.floorComplete=false;[\s\S]*mode="playing"/,"staying must return the current floor to playable state");
assert.match(core,/function bankClearedFloorProgress\([\s\S]*v142BankedFloor[\s\S]*hasNewProgress[\s\S]*run\.stats\.floors=countedFloors/,"revisiting the cleared exit must bank later pickups without double-counting the floor");
assert.match(core,/dispatchEvent\(new CustomEvent\("ccg:floor-start"/,"every generated floor must publish a window lifecycle reset event");
assert.match(core,/document\.dispatchEvent\(new CustomEvent\("ccg:floor-start"/,"floor lifecycle must also reach document-owned progression listeners");
const floorStart=core.slice(core.indexOf("function startWorld("));
const notificationReset=floorStart.match(/toastQueue\.length=0;toastTimer=0;retainedToast=false;activeToastKey="";UI\.toast\?\.classList\.remove\("show"\);/)?.[0];
assert.ok(notificationReset,"floor generation must clear stale queue, timer, retained and dedupe ownership");
const resetNotification=new Function("fixture", `let {toastQueue,toastTimer,retainedToast,activeToastKey,UI}=fixture;${notificationReset}return {toastQueue,toastTimer,retainedToast,activeToastKey};`);
for(const retained of [false,true])for(const visible of [false,true])for(const queueLength of [0,2]){
  const toastQueue=Array.from({length:queueLength},(_,i)=>({key:"old-"+i,retain:!!i}));
  const removed=[];
  const UI={toast:visible?{classList:{remove:name=>removed.push(name)}}:null};
  const result=resetNotification({toastQueue,toastTimer:4000,retainedToast:retained,activeToastKey:"old-floor",UI});
  assert.equal(result.toastQueue,toastQueue,"clear the owned queue in place");
  assert.equal(result.toastQueue.length,0);
  assert.equal(result.toastTimer,0);
  assert.equal(result.retainedToast,false);
  assert.equal(result.activeToastKey,"");
  assert.deepEqual(removed,visible?["show"]:[]);
}
assert.match(notices,/function resetForFloor\([\s\S]*removeAttribute\("data-ccg-major-notification"\)/,"major notification owner must clear stale floor state");
assert.match(notices,/addEventListener\("ccg:floor-start",resetForFloor\)/,"notification rail must reset on every floor");

const floorCompleteWrapper=warden.match(/if\(baseFloorComplete\)floorComplete=function\(by\)\{[\s\S]*?return result\};/)?.[0]||"";
assert.doesNotMatch(floorCompleteWrapper,/skipFloor\(/,"opening the floor-clear overlay must not create Warden debt");
assert.match(floorCompleteWrapper,/OPTIONAL WARDEN NOT CLEARED/,"remaining optional Warden status must be actionable while the player can stay");
assert.match(floorCompleteWrapper,/Main floor objective complete/,"the optional Warden warning must not undo the completed main objective");
assert.match(floorCompleteWrapper,/data-v142-warden-status="true"/,"the authoritative status must prevent duplicate floor-clear warnings");
assert.match(warden,/if\(baseDescendFloor\)descendFloor=function\(\)\{[\s\S]*skipFloor\(\)[\s\S]*baseDescendFloor/,"Warden debt must be committed only by actual descent");

assert.match(firearm,/first\?"WEAPON ACQUIRED":"WEAPON EVOLVED"/,"ordinary firearm evolution must retain generic progression labels");
assert.match(firearm,/COMMON WEAPON CACHE — AMMO/,"only an ordinary common capped cache may prefer an ammo reward");
assert.match(firearm,/COMMON CACHE — \+10 XP/,"only an ordinary common capped cache may fall back to a small XP reward when ammo is full");
assert.match(firearm,/COMMON CACHE — \+250 SCORE/,"only an ordinary common capped cache may use the final score fallback");
assert.match(firearm,/specialWeapon=\["UNCOMMON","SIZZLER","GOLD MEDAL","ZZAP! 97%"\]\.includes\(incomingRarity\)/,"all non-common weapon rewards must bypass common capped-cache salvage");
assert.match(firearm,/RARE WEAPON REFINED/,"same-archetype rare capped weapons must refine rather than become currency");
assert.match(firearm,/MASTERED CACHE REFORGED/,"a fully refined duplicate rare weapon must transparently reforge into another weapon archetype");
assert.match(firearm,/Rare named weapons never use this fallback|Non-common named weapon drops always remain weapon rewards/,"rare named weapon rewards must explicitly stay out of ammo, XP and score fallback");
assert.doesNotMatch(firearm,/FIREARM PARTS SALVAGED|FIREARM UPGRADED/,"retired misleading firearm pickup labels must remain absent");
assert.match(local,/if\(i\.kind==="weapon"\)return evolvingWeaponMode\(\)\?"WEAPON CACHE"/,"floating weapon pickup text must not expose random gun names during firearm evolution");
assert.match(local,/i\.loot\?\.kind==="weaponLoot"&&evolvingWeaponMode\(\)\?"WEAPON CACHE"/,"weapon-loot collection labels must remain generic during evolution");
assert.match(play,/evolvingWeapon=loot\.kind==="weaponLoot"[\s\S]*name=evolvingWeapon\?"WEAPON CACHE"/,"weapon chests must not announce a generated gun name before evolution is applied");

assert.match(core,/MAX_GAMEPLAY_PARTICLES=360,MAX_GAMEPLAY_RINGS=72/,"gameplay visuals must have a hard bounded budget");
assert.match(core,/particles\.push=function\(\.\.\.items\)\{return boundedVisualPush\(particles,MAX_GAMEPLAY_PARTICLES,items\)\}/,"all shared particle producers must pass through the hard cap");
assert.match(play,/burst\(h\.x,h\.y,P\.orange,h\.direct\?16:12/,"anti-loitering explosions must use the reduced burst size");
assert.match(play,/retainLive\(particles,260,MAX_GAMEPLAY_PARTICLES\)/,"effect cleanup must preserve the same hard particle ceiling");
assert.match(play,/retainLive\(rings,220,MAX_GAMEPLAY_RINGS\)/,"effect cleanup must preserve the ring ceiling");

console.log("V10.42 R65 floor/cache/effect safety contract passed");
