// Isolated trigger fixtures, no live service. Actual campaign and course
// entry points also run in the Chromium integration suites.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const source=file=>fs.readFileSync(new URL("../js/"+file+".js",import.meta.url),"utf8");
const noop=()=>{},storage=new Map(),listeners={},calls=[],announced=[];
const c=vm.createContext({
 document:{createElement:()=>({}),head:{appendChild:noop},querySelector:()=>null,getElementById:()=>null,dispatchEvent:e=>announced.push(e.detail.key)},
 localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},CustomEvent:class{constructor(type,{detail}){this.detail=detail}},
 setInterval:noop,addEventListener:(type,f)=>listeners[type]=f,showToast:noop,
 run:null,host:{},p1:{id:"p1",level:1,health:8,mana:10,inventory:[]},mode:"playing",playMode:"solo",score:0,
 explored:new Map([["p1",new Set()]]),world:{rooms:[{id:0,sanctuary:true}]},C:{maxFloors:15},mapped:0,
 PGR:{roomCompletion:()=>c.mapped,inventoryKindCount:(p,k)=>p.inventory.filter(i=>i.kind===k).length},
 beginRun:(ok=true,practice=false)=>{if(!ok)return false;c.run={floor:1,stats:{},tutorialSandbox:practice};c.startWorld();return true},
 startWorld:()=>{c.host={revision:0};c.run.floorComplete=false;return true},floorComplete:()=>{c.run.floorComplete=true},
 endRun:noop,openShop:shop=>{c.activeShop=shop;c.mode="shop"},damageEnemy:e=>{e.alive=false},

 applyItem:i=>i.accepted,applyLoot:i=>i.accepted,
 usePotion:p=>p.inventory.splice(0,1),useUtility:p=>p.inventory.splice(0,1),useTeleport:p=>p.inventory.splice(0,1),
 useInventorySlot:(p,i)=>p.inventory.splice(i,1),
 ccgSupabase:{getClient:async()=>({auth:{getSession:async()=>({data:{session:{user:{id:"fixture"}}}})},rpc:async(fn,args)=>{calls.push([fn,args]);return {error:null}}})}
});
c.window=c;
const boot=()=>vm.runInContext(source("v10-29-achievements"),c);
storage.set("ccg-lost-sizzler-tutorial-seen-v1","true");
boot();
const api=c.CCGLostSizzlerAchievementsV129,check=()=>api.checkSnapshot();
const yes=k=>assert.ok(api.earned("LS_"+k),"missing "+k);
const no=k=>assert.ok(!api.earned("LS_"+k),"premature "+k);
assert.equal(api.catalog.length,84);
c.beginRun(false);no("FIRST_RUN");
c.beginRun(true,true);c.run.stats.kills=100;c.floorComplete();c.showToast("TUTORIAL COMPLETE");check();
assert.deepEqual(announced,[],"no practice unlocks or toast spoofing");
c.beginRun();yes("FIRST_RUN");
const p=c.p1,r=c.run.stats;
for(const [field,steps] of Object.entries({
 kills:[[1,"FIRST_KILL"],[10,"KILLS_10"],[25,"KILLS_25"],[50,"KILLS_50"],[100,"KILLS_100"]],
 champions:[[1,"CHAMPION_1"],[5,"CHAMPIONS_5"],[10,"CHAMPIONS_10"]],
 namedDefeats:[[1,"NAMED_ENEMY_1"],[5,"NAMED_ENEMIES_5"]],
 secrets:[[1,"SECRET_1"],[3,"SECRETS_3"],[10,"SECRETS_10"]],
 rooms:[[25,"ROOMS_25"]],chests:[[1,"CHEST_1"],[10,"CHESTS_10"],[25,"CHESTS_25"]],
 shrines:[[1,"SHRINE_1"],[5,"SHRINES_5"]],deathCachesRecovered:[[1,"DEATH_CACHE"]],generators:[[1,"GENERATOR_1"]],
 level:[5,8,10].map(n=>[n,"LEVEL_"+n]),armor:[[10,"ARMOUR_10"]],score:[5000,10000,25000,50000].map(n=>[n,"SCORE_"+n])
})){
 const obj=field==="score"?c:["level","armor"].includes(field)?p:r;
 for(const [n,key] of steps){obj[field]=n-1;check();no(key);obj[field]=n;check();yes(key)}
}
for(const n of [75,100]){c.mapped=(n-1)/100;check();no("MAP_"+n);c.mapped=n/100;check();yes("MAP_"+n)}
for(const [field,key] of [["memoryPuzzle","MEMORY_PUZZLE"],["sequenceTorchPuzzle","TORCH_PUZZLE"]]){
 c.host[field]={solved:false};check();no(key);c.host[field].solved=true;check();yes(key);
}
c.host.rescue={found:true,following:true};c.host.weightBridge={crossed:true};check();no("RESCUE_SCOUT");no("WEIGHT_BRIDGE");
c.host.rescue.rescued=true;c.host.weightBridge.stabilized=true;check();yes("RESCUE_SCOUT");yes("WEIGHT_BRIDGE");
c.showToast("WANDERING MERCHANT MOVES ON");no("MERCHANT");c.openShop({active:true,wanderingMerchant:true});yes("MERCHANT");c.mode="playing";
for(const [trait,key] of Object.entries({exitWarden:"SIGIL_WARDEN_DOWN",guardian:"GUARDIAN_DOWN",mimicEnemy:"MIMIC",treasureBat:"TREASURE_BAT",taxman:"TAXMAN",_ccgHazardResolving:"HAZARD_KILL",_ccgVortexKill:"VORTEX_KILL"})){
 c.damageEnemy({alive:false,[trait]:true});no(key);c.damageEnemy({alive:true,[trait]:true});yes(key);
}
no("EMPTY_AMMO_BLADE");p.mana=0;
for(let n=1;n<=100;n++){
 api.meleeSwing(p);
 if(n===1)yes("EMPTY_AMMO_BLADE");
 if(n===24||n===99)no("SWORD_SWINGS_"+(n+1));
 if(n===25||n===100)yes("SWORD_SWINGS_"+n);
}
for(const [kind,key] of [["melee","SWORD_KILLS_10"],["gun","GUN_KILLS_10"]]){
 for(let n=0;n<9;n++)api.weaponKill(kind);
 api.weaponKill("dash");check();no(key);api.weaponKill(kind);yes(key);
}
c.applyItem({kind:"game",accepted:false},p);no("GAME_PICKUP_1");
for(let i=1;i<=10;i++){c.applyItem({kind:"game"},p);if(i===1)yes("GAME_PICKUP_1");if(i===5||i===10)yes("GAME_PICKUPS_"+i)}
c.applyLoot({rarity:"UNCOMMON"},p);c.applyLoot({rarity:"ZZAP! 97%",accepted:false},p);no("RARE_LOOT");
c.applyLoot({rarity:"GOLD MEDAL"},p);yes("RARE_LOOT");no("ZZAP_LOOT");c.applyLoot({weapon:{rarity:"ZZAP! 97%"}},p);yes("ZZAP_LOOT");
for(const [kind,fn] of [["torch","useUtility"],["teleport","useTeleport"],["potion","useInventorySlot"]]){
 const key=kind.toUpperCase()+"_USED";c[fn](p,0);no(key);p.inventory.push({kind});c[fn](p,0);yes(key);
}
const use=source=>listeners["ccg:dungeon-inventory-changed"]({detail:{source,kind:"banishment"}});
use("refund");no("BANISHMENT_USED");use("ward-break");yes("BANISHMENT_USED");
// Run the production rare-event handlers with deterministic locations.
const rare=source("v10-15-rare-events");
Object.assign(c,{state:{golden:{active:true,roomId:0},plans:{mapTarget:{active:true},adventurer:{alive:true,following:true,rareMoveMs:400}}},
 SYS:{},S:{sfx:noop},roomCentre:()=>({x:0,y:0}),roomAt:()=>0,dist:()=>0,playersSafe:()=>[p],addCredits:noop,
 r434PlaceGuaranteedLoot:()=>true,shake:0,localPlayers:()=>[]});
