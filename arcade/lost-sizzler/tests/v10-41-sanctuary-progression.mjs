import fs from "node:fs";
import assert from "node:assert/strict";

const patch=fs.readFileSync(new URL("../js/v10-41-sanctuary-hardening.js",import.meta.url),"utf8");
const quality=fs.readFileSync(new URL("../js/v10-35-quality.js",import.meta.url),"utf8");
const procedural=fs.readFileSync(new URL("../js/v10-42-procedural-overhaul.js",import.meta.url),"utf8");
const sanctuaryScene=fs.readFileSync(new URL("../js/v10-41-sanctuary-azalea.js",import.meta.url),"utf8");
const play=fs.readFileSync(new URL("../js/game-play.js",import.meta.url),"utf8");
const systems=fs.readFileSync(new URL("../js/systems.js",import.meta.url),"utf8");
const mobileTrapBrowser=fs.readFileSync(new URL("./browser/v10-42-mobile-trap-layout-live.mjs",import.meta.url),"utf8");
const r60SoloIntegrity=fs.readFileSync(new URL("./browser/v10-41-r60-solo-live-integrity.mjs",import.meta.url),"utf8");

assert.match(patch,/\["arenas","timedRooms"\]/,"sanctuary hardening must remove arena and timed-room assignments");
assert.match(patch,/challenge=>!ids\.has\(Number\(challenge\?\.roomId\)\)/,"sanctuary challenge filtering must be keyed to sanctuary room ids");
assert.match(patch,/triggerArenaV141SanctuaryGuard/,"arena trigger must have a sanctuary guard");
assert.match(patch,/triggerTimedV141SanctuaryGuard/,"timed-room trigger must have a sanctuary guard");
assert.match(patch,/tryDoorV141SanctuaryFailSafe/,"ordinary sanctuary doors must have a runtime release fail-safe");
assert.match(patch,/leaf\.locked=false;\s*leaf\.open=true/,"a blocked sanctuary challenge door must be unlocked and opened");
assert.match(patch,/door\.type==="secret"\|\|door\.sigilGate\|\|door\.sigilAnnex/,"secret and Sigil gates must not be accidentally converted into sanctuary exits");
assert.match(quality,/if\(room\.sanctuary\)continue/,"sanctuary enemy expulsion must remain active");
assert.match(quality,/host\.sanctuaryRegeneration/,"sanctuary regeneration tiles must remain installed");
assert.match(quality,/function regenCellOccupied\(/,"sanctuary healing placement must reject cells already occupied by gameplay objects");
assert.match(quality,/const fallback=collect\(1,true\)/,"a Sanctuary must reclaim a safe floor cell if optional scenery otherwise consumes every healing position");
assert.match(quality,/sanctuaryLake.*table.*roundChair.*chair.*barrel.*crate/s,"mandatory Sanctuary healing must take priority over optional room dressing only");
assert.match(quality,/return W\.walkable\(world\.map,fallback\.x,fallback\.y,host\)\?fallback:null/,"the repaired Sanctuary square must still be genuinely walkable after optional scenery is removed");
assert.match(quality,/host\?\.shops/,"sanctuary healing placement must not hide beneath a shop");
assert.match(quality,/function validSanctuaryTile\(/,"sanctuary healing tiles must be revalidated after later room decoration");
assert.match(quality,/periodMs:3000/,"sanctuary healing must remain +1 HP on the established three-second cadence");
assert.match(quality,/updateSanctuaryRegen,drawRegenTiles/,"sanctuary regeneration update and rendering must remain callable by the late sanctuary scene owner");
assert.match(sanctuaryScene,/CCGLostSizzlerQualityV135\?\.ensureSanctuaryTiles/,"sanctuary scene construction must guarantee a regeneration square before optional scenery is laid out");
assert.match(sanctuaryScene,/CCGLostSizzlerQualityV135\?\.drawRegenTiles/,"sanctuary scene rendering must keep the green health square visible even if an older draw wrapper is displaced");
assert.match(sanctuaryScene,/CCGLostSizzlerQualityV135\?\.updateSanctuaryRegen/,"sanctuary scene runtime must keep the +1 HP\/3 sec owner alive after late update composition");
assert.doesNotMatch(procedural,/id:"v142-sanctuary-alchemist"/,"procedural generation must not spawn a second Alchemist inside a Sanctuary");
assert.match(procedural,/sanctuaryIds=new Set/,"procedural shop finalisation must know every Sanctuary room");
assert.match(procedural,/!sanctuaryIds\.has\(Number\(shop\.roomId\)\)/,"all active dungeon shops must be filtered out of Sanctuary rooms");
assert.match(sanctuaryScene,/slice\(0,Math\.min\(1,dancerCandidates\.length\)\)/,"each Sanctuary must present at most one Keeper rather than a pair of lookalike NPCs");
assert.match(play,/function updateCamping\(p,dt\)\{if\(window\.CCGLostSizzlerOnboardingV120\?\.state\?\.active\|\|SYS\.inSanctuary\(world,p\.x,p\.y\)\)\{resetCamp\(p,true\);return\}/,"anti-idle destruction must be disabled and cleared inside Sanctuary");
assert.match(play,/SYS\.inSanctuary\(world,h\.x,h\.y\)\|\|owner&&SYS\.inSanctuary\(world,owner\.x,owner\.y\)/,"queued anti-idle explosions must be discarded when they reach a Sanctuary");
assert.match(play,/W\.walkable\(world\.map,q\.x,q\.y,host\)&&!SYS\.inSanctuary\(world,q\.x,q\.y\)&&!spawnBlocked\(q\)/,"generator spawns must reject Sanctuary cells before the occupied-tile veto");
assert.match(play,/if\(p&&world&&SYS\.inSanctuary\(world,p\.x,p\.y\)&&Number\(p\.health\)>0\)return false/,"Sanctuary immunity must protect active living players while preserving canonical integrity handling");
assert.match(play,/if\(SYS\.inSanctuary\(world,target\.x,target\.y\)\)\{s\.near=false;s\.seen=false/,"Count Loadula must abandon pursuit when the target reaches Sanctuary");
assert.match(play,/SYS\.pathStep\(world,host,s,target,false\)/,"Count Loadula pathing must respect the Sanctuary exclusion");
assert.match(systems,/sanctuaryStructuralSafe=r=>Boolean\(r&&r\.id!==world\.startRoomId&&r\.id!==world\.exitRoomId/,"Sanctuary fallback must never claim the player start or floor exit room");
assert.match(systems,/const sanctuaryRelocatable=r=>Boolean\(sanctuaryStructuralSafe\(r\)/,"Sanctuary fallback must retain a non-start structural fallback when ideal rooms are enemy-occupied");
assert.match(systems,/function|const relocateSanctuaryEnemies=/,"Sanctuary fallback must relocate ordinary roaming enemies rather than abandoning Sanctuary generation");
assert.match(systems,/!sanctuaryProtectedEnemy\(enemy\)/,"Sanctuary relocation must exclude authored or special enemies");
assert.match(mobileTrapBrowser,/W\.playerWalkable\(world\.map,x,y,host\)\|\|SYS\.inSanctuary\(world,x,y\)/,"synthetic mobile trap routes must reject Sanctuary origin cells");
assert.match(mobileTrapBrowser,/W\.playerWalkable\(world\.map,tx,ty,host\)\|\|SYS\.inSanctuary\(world,tx,ty\)/,"synthetic mobile trap routes must reject Sanctuary target cells");
// The R417 player-only collision owner supersedes generic W.walkable in
// the R60 cadence fixture. Keep the Sanctuary veto and exercise the actual
// lane predicate, including the independent collision/hazard/occupancy vetoes.
const r60Lane=r60SoloIntegrity.match(/const open=\(x,y\)=>([^;\n]+);/);
assert.ok(r60Lane,"R60 synthetic movement/trap lane predicate must remain present");
assert.match(r60Lane[1],/^r417PlayerWalkable\(world\.map,x,y,host\)&&!SYS\.inSanctuary\(world,x,y\)/,"R60 synthetic movement/trap lane must reject Sanctuary cells using canonical player walkability");
const buildR60Lane=new Function("r417PlayerWalkable","world","host","SYS","forbidden","occupied","blocked","enemies","return (x,y)=>"+r60Lane[1]);
for(let mask=0;mask<64;mask++){
  const world={map:[[0]]},host={},x=4,y=7,cell={x,y};
  const lane=buildR60Lane((map,tx,ty,h)=>{
    assert.equal(map,world.map);assert.equal(h,host);assert.equal(tx,x);assert.equal(ty,y);return !(mask&1);
  },world,host,{inSanctuary:(w,tx,ty)=>{assert.equal(w,world);assert.equal(tx,x);assert.equal(ty,y);return Boolean(mask&2)}},
  new Set(mask&4?["4,7"]:["3,7"]),(tx,ty)=>tx===x&&ty===y&&Boolean(mask&8),
  mask&16?[cell]:[{x:3,y}],mask&32?[{...cell,alive:true}]:[{...cell,alive:false}]);
  assert.equal(lane(x,y),mask===0,"R60 lane must accept only an unobstructed non-Sanctuary cell; veto mask "+mask);
}

assert.match(patch,/ADVENTURER_SCORE_REWARD=1000/,"Lost Adventurer rescue must award 1,000 score");
assert.match(patch,/ADVENTURER_XP_REWARD=200/,"Lost Adventurer rescue must award 200 XP");
assert.match(patch,/Please get me out of here! I'll follow you\. Lead me to any SANCTUARY\. Reward: \+1,000 score and \+200 XP\./,"Lost Adventurer recruitment must explain the escort objective and rewards");
assert.match(patch,/adventurer\.following=true/,"Lost Adventurer must enter a following state when recruited");
assert.match(patch,/function nextEscortStep\(/,"Lost Adventurer following must use pathfinding rather than a single greedy step");
assert.match(patch,/index<3500/,"Lost Adventurer pathfinding must have a bounded search");
assert.match(patch,/ADVENTURER_CATCHUP_MS=1800/,"Lost Adventurer must have a catch-up fail-safe if blocked");
assert.match(patch,/safeEscortCatchupCell/,"Lost Adventurer must be able to recover from an unreachable or closed-off route");
assert.match(patch,/CCGProgression\?\.gainXP\?\.\(player,run,ADVENTURER_XP_REWARD,"Lost Adventurer Rescue"\)/,"Lost Adventurer XP must use the normal progression system");
assert.match(patch,/Safe at last! \+1,000 score and \+200 XP\./,"successful rescue must show the upgraded reward popup");
assert.match(patch,/function drawFriendlyAdventurer\(/,"Lost Adventurer must use the generated friendly character renderer");
assert.match(patch,/drawEnemyV141FriendlyAdventurer/,"the friendly character renderer must replace the old orb renderer");
assert.match(patch,/ctx\.arc\(0,-8,6\.2,0,Math\.PI\*2\)/,"generated adventurer must have a visible head rather than an orb-only body");
assert.match(patch,/ctx\.arc\(0,-4,2\.6,\.2,Math\.PI-\.2\)/,"generated adventurer must have a friendly smiling face");
assert.match(patch,/updateLostAdventurerEscort\(Number\(dt\)\|\|0\)[\s\S]*?const result=original\.apply/,"escort hardening must run before the older rare-event update to prevent the obsolete +500 rescue path winning first");

assert.match(patch,/SOLO_ENEMY_AMMO_ROUNDS=5/,"normal Solo enemy ammo drops must contain exactly five rounds");
assert.match(patch,/net\?\.mode!=="solo"/,"enemy ammo drops must be restricted to solo network mode");
assert.match(patch,/Boolean\(run\.daily\)/,"weekly dungeon runs must not receive the normal Solo enemy ammo rule");
assert.match(patch,/tutorialActive\(\)\|\|specialModeActive\(\)/,"tutorial and special modes must be excluded from normal Solo enemy ammo drops");
assert.match(patch,/typeof p2!=="undefined"&&p2/,"split-screen runs must be excluded from normal Solo enemy ammo drops");
assert.match(patch,/enemy\.passiveNpc\|\|enemy\.lostAdventurer\|\|enemy\.gildedElf/,"friendly/passive dungeon characters must never generate enemy ammo drops");
assert.match(patch,/ammoRounds:SOLO_ENEMY_AMMO_ROUNDS/,"each defeated eligible Solo enemy must create a five-round ammo pickup");
assert.match(patch,/title:"ENEMY AMMO DROP · 5 ROUNDS"/,"Solo enemy ammo drops must identify their exact five-round value");
assert.match(patch,/wasAlive&&enemy&&!enemy\.alive/,"ammo must be released only on the transition from alive to defeated");
assert.match(patch,/enemy\._v141SoloAmmoDropped/,"each defeated enemy must be guarded against duplicate ammo drops");
assert.match(patch,/item\.v130ReserveAmmo=true;\s*item\.ammoRounds=SOLO_ENEMY_AMMO_ROUNDS/,"the five-round enemy pickup must bypass scavenger multiplication and remain exactly five ammo");

console.log("V10.41 sanctuary progression, Lost Adventurer and Solo ammo regression checks passed.");