for(const name of ["finishGoldenRoom","updateAdventurer","updateTreasureMap","completeBounty"]){
 const line=rare.split("\n").find(l=>l.includes("function "+name+"("));
 vm.runInContext(line,c);
}
c.finishGoldenRoom();c.updateAdventurer(1);c.updateTreasureMap();
yes("GOLDEN_ROOM");yes("ADVENTURER");yes("BURIED_CACHE");
const play=source("game-play");
vm.runInContext(play.slice(play.indexOf("function updateBoulder("),play.indexOf("function triggerHauntedCorridor(")),c);
c.host.boulderTrap={x:1,y:1,dx:1,dy:0,target:{x:2,y:1},active:true};c.updateBoulder(200);yes("BOULDER_SURVIVOR");
const ward=source("v10-42-warden-purpose-overhaul");
Object.assign(c,{currentHost:()=>c.host,currentRun:()=>c.run,floorNo:()=>1,isCount:t=>!!t.count,label:()=>"Warden",
 SCORE_REWARD:7500,XP_REWARD:250,AFTERSHOCK_MS:30000,AFTERSHOCK_ALERT:82,wardBreakOwner:()=>p,
 grantEssence:()=>1,spawnWardenCache:noop,startAftershock:noop,sfx:noop,fxBurst:noop,announce:noop,broadcast:noop,syncNow:noop});
vm.runInContext(ward.slice(ward.indexOf("function finaliseWarden("),ward.indexOf("function damageCountWarden(")),c);
c.finaliseWarden({count:true},p);no("STALKER_BANISHED");c.finaliseWarden({id:"stalker",v142WardBroken:true},p);yes("STALKER_BANISHED");
for(let floor=1;floor<=5;floor++){
 c.run.floor=floor;c.startWorld();
 c.state.bounty={reward:10};c.completeBounty();api.bountyCompleted();yes("BOUNTY_1");noOrYes(floor===5,"BOUNTIES_5");
 const h=c.host;h.objective={type:["","keys","generators","rescue","guardian","keys"][floor],complete:true};
 if(floor===1){
  h.keysCollected=1;check();yes("MAIN_KEY_1");no("MAIN_KEYS_ALL");
  h.exitOpen=true;h.exitSigilCollected=true;r.deaths=1;r.damageTaken=5;
 }
 if(floor===2){
  no("NO_DAMAGE_FLOOR");no("NO_DEATH_FLOOR");no("ONE_HP_FLOOR");
  h.generators=[{alive:true}];check();no("GENERATORS_ALL");h.generators[0].alive=false;p.health=1;
 }
 c.floorComplete();yes("FLOOR_"+floor);noOrYes(floor>=3,"OBJECTIVE_VARIETY");
}
function noOrYes(pass,k){(pass?yes:no)(k)}
for(const key of ["MAIN_KEYS_ALL","EXIT_SIGIL","FLOOR_EXIT","GENERATORS_ALL","ONE_HP_FLOOR","NO_DAMAGE_FLOOR","NO_DEATH_FLOOR"])yes(key);
c.endRun();no("CITADEL_PLATINUM");c.run.campaignComplete=true;c.run.floor=15;c.run.elapsed=2700000;c.endRun();
yes("CITADEL_PLATINUM");no("SPEEDRUN_45");no("NO_DEATH_VICTORY");
c.beginRun();c.run.campaignComplete=true;c.run.floor=15;c.run.elapsed=2699999;c.endRun();yes("SPEEDRUN_45");yes("NO_DEATH_VICTORY");
assert.equal(c.run.badgeProgress.meleeKills,0);
await new Promise(r=>setImmediate(r));
const original=api.state.earned.LS_FIRST_RUN.earnedAt;
storage.set("ccg-lost-sizzler-tutorial-complete-v1","true");
c.__CCG_LOST_SIZZLER_ACHIEVEMENTS_V129__=false;c.run=null;boot();
await new Promise(r=>setImmediate(r));
const restored=c.CCGLostSizzlerAchievementsV129;
assert.equal(restored.state.earned.LS_FIRST_RUN.earnedAt,original);
assert.deepEqual(Array.from(restored.catalog.filter(i=>!restored.earned(i.key)),i=>i.key),[]);
assert.equal(restored.state.profileSynced.size,84);
assert.equal(restored.state.profileQueue.size,0);
assert.equal(announced.length,84);
assert.equal(new Set(announced).size,84);
assert.ok(calls.every(([fn,args])=>fn==="award_lost_sizzler_achievement"&&Object.keys(args).join()==="target_badge_key"));
console.log("PASS 84/84 isolated award triggers, boundaries, replay, saved graduation and mock profile sync");
