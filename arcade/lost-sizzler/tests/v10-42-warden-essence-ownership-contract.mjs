import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source=fs.readFileSync(new URL("../js/v10-42-warden-purpose-overhaul.js",import.meta.url),"utf8");
// Load the real capacity owner while retaining the split-screen inventory fixture.
const capContext={window:{}};
vm.createContext(capContext);
for(const name of ["config","progression"])vm.runInContext(fs.readFileSync(new URL(`../js/${name}.js`,import.meta.url),"utf8"),capContext,{filename:`${name}.js`});
const armourCap=capContext.window.CCGProgression.armourCap;
assert.equal(typeof armourCap,"function");
let timer=null;
const p1={id:"p1",x:22,y:2,level:2,health:8,maxHealth:10,armor:1,mana:20,maxMana:100,totalXp:0,banishmentEssence:0};
const p2={id:"p2",x:3,y:2,level:2,health:7,maxHealth:9,armor:1,mana:0,maxMana:100,totalXp:0,banishmentEssence:0};
const death={id:"death-stalker-test",x:4,y:2,alive:true,deathStalker:true,armor:3,maxArmor:3};
const pursuer={id:"ordinary-pursuer",x:5,y:2,alive:true,armor:2,moveCooldown:700};
const host={enemies:[death,pursuer],stalker:null,chests:[],timedRooms:[],revision:0};
const run={floor:3,alert:0,stats:{kills:0}};
const world={map:Array.from({length:12},()=>Array(32).fill(0)),rooms:[null,{id:1,x:0,y:0,w:11,h:11,depth:6},{id:2,x:20,y:0,w:11,h:11,depth:7}]};
const roomAt=(w,x)=>Number(x)<12?1:Number(x)>=20?2:-1;
const context={
  console,
  window:{
    CCG_CONFIG:{stalker:{name:"Count Loadula",banishPromptDistance:8}},
    CCGProgression:{
      armourCap,
      firstInventory:()=>-1,
      inventoryRemove:()=>false,
      inventoryKindCount:()=>0
    }
  },
  document:{querySelector:()=>null,querySelectorAll:()=>[]},
  performance:{now:()=>10000},
  setInterval:fn=>(timer=fn,1),clearInterval:()=>{},addEventListener:()=>{},
  host,run,world,p1,p2,mode:"playing",score:0,shake:0,
  localPlayers:()=>[p1,p2],
  P:{purple:"purple",gold:"gold",white:"white"},
  W:{roomAt,playerWalkable:(map,x,y)=>map[y]?.[x]===0},
  S:{sfx:()=>{},setStalkerNear:()=>{}},
  showToast:()=>{},broadcastWorld:()=>{},burst:()=>{},ring:()=>{},floatText:()=>{},
  isDeathStalkerEnemy:enemy=>Boolean(enemy?.deathStalker),
  damageEnemy:(enemy,power,element,attacker)=>{
    enemy.alive=false;
    context.score+=120;
    attacker.totalXp=(Number(attacker.totalXp)||0)+100;
    return true;
  },
  awardXP:(player,xp)=>{player.totalXp=(Number(player.totalXp)||0)+Number(xp||0);return player.totalXp}
};

vm.createContext(context);
vm.runInContext(source,context,{filename:"v10-42-warden-purpose-overhaul.js"});

const api=context.window.CCGLostSizzlerV142WardenPurposeOverhaul;
assert.ok(api,"Warden purpose overhaul should install");
assert.equal(api.breakWard(death,p1),true,"P1 should be able to break the sealed Death Stalker ward");
assert.equal(death.v142WardBroken,true,"Ward Break should expose the Warden to normal combat");

context.damageEnemy(death,999,"energy",p2);

assert.equal(death.v142WardenDefeated,true,"P2 killing blow should still defeat the Warden");
assert.equal(context.score,7500,"Warden score should normalize to exactly 7,500 even when P2 gets the killing blow");
assert.equal(p2.totalXp,250,"Warden XP should normalize to exactly 250 on the actual killer");
assert.equal(p2.armor,3,"Combat recovery should grant +2 armour to the actual killer");
assert.equal(p2.mana,18,"Combat recovery should refill ammunition/mana on the actual killer");
assert.equal(p1.banishmentEssence,1,"The Warden Essence must go to P1, the campaign Ward-Break/alchemy owner");
assert.equal(p2.banishmentEssence,0,"A P2 killing blow must not strand Banishment Essence on a player who cannot spend it");
assert.equal(run.stats.wardenKills,1,"The Warden kill should be counted once");
assert.equal(host.chests.length,1,"The Warden kill should create exactly one high-tier cache");
assert.equal(host.chests[0].v142WardenSource,"death-stalker-test","The cache should remain bound to the defeated Warden");
assert.equal(host.v142WardenAftershock?.sourceId,"death-stalker-test","The Warden kill should still trigger its aftershock");
assert.equal(run.alert,82,"The Warden aftershock should raise alert to the configured floor");
assert.equal(typeof timer,"function","The normal Warden maintenance timer should still install");

timer();
assert.equal(pursuer.aiState,"chase","The Warden Aftershock should push an ordinary enemy into pursuit");
assert.deepEqual({x:pursuer.lastSeen?.x,y:pursuer.lastSeen?.y},{x:p2.x,y:p2.y},"A P2-room Aftershock pursuer should target P2 rather than remote P1");
assert.equal(pursuer.memoryMs,2800,"Aftershock pursuit should keep the existing pursuit-memory floor");
assert.equal(pursuer.moveCooldown,500,"Aftershock pursuit should keep the existing movement-pressure ceiling");

console.log("PASS v10-42 Warden P2 kill keeps operational Essence on P1 and Aftershock pursuit split-safe");

// Solo P0 regression: real damage/death, inventory and Warden owners. Only
// presentation/audio/network side effects are inert; no mocked killing blow.
const readOwner=name=>fs.readFileSync(new URL(`../js/${name}.js`,import.meta.url),"utf8");
function soloEncounter(){
  let now=10000;const ticks=[];
  const ctx={window:{},console,document:{querySelector:()=>null,querySelectorAll:()=>[]},
    performance:{now:()=>now},setInterval:fn=>(ticks.push(fn),ticks.length),clearInterval(){},addEventListener(){},
    setTimeout(){},mode:"playing",score:0,shake:0,stats:{},UI:{},explored:new Map(),
    S:{sfx(){},setStalkerNear(){}},P:{purple:"purple",gold:"gold",white:"white",orange:"orange",blue:"blue",cyan:"cyan",pink:"pink"},
    showToast(){},broadcastWorld(){},sync(){},burst(){},ring(){},floatText(){},onFX(){},
    knockEnemyAway(){},updateQuests(){},OVERRIDES:{images:{}},
    awardXP:(p,xp)=>{p.totalXp=(p.totalXp||0)+xp}
  };
  vm.createContext(ctx);
  for(const name of ["config","world","progression","systems","ai"])vm.runInContext(readOwner(name),ctx,{filename:`${name}.js`});
  ctx.C=ctx.window.CCG_CONFIG;ctx.W=ctx.window.CCGWorld;ctx.PGR=ctx.window.CCGProgression;ctx.SYS=ctx.window.CCGSystems;ctx.A=ctx.window.CCGAI;
  ctx.p1={id:"p1",name:"Solo",x:2,y:2,level:1,totalXp:0,inventory:[],inventorySlots:3,health:10,maxHealth:10,mana:0,maxMana:100};
  ctx.localPlayers=()=>[ctx.p1];
  ctx.run={floor:4,alert:0,stats:{kills:0},v142WardenFloors:{}};
  ctx.world={map:Array.from({length:13},(_,y)=>Array.from({length:13},(_,x)=>x&&y&&x<12&&y<12?0:1)),rooms:[{id:0,x:1,y:1,w:10,h:10,depth:8}]};
  const death={id:"death-stalker-floor-4",x:5,y:5,kind:"ghost",alive:true,hp:10,maxHp:10,deathStalker:true,voidStalker:true};
  const guardian={id:"guardian",x:6,y:5,kind:"guardian",alive:true,hp:4,maxHp:4,guardian:true};
  const count={id:"count-loadula",x:8,y:5,awake:true,hp:20,maxHp:20,spawnTimer:0};
  ctx.host={enemies:[death,guardian],guardian,stalker:count,items:[],chests:[],deathCaches:[],switches:[],shrines:[],doors:[],shops:[],generators:[],timedRooms:[],blockingDecor:[],revision:0};
  vm.runInContext(readOwner("game-local-runtime"),ctx,{filename:"game-local-runtime.js"});
  const gameplay=readOwner("game-play"),hitStart=gameplay.indexOf("function hitStalker(b){"),hitEnd=gameplay.indexOf("\nfunction projectilePathClear",hitStart);
  assert.ok(hitStart>=0&&hitEnd>hitStart,"Real Count projectile owner must be available");
  vm.runInContext(gameplay.slice(hitStart,hitEnd),ctx,{filename:"game-play.js::hitStalker"});
  vm.runInContext(source,ctx,{filename:"v10-42-warden-purpose-overhaul.js"});
  const tick=()=>{for(const fn of ticks)fn()};
  return{ctx,death,guardian,count,tick,advance:ms=>{now+=ms;tick()}};
}

// P0 owner Floor 5 feedback pressure: rapid ordinary fire against two
// distinct sealed supernatural classes must not queue a long-lived warning,
// floater and audio event for every immune projectile. Combat and ward state
// are unchanged, and a restored monotonic-clock reset must allow new advice.
const feedback=soloEncounter(),f=feedback.ctx,wardToasts=[],wardFloaters=[],wardSounds=[];
f.showToast=(...args)=>wardToasts.push(args);
f.floatText=(...args)=>wardFloaters.push(args);
f.S.sfx=name=>wardSounds.push(name);
const sealedHp=feedback.death.hp;
for(let i=0;i<80;i++)f.damageEnemy(feedback.death,9,"energy",f.p1);
assert.equal(feedback.death.hp,sealedHp,"Immune Death Stalker must take no damage under sustained fire");
assert.equal(feedback.death.alive,true);
assert.equal(feedback.death.v142WardBroken,undefined);
assert.equal(wardToasts.filter(row=>String(row[0]).includes("INDESTRUCTIBLE")).length,1,"80 sealed Stalker impacts yield one advisory toast");
assert.equal(wardFloaters.filter(row=>row[2]==="KNOCKED BACK").length,1,"80 sealed Stalker impacts yield one advisory floater");
assert.equal(wardSounds.filter(name=>name==="stalker").length,1,"80 sealed Stalker impacts yield one advisory sound");
assert.equal(f.run.stats.kills,0);
assert.equal(f.score,0);
feedback.advance(1600);
f.damageEnemy(feedback.death,9,"energy",f.p1);
assert.equal(wardToasts.filter(row=>String(row[0]).includes("INDESTRUCTIBLE")).length,2,"Advisory resumes after the real 1600ms cooldown");
feedback.death._ccgSealedWardNoticeAt=99999999;
f.damageEnemy(feedback.death,9,"energy",f.p1);
assert.equal(wardToasts.filter(row=>String(row[0]).includes("INDESTRUCTIBLE")).length,3,"A restored future timestamp cannot suppress advice indefinitely");
const another={id:"second-sealed-stalker",x:7,y:5,kind:"ghost",hp:10,maxHp:10,alive:true,deathStalker:true,voidStalker:true};
f.host.enemies.push(another);
f.damageEnemy(another,9,"energy",f.p1);
assert.equal(wardToasts.filter(row=>String(row[0]).includes("INDESTRUCTIBLE")).length,4,"Different sealed actor retains independent first-hit guidance");
const countBullet={x:feedback.count.x,y:feedback.count.y,power:1,owner:"p1"};
const countNoticeCount=()=>wardToasts.filter(row=>String(row[0]).includes("CANNOT BE KNOCKED BACK")).length;
for(let i=0;i<60;i++){feedback.count.stunMs=0;assert.equal(f.hitStalker(countBullet),true)}
assert.equal(countNoticeCount(),1,"60 sealed Count impacts yield one advisory toast");
assert.equal(wardSounds.filter(name=>name==="stalker").length,5,"Sealed Count guidance is audio-throttled separately");
assert.equal(feedback.count.v142WardBroken,undefined);
assert.equal(feedback.count.hp,feedback.count.maxHp);
feedback.advance(1600);
feedback.count.stunMs=0;f.hitStalker(countBullet);
assert.equal(countNoticeCount(),2,"Sealed Count guidance resumes after cooldown");
assert.equal(f.run.stats.kills,0,"Immune-hit feedback never manufactures defeat or XP");

const pair=soloEncounter(),c=pair.ctx;
const earnedBadges=[];
c.window.CCGLostSizzlerAchievementsV129={award:key=>earnedBadges.push(key)};
c.damageEnemy(pair.death,999,"energy",c.p1);
assert.equal(pair.death.hp,10,"Sealed Death Stalker must retain ordinary-fire immunity");
c.damageEnemy(pair.guardian,999,"energy",c.p1);
assert.equal(pair.guardian.alive,false,"Ordinary guardian alongside Stalker needs no Flask");
assert.equal(c.run.stats.kills,1,"Guardian defeat must be recorded once");
assert.equal(c.activateBanishment(c.p1),false,"No-charge activation must not break either supernatural ward");
assert.equal(pair.death.v142WardBroken,undefined);
c.PGR.inventoryAdd(c.p1,{kind:"banishment",qty:1});
assert.equal(c.activateBanishment(c.p1),true);
assert.equal(c.PGR.inventoryKindCount(c.p1,"banishment"),0,"One ward consumes exactly one charge");
assert.equal(pair.death.alive,true,"Ward break permits combat; it does not grant a free kill");
assert.equal(pair.count.v142WardBroken,undefined,"Nearest-target activation must not break the second supernatural ward");
assert.deepEqual(earnedBadges,[],"Immune hits, Guardian kills and ward break must not grant the Death Stalker badge");
c.damageEnemy(pair.death,999,"energy",c.p1);
assert.equal(pair.death.alive,false);
assert.deepEqual(earnedBadges,["LS_STALKER_BANISHED"],"The actual Death Stalker defeat must grant the existing achievement");
assert.equal(pair.death.v142WardenDefeated,true);
assert.deepEqual(Array.from(c.run.v142DefeatedWardenIds?.["4"]||[]),[pair.death.id],
  "The real Death Stalker kill must persist an exact-floor run tombstone");
assert.equal(c.run.stats.kills,2);
assert.deepEqual(Array.from(c.host.defeatedDeathStalkers),[pair.death.id]);
assert.equal(c.score,900+7500,"Paired ordinary guardian and Warden retain their separate rewards");
assert.equal(c.p1.totalXp,100+250);
for(let i=0;i<4;i++){c.damageEnemy(pair.death,999,"energy",c.p1);c.damageEnemy(pair.guardian,999,"energy",c.p1);pair.advance(2100)}
assert.equal(c.run.stats.kills,2,"Repeated combat/ticks must not revive or re-reward defeated actors");
assert.equal(c.host.chests.length,1);
assert.equal(c.score,8400);
assert.equal(c.p1.banishmentEssence,1);
assert.deepEqual(earnedBadges,["LS_STALKER_BANISHED"],"Repeated impacts must not grant the badge again");

const countOnly=soloEncounter(),countBadges=[];
countOnly.ctx.window.CCGLostSizzlerAchievementsV129={award:key=>countBadges.push(key)};
assert.equal(countOnly.ctx.permanentlyBanish(countOnly.count,countOnly.ctx.p1),true);
assert.equal(countOnly.ctx.hitStalker({x:countOnly.count.x,y:countOnly.count.y,power:999,owner:"p1"}),true);
assert.equal(countOnly.count.v142WardenDefeated,true);
assert.deepEqual(Array.from(countOnly.ctx.run.v142DefeatedWardenIds?.["4"]||[]),["count-loadula"],
  "The real Count Loadula kill must persist an independent exact-floor tombstone");
assert.deepEqual(countBadges,[],"Count Loadula must not grant the Death Stalker achievement");

function killAtOccupiedCell(kind){
  const fixture=soloEncounter(),{ctx,death}=fixture;
  const occupied={x:death.x,y:death.y,active:true,alive:true,id:"occupied"};
  if(kind==="player"){ctx.p1.x=death.x;ctx.p1.y=death.y}
  else if(kind==="count"){fixture.count.x=death.x;fixture.count.y=death.y}
  else if(kind==="rescue")ctx.host.rescue={...occupied};
  else ctx.host[kind].push({...occupied});
  ctx.permanentlyBanish(death,ctx.p1);ctx.damageEnemy(death,999,"energy",ctx.p1);
  const cache=ctx.host.chests.find(chest=>chest.v142WardenCache);
  assert.ok(cache,`${kind}: a reachable alternate should receive the Warden Cache`);
  assert.notEqual(`${cache.x},${cache.y}`,`${occupied.x},${occupied.y}`,`${kind}: reward must not overlap active occupancy`);
  assert.equal(ctx.W.playerWalkable(ctx.world.map,cache.x,cache.y,ctx.host),true);
  fixture.advance(2100);
  assert.equal(ctx.host.chests.filter(chest=>chest.v142WardenCache).length,1,`${kind}: no duplicate reward`);
}
for(const kind of ["generators","enemies","items","chests","deathCaches","switches","shrines","doors","shops","rescue","player","count"])killAtOccupiedCell(kind);

for(const list of ["enemies","generators","items","chests","deathCaches"]){
  const fixture=soloEncounter(),{ctx,death}=fixture;
  ctx.host[list].push({x:death.x,y:death.y,active:false,alive:false});
  ctx.permanentlyBanish(death,ctx.p1);ctx.damageEnemy(death,999,"energy",ctx.p1);
  const cache=ctx.host.chests.find(q=>q.v142WardenCache);
  assert.equal(cache.x,death.x,`${list}: inactive/dead occupancy must free the original kill tile`);
  assert.equal(cache.y,death.y);
}

const deferred=soloEncounter(),d=deferred.ctx;
d.openChest=(_player,chest)=>{chest.active=false;return true};
vm.runInContext(readOwner("v10-42-warden-domain-progression"),d,{filename:"v10-42-warden-domain-progression.js"});
// All reachable reward cells occupied; a physically free tile behind a locked
// door must never be selected merely because it is close to the enemy.
for(let y=1;y<12;y++)for(let x=1;x<12;x++)d.host.items.push({x,y,active:true});
d.host.items=d.host.items.filter(q=>q.x!==10);
for(let y=1;y<12;y++)d.world.map[y][9]=1;
d.world.map[5][9]=0;d.host.doors=[{id:"sealed",x:9,y:5,locked:true,open:false}];
d.permanentlyBanish(deferred.death,d.p1);d.damageEnemy(deferred.death,999,"energy",d.p1);
assert.equal(d.host.chests.length,0,"No cache may spawn on occupied cells or across the sealed route");
assert.equal(deferred.death.v142WardenCachePending,true);
assert.equal(d.score,7500,"Completed kill reward is retained even while cache placement is reserved");
// Domain resolution can happen before the reserved cache is placed.
deferred.tick();
assert.equal(d.run.v142WardenFloors["4"].resolvedSourceId,deferred.death.id);
assert.equal(d.run.v142SealFragments,1,"Actual domain cleansing must award only its kill half before cache placement");
d.host.items.find(q=>q.x===5&&q.y===5).active=false;
deferred.advance(1999);
assert.equal(d.host.chests.length,0,"Retry is bounded, not a search on every maintenance tick");
d.mode="paused";deferred.advance(1);
assert.equal(d.host.chests.length,0,"Paused game must not place a reserved reward");
d.mode="playing";deferred.tick();
assert.equal(d.host.chests.length,1,"Vacated reachable tile should release the reserved cache");
assert.equal(d.host.chests[0].x,5);assert.equal(d.host.chests[0].y,5);
assert.equal(d.host.chests[0].v142SealEligible,true,"Deferred domain cache must retain its Seal Fragment eligibility");
assert.equal(d.host.chests[0].v142WardenFloor,4);
d.openChest(d.p1,d.host.chests[0]);
assert.equal(d.run.v142SealFragments,2,"Actual domain chest-open owner must award the deferred cache half");
d.openChest(d.p1,d.host.chests[0]);deferred.advance(2100);
assert.equal(d.run.v142SealFragments,2,"Repeated opening/ticks cannot duplicate the deferred Seal Fragment");
assert.equal(d.host.chests.length,1,"Opening the cache must not recreate it");
assert.equal(d.score,7500);assert.equal(d.p1.totalXp,250);assert.equal(d.p1.banishmentEssence,1);
deferred.death.v142WardenCachePending=true;deferred.death.v142WardenCacheRetryAt=0;deferred.tick();
assert.equal(deferred.death.v142WardenCachePending,false,"Restored pending flag must reconcile an already-created/opened cache");
assert.equal(d.host.chests.length,1);

// Source-executed legacy restoration: an already-broken Count can be saved
// without a stats object by older data. His killing blow must not leave the
// actor marked defeated while losing its score, XP and Warden cache.
const restoredCount=soloEncounter(),rc=restoredCount.ctx;
assert.equal(rc.permanentlyBanish(restoredCount.count,rc.p1),true);
rc.run=JSON.parse(JSON.stringify(rc.run));delete rc.run.stats;
assert.equal(rc.hitStalker({x:restoredCount.count.x,y:restoredCount.count.y,power:999,owner:"p1"}),true);
assert.equal(restoredCount.count.permanentlyBanished,true);
assert.equal(rc.run.stats.kills,1,"Missing legacy kill statistics must be safely initialised");
assert.equal(rc.run.stats.wardenKills,1,"Warden defeat statistics survive legacy restoration");
assert.equal(rc.score,7500,"Legacy restored Count kill must award its full score exactly once");
assert.equal(rc.p1.totalXp,250,"Legacy restored Count kill must award its XP");
assert.equal(rc.host.chests.filter(chest=>chest.v142WardenCache).length,1,
  "Legacy restored Count defeat must not lose its claimable Warden cache");
assert.equal(rc.hitStalker({x:restoredCount.count.x,y:restoredCount.count.y,power:999,owner:"p1"}),false);
restoredCount.advance(2100);
assert.equal(rc.score,7500,"No duplicate score after repeated damage or maintenance");
assert.equal(rc.p1.totalXp,250,"No duplicate XP after maintenance");
assert.equal(rc.host.chests.length,1,"No duplicate cache after maintenance");

const countKill=soloEncounter(),k=countKill.ctx;
k.permanentlyBanish(countKill.count,k.p1);
k.hitStalker({x:countKill.count.x,y:countKill.count.y,power:999,owner:"p1"});
assert.equal(countKill.count.permanentlyBanished,true,"Count defeat must retain its permanent no-respawn state");
assert.equal(countKill.count.awake,false);
assert.equal(k.host.chests.length,1,"Count and Death Stalker use the same safe cache owner");
countKill.advance(2100);
assert.equal(k.run.stats.kills,1);assert.equal(k.host.chests.length,1);


// P0 charge ownership: exercise actual Warden source, progression inventory
// and live Solo encounter. A failed removal or stale ward may never charge
// the player or leave the supernatural actor in the wrong state.
function wardPaymentFixture(){
  const fixture=soloEncounter(),ctx=fixture.ctx;
  assert.equal(ctx.PGR.inventoryAdd(ctx.p1,{kind:"banishment",name:"Ward-Break Charge",qty:1}),true);
  return fixture;
}
// R149 owner-facing second-Flask regression: after a charge has already
// stripped immunity, pressing B again on that SAME live visible Warden must
// explain its remaining HP without spending a charge. A genuinely separate
// sealed Count must still accept a second paid charge.
const brokenFeedback=wardPaymentFixture(),bf=brokenFeedback.ctx,brokenNotices=[];
bf.p1.x=4;bf.p1.y=5;brokenFeedback.count.awake=false;
bf.showToast=(title,detail)=>brokenNotices.push({title:String(title),detail:String(detail)});
assert.equal(bf.activateBanishment(bf.p1),true,"First genuine Flask breaks the Death Stalker ward");
assert.equal(bf.PGR.inventoryKindCount(bf.p1,"banishment"),0);
const brokenHp=brokenFeedback.death.hp,brokenScore=bf.score;
assert.equal(bf.activateBanishment(bf.p1),false,"No charge is needed against an already-broken Warden");
assert.ok(brokenNotices.at(-1).title.includes("WARD ALREADY BROKEN"),"No-Flask B explains visible broken ward");
assert.ok(brokenNotices.at(-1).detail.includes(String(brokenHp)+" HP"),"Feedback reports actual remaining Warden HP");
assert.equal(bf.PGR.inventoryAdd(bf.p1,{kind:"banishment",name:"Ward-Break Charge",qty:1}),true);
const secondBefore=JSON.stringify(bf.p1.inventory);
assert.equal(bf.activateBanishment(bf.p1),false,"Second charge must not be spent on the same broken ward");
assert.ok(brokenNotices.at(-1).title.includes("WARD ALREADY BROKEN"));
assert.equal(JSON.stringify(bf.p1.inventory),secondBefore,"No second payment or inventory mutation");
assert.equal(brokenFeedback.death.hp,brokenHp,"Repeat B cannot heal or harm the already-broken target");
assert.equal(bf.run.stats.wardsBroken,1,"No duplicate ward-break count");
assert.equal(bf.score,brokenScore,"Repeat B cannot award score");
brokenFeedback.count.awake=true;
assert.equal(bf.activateBanishment(bf.p1),true,"A different live sealed Count accepts the genuinely second Flask");
assert.equal(brokenFeedback.count.v142WardBroken,true);
assert.equal(bf.PGR.inventoryKindCount(bf.p1,"banishment"),0,"Second valid target consumes exactly one charge");
assert.equal(bf.run.stats.wardsBroken,2,"Each distinct ward breaks once");
brokenFeedback.death.alive=false;brokenFeedback.count.awake=false;
assert.equal(bf.activateBanishment(bf.p1),false,"Dead and sleeping Wardens cannot claim broken-target advice");
assert.equal(brokenNotices.at(-1).title,"NO WARD-BREAK CHARGE");
console.log("PASS R149 broken Warden repeat B feedback, no charge loss and separate second Flask");

const missingPayment=wardPaymentFixture(),missing=missingPayment.ctx;
const missingOriginalRemove=missing.PGR.inventoryRemove;
const missingInventoryBefore=JSON.stringify(missing.p1.inventory);
missing.PGR.inventoryRemove=(player,index)=>{
  missingOriginalRemove(player,index,1);return null;
};
assert.equal(missing.activateBanishment(missing.p1),false,"No successful removal means no free ward break");
assert.equal(JSON.stringify(missing.p1.inventory),missingInventoryBefore,"Failed payment restores exact Flask inventory");
assert.equal(missingPayment.death.v142WardBroken,undefined,"Failed payment must not strip Death Stalker immunity");
assert.equal(missing.run.stats.wardsBroken||0,0);
assert.equal(missing.score,0,"Failed Flask payment cannot award score");
missing.PGR.inventoryRemove=missingOriginalRemove;
assert.equal(missing.activateBanishment(missing.p1),true,"A restored charge can be spent on a valid retry");
assert.equal(missing.PGR.inventoryKindCount(missing.p1,"banishment"),0);
assert.equal(missing.run.stats.wardsBroken,1);

const stalePayment=wardPaymentFixture(),stale=stalePayment.ctx;
const staleOriginalRemove=stale.PGR.inventoryRemove;
const staleInventoryBefore=JSON.stringify(stale.p1.inventory);
stale.PGR.inventoryRemove=(player,index)=>{
  const charge=staleOriginalRemove(player,index,1);
  stalePayment.death.v142WardenDefeated=true; // simulate target changing after target selection
  return charge;
};
assert.equal(stale.activateBanishment(stale.p1),false,"Rejected stale ward must not consume its charge");
assert.equal(JSON.stringify(stale.p1.inventory),staleInventoryBefore,"Rejected ward must refund exact item");
assert.equal(stale.run.stats.wardsBroken||0,0);
assert.equal(stale.score,0);
stale.PGR.inventoryRemove=staleOriginalRemove;
stalePayment.death.v142WardenDefeated=false;
assert.equal(stale.activateBanishment(stale.p1),true,"Revalidated sealed ward accepts refunded charge");
assert.equal(stale.PGR.inventoryKindCount(stale.p1,"banishment"),0);
assert.equal(stale.run.stats.wardsBroken,1);

for(const issue of ["unexpected item","exception"]){
  const fixture=wardPaymentFixture(),ctx=fixture.ctx,prior=JSON.stringify(ctx.p1.inventory);
  const remove=ctx.PGR.inventoryRemove;
  ctx.PGR.inventoryRemove=(player,index)=>{
    const paid=remove(player,index,1);
    if(issue==="exception")throw Error("simulated inventory interruption");
    return{...paid,kind:"torch"};
  };
  assert.equal(ctx.activateBanishment(ctx.p1),false,issue+": no ward change on invalid payment");
  assert.equal(JSON.stringify(ctx.p1.inventory),prior,issue+": exact Flask restored");
  assert.equal(fixture.death.v142WardBroken,undefined,issue+": enemy remains sealed");
  assert.equal(ctx.score,0,issue+": no score granted");
  ctx.PGR.inventoryRemove=remove;
}

// R143 P0: a paid charge must revalidate the exact live actor, not a stale
// pre-payment reference after a death or restored host roster replacement.
for(const staleKind of ["defeated", "replaced"]){
  const fixture=wardPaymentFixture(),ctx=fixture.ctx,remove=ctx.PGR.inventoryRemove;
  const before=JSON.stringify(ctx.p1.inventory);
  ctx.PGR.inventoryRemove=(player,index)=>{
    const paid=remove(player,index,1);
    if(staleKind==="defeated")fixture.death.alive=false;
    else ctx.host.enemies=ctx.host.enemies.filter(e=>e!==fixture.death);
    return paid;
  };
  assert.equal(ctx.activateBanishment(ctx.p1),false,`${staleKind}: stale Warden cannot spend a charge`);
  assert.equal(JSON.stringify(ctx.p1.inventory),before,`${staleKind}: failed ward break refunds the exact charge`);
  assert.equal(fixture.death.v142WardBroken,undefined,`${staleKind}: stale Warden remains unchanged`);
  assert.equal(ctx.run.stats.wardsBroken||0,0);
  ctx.PGR.inventoryRemove=remove;
  if(staleKind==="defeated")fixture.death.alive=true;
  else ctx.host.enemies.unshift(fixture.death);
  assert.equal(ctx.activateBanishment(ctx.p1),true,`${staleKind}: valid live retry succeeds`);
  assert.equal(ctx.PGR.inventoryKindCount(ctx.p1,"banishment"),0);
  assert.equal(ctx.run.stats.wardsBroken,1);
}

// Two different sealed Wardens in the same chamber require separate charges.
// The established inventory owner permits only ONE carried Ward-Break Charge
// at a time. Spend the first, acquire a genuine second, then restore the host;
// neither a fabricated qty:2 stack nor a free charge is permitted.
const dualWarden=soloEncounter(),dual=dualWarden.ctx;
dual.p1.x=6;dual.p1.y=5;
assert.equal(dual.PGR.inventoryAdd(dual.p1,{kind:"banishment",qty:1}),true);
assert.equal(dual.PGR.inventoryKindCount(dual.p1,"banishment"),1);
const initialDualTargets=dual.banishmentState(dual.p1);
assert.equal(initialDualTargets.targets.length,2,JSON.stringify({
  range:initialDualTargets.range,
  targetIds:initialDualTargets.targets.map(target=>target.id),
  countAwake:dual.host.stalker.awake,
  countPosition:{x:dual.host.stalker.x,y:dual.host.stalker.y},
  deathPosition:{x:dualWarden.death.x,y:dualWarden.death.y},
  countLOS:dual.A.lineOfSight(dual.world.map,dual.p1,dual.host.stalker,initialDualTargets.range,dual.host),
  deathLOS:dual.A.lineOfSight(dual.world.map,dual.p1,dualWarden.death,initialDualTargets.range,dual.host)
}));
assert.equal(dual.activateBanishment(dual.p1),true,"First charge breaks the nearer Death Stalker");
assert.equal(dualWarden.death.v142WardBroken,true);
assert.equal(dualWarden.count.v142WardBroken,undefined);
assert.equal(dual.PGR.inventoryKindCount(dual.p1,"banishment"),0);
assert.equal(dual.PGR.inventoryAdd(dual.p1,{kind:"banishment",qty:1}),true,"Second charge must be acquired after the first is spent");
assert.equal(dual.PGR.inventoryKindCount(dual.p1,"banishment"),1);
dual.host=JSON.parse(JSON.stringify(dual.host));
const restoredDeath=dual.host.enemies.find(e=>e.id===dualWarden.death.id);
const restoredDualCount=dual.host.stalker;
assert.equal(dual.banishmentState(dual.p1).targets.length,1,"Restored broken Stalker cannot steal the second target");
assert.equal(dual.banishmentState(dual.p1).nearest,restoredDualCount);
assert.equal(dual.activateBanishment(dual.p1),true,"Second charge breaks the separate Count ward");
assert.equal(restoredDualCount.v142WardBroken,true);
assert.equal(restoredDeath.v142WardBroken,true);
assert.equal(dual.PGR.inventoryKindCount(dual.p1,"banishment"),0);
assert.equal(dual.run.stats.wardsBroken,2);
assert.equal(dual.activateBanishment(dual.p1),false,"No phantom third charge after two valid payments");
assert.equal(dual.run.stats.wardsBroken,2);

const exactPayment=wardPaymentFixture(),paid=exactPayment.ctx;
const paidInitial=JSON.stringify(paid.p1.inventory);
assert.equal(paid.activateBanishment(paid.p1),true,"Successful charge breaks one actual sealed ward");
assert.equal(exactPayment.death.alive,true,"One Flask removes immunity, not the whole enemy");
assert.equal(exactPayment.death.v142WardBroken,true);
assert.equal(paid.run.stats.wardsBroken,1);
assert.equal(paid.PGR.inventoryKindCount(paid.p1,"banishment"),0);
assert.equal(paid.activateBanishment(paid.p1),false,"No second activation without charge");
assert.equal(paid.PGR.inventoryAdd(paid.p1,{kind:"banishment",qty:1}),true);
assert.equal(paid.activateBanishment(paid.p1),false,"Already-broken supernatural ward cannot eat a second charge");
assert.equal(paid.PGR.inventoryKindCount(paid.p1,"banishment"),1);
assert.equal(paid.run.stats.wardsBroken,1,"Exactly one recorded Ward Break");
assert.equal(paid.score,0,"Ward Break alone must not grant kill score");
assert.notEqual(JSON.stringify(paid.p1.inventory),paidInitial,"One-charge ownership state changes only on valid payment");


// Source-executed P0 Flask sight: the real CCGAI ray respects locked doors,
// walls and decor, and a failed B press never charges the solo player.
function wardSightFixture({asCount=false,gate="locked",wall=false}={}){
  const t=soloEncounter(),ctx=t.ctx;
  if(asCount){
    ctx.host.enemies=ctx.host.enemies.filter(e=>!e.deathStalker);
    t.count.x=5;t.count.y=5;
  }
  ctx.host.doors=gate==="none"?[]:[{id:"ward-line-gate",type:"room",roomId:0,
    x:3,y:3,locked:gate==="locked",open:gate==="open"}];
  if(wall)ctx.world.map[3][3]=1;
  assert.equal(ctx.PGR.inventoryAdd(ctx.p1,{kind:"banishment",qty:1,name:"Ward-Break Charge"}),true);
  return t;
}
for(const asCount of [false,true]){
  const f=wardSightFixture({asCount}),ctx=f.ctx;
  const initial=JSON.stringify(ctx.p1.inventory),notices=[];
  ctx.showToast=(title,message)=>notices.push({title,message});
  const sealed=ctx.banishmentState(ctx.p1);
  assert.equal(sealed.blocked.length,1,"In-range sealed Warden behind closed gate is classified as obstructed");
  assert.equal(sealed.blocked[0].id,asCount?"count-loadula":"death-stalker-floor-4");
  assert.equal(sealed.ready,false,
    "Closed room gate must block B targeting, even inside the charge range");
  assert.equal(ctx.activateBanishment(ctx.p1),false);
  assert.match(notices.at(-1).title,/WARD-BREAK SIGHT BLOCKED/,"B explains the actual blocked target");
  assert.match(notices.at(-1).message,/No charge spent/,"Blocked feedback confirms no payment");
  assert.match(notices.at(-1).message,asCount?/Count Loadula/:/Death Stalker/);
  assert.equal(JSON.stringify(ctx.p1.inventory),initial,"Closed gate must preserve exact Flask");
  assert.equal(ctx.run.stats.wardsBroken||0,0);
  ctx.host=JSON.parse(JSON.stringify(ctx.host));
  assert.equal(ctx.banishmentState(ctx.p1).ready,false,"Saved locked gate remains blocked");
  assert.equal(ctx.banishmentState(ctx.p1).blocked.length,1,"JSON-restored closed gate preserves blocked reason");
  ctx.host.doors[0].open=true;ctx.host.doors[0].locked=false;
  assert.equal(ctx.banishmentState(ctx.p1).ready,true);
  assert.equal(ctx.banishmentState(ctx.p1).blocked.length,0,"Opened gate removes the obstruction warning");
  assert.equal(ctx.activateBanishment(ctx.p1),true,"Opening room gate restores normal B use");
  assert.equal(ctx.PGR.inventoryKindCount(ctx.p1,"banishment"),0);
  assert.equal(ctx.run.stats.wardsBroken,1);
  const target=asCount?ctx.host.stalker:ctx.host.enemies.find(e=>e.deathStalker);
  assert.equal(target.v142WardBroken,true);
  assert.equal(ctx.activateBanishment(ctx.p1),false,"No second charge can be spent");
}
const wallWard=wardSightFixture({gate:"none",wall:true}),wallCtx=wallWard.ctx;
assert.equal(wallCtx.banishmentState(wallCtx.p1).ready,false,"Solid stone blocks supernatural ward-break");
assert.equal(wallCtx.banishmentState(wallCtx.p1).blocked.length,1,"Stone wall has a truthful obstruction reason");
const wallNotices=[];wallCtx.showToast=(title,message)=>wallNotices.push({title,message});
assert.equal(wallCtx.activateBanishment(wallCtx.p1),false);
assert.match(wallNotices.at(-1).title,/WARD-BREAK SIGHT BLOCKED/);
assert.equal(wallCtx.PGR.inventoryKindCount(wallCtx.p1,"banishment"),1);
wallCtx.world.map[3][3]=0;
assert.equal(wallCtx.banishmentState(wallCtx.p1).ready,true);
assert.equal(wallCtx.activateBanishment(wallCtx.p1),true);
const visibleWard=wardSightFixture({gate:"none",wall:true}),visibleCtx=visibleWard.ctx;
visibleWard.count.x=2;visibleWard.count.y=7;
assert.equal(visibleCtx.banishmentState(visibleCtx.p1).nearest,visibleWard.count,
  "Visible Count may be selected instead of nearer blocked Stalker");
assert.equal(visibleCtx.banishmentState(visibleCtx.p1).blocked[0],visibleWard.death,
  "A blocked nearer Stalker cannot prevent payment to a distinct visible sealed Count");
assert.equal(visibleCtx.activateBanishment(visibleCtx.p1),true);
assert.notEqual(visibleWard.death.v142WardBroken,true);
assert.equal(visibleWard.count.v142WardBroken,true);



// P0 Floor 5: execute the actual canvas owners. A paid Ward-Break is
// permanent vulnerability, even after Count's short legacy stun expires.
// Rendering must never keep labelling a breakable Death Stalker indestructible.
const rendererSource=readOwner("game-render");
function rendererSection(start,end){
  const from=rendererSource.indexOf(start),to=rendererSource.indexOf(end,from+start.length);
  assert.ok(from>=0&&to>from,"Missing authoritative render section "+start);
  return rendererSource.slice(from,to);
}
const wardLabels=[],wardBars=[];
const wardCanvas=new Proxy({createRadialGradient(){return {addColorStop(){}}}},{
  get(target,key){return key in target?target[key]:()=>{}},
  set(target,key,value){target[key]=value;return true}
});
const wardRender={
  window:{CCGDungeonEnemyIdentity:{label(){return null}}},
  host:{stalker:null},run:{floor:5},focus:{x:4,y:4},
  performance:{now(){return 10000}},
  C:{tile:40,stalker:{name:"Count Loadula"},enemy:{followerLightRadius:5}},
  P:{red:"red",purple:"purple",white:"white",gold:"gold",cyan:"cyan"},
  ctx:wardCanvas,tileInRenderView(){return true},visibleTo(){return true},
  enemyScreen:e=>({x:e.x*40,y:e.y*40}),ws:(x,y)=>({x:x*40,y:y*40}),
  drawGrotesqueBossSprite(){return true},drawPunyEnemySprite(){return true},
  drawAuthoredDungeonEnemySprite(){return true},drawPixelEnemySprite(){},
  drawEnemyChargeTelegraph(){},drawTransientHealth:e=>wardBars.push(e.id||"count"),
  label:text=>wardLabels.push(text),px(){}
};
// The live renderer shares the canonical Shield Knight identity predicate.
const shieldOwner=readOwner("game-local-runtime");
const shieldFrom=shieldOwner.indexOf("function r302ShieldActor("),shieldTo=shieldOwner.indexOf("function r302ShieldBlock(",shieldFrom);
assert.ok(shieldFrom>=0&&shieldTo>shieldFrom,"Missing canonical shield identity predicate");
vm.createContext(wardRender);
vm.runInContext(
  shieldOwner.slice(shieldFrom,shieldTo)+"\n"+  "const dungeonRenderPerformance={quality:\"rich\"};\n"+
  rendererSection("function dungeonRenderQuality(){","window.CCGLostSizzlerV142R70RenderPerformance=")+
  // Include the real warning owner introduced by R192; the Ward-Break fixture
  // has no active arena encounter and must not paint a Guardian burst warning.
  rendererSection("function r291ActorContact(","function enemyAnimationPose(")+
  rendererSection("function drawGuardianBurstWarning(","function drawEnemy(e){")+
  rendererSection("function drawEnemy(e){","function drawStalker(){")+
  rendererSection("function drawStalker(){","function drawPlayerResources(")+
  ";this.renderEnemy=drawEnemy;this.renderCount=drawStalker;",
  wardRender,{filename:"game-render.js:Ward-Break render owners"}
);
function checkWardenRender(draw,expectedLabel,expectedBars){
  wardLabels.length=0;wardBars.length=0;draw();
  assert.ok(String(wardLabels.at(-1)).includes(expectedLabel),
    "Actual canvas label must contain "+expectedLabel+"; got "+wardLabels.at(-1));
  assert.equal(wardBars.length,expectedBars,"Actual health-bar ownership must match immunity");
}
const sealedDeath={id:"death-stalker-floor-5",x:4,y:4,alive:true,
  deathStalker:true,voidStalker:true,kind:"ghost"};
checkWardenRender(()=>wardRender.renderEnemy(sealedDeath),"INDESTRUCTIBLE",0);
const brokenDeath={...sealedDeath,v142WardBroken:true,v142WardState:"broken",hp:11,maxHp:34,hpBarMs:5000};
checkWardenRender(()=>wardRender.renderEnemy(brokenDeath),"VULNERABLE",1);
checkWardenRender(()=>wardRender.renderEnemy({...brokenDeath,v142WardState:"defeated"}),"INDESTRUCTIBLE",0);
wardRender.host.stalker={id:"count-loadula",x:4,y:4,awake:true,vulnerableMs:0,hp:31,maxHp:47,hpBarMs:5000};
checkWardenRender(()=>wardRender.renderCount(),"COUNT LOADULA",0);
wardRender.host.stalker.v142WardBroken=true;wardRender.host.stalker.v142WardState="broken";
checkWardenRender(()=>wardRender.renderCount(),"VULNERABLE",1);
wardRender.host.stalker.v142WardBroken=false;wardRender.host.stalker.vulnerableMs=200;
checkWardenRender(()=>wardRender.renderCount(),"VULNERABLE",1);
console.log("PASS real canvas Warden labels/health follow sealed, Ward-Broken and legacy temporary-vulnerable state");

// R171: a lost primary defeat ledger must not resurrect a Warden whose
// timed chamber or matching cleansed domain independently records its defeat.
// The ordinary singleton recovery for undefeated actors remains intact.
const r171Guard=soloEncounter().ctx.SYS.enforceDeathStalkerSingleton;
const r171Id="death-stalker-floor-4";
const r171Missing=extra=>({
  enemies:[],deathStalkerId:r171Id,deathStalkerSpawn:{x:5,y:5,roomId:0},
  v142CampaignFloor:4,defeatedDeathStalkers:[],timedRooms:[],voidStalkers:[],
  ...extra
});
const timedWitness=r171Missing({timedRooms:[{id:"timed0",hunterId:r171Id,stalkerDefeated:true}]});
assert.equal(r171Guard(timedWitness),null,"A defeated timed-chamber Warden must never be reconstructed");
assert.deepEqual(Array.from(timedWitness.defeatedDeathStalkers),[r171Id],
  "Lost defeat ledger should be repaired from exact matching timed-chamber evidence");
assert.equal(timedWitness.enemies.length,0);
r171Guard(timedWitness);
assert.equal(timedWitness.enemies.length,0,"Later gameplay ticks cannot resurrect a timed-chamber defeat");
const domainWitness=r171Missing({v142WardenDomain:{floor:4,sourceId:r171Id,cleansed:true}});
assert.equal(r171Guard(domainWitness),null,"Cleansed Death Stalker domain must suppress reconstruction");
assert.deepEqual(Array.from(domainWitness.defeatedDeathStalkers),[r171Id]);
const unrelatedCount=r171Missing({v142WardenDomain:{floor:4,sourceId:"count-loadula",cleansed:true}});
assert.equal(r171Guard(unrelatedCount).id,r171Id,"A Count-only clearance cannot erase the living Death Stalker");
assert.equal(unrelatedCount.enemies.length,1);
const genuinelyMissing=r171Missing();
assert.equal(r171Guard(genuinelyMissing).id,r171Id,"Undefeated missing Death Stalker must still be repaired");
assert.equal(r171Guard(genuinelyMissing).id,r171Id);
assert.equal(genuinelyMissing.enemies.length,1,"Repeated singleton checks cannot create duplicates");
const staleDuplicate=r171Missing({
  enemies:[{id:r171Id,x:5,y:5,alive:true,deathStalker:true,voidStalker:true}],
  v142WardenDomain:{floor:4,sourceId:r171Id,cleansed:true}
});
assert.equal(r171Guard(staleDuplicate).alive,false,
  "An old live duplicate cannot override an independently confirmed domain defeat");
console.log("PASS R171 independent Warden defeat tombstones and retained single-spawn recovery");

// R173: a real campaign run keeps its resolved Warden's exact source ID,
// even if a partial host restore loses the defeated-ID, timed-room and
// transient domain records. That last independent tombstone must be honoured.
const r173Saved={floor:4,v142WardenFloors:{"4":{resolved:true,resolvedSourceId:r171Id}}};
const r173Missing=r171Missing();
assert.equal(r171Guard(r173Missing,r173Saved),null,
  "Persisted, exact-floor Death Stalker clearance must prevent reconstruction");
assert.deepEqual(Array.from(r173Missing.defeatedDeathStalkers),[r171Id],
  "Reconciliation should repair the missing defeat list from serialized run evidence");
r171Guard(r173Missing,r173Saved);
assert.equal(r173Missing.enemies.length,0,
  "Later ticks cannot create a duplicate after run-state defeat reconciliation");
const r173Stale=r171Missing({enemies:[{
  id:r171Id,x:5,y:5,alive:true,deathStalker:true,voidStalker:true
}]});
assert.equal(r171Guard(r173Stale,r173Saved).alive,false,
  "A live stale Death Stalker must be marked defeated by its matching run tombstone");
const r173FreshHost=r171Missing({deathStalkerId:"",
  enemies:[{id:r171Id,x:5,y:5,alive:true,deathStalker:true,voidStalker:true}]
});
assert.equal(r171Guard(r173FreshHost,r173Saved).alive,false,
  "A newly generated host without a saved ID must respect run-level defeat");
const r173WrongSource={floor:4,v142WardenFloors:{"4":{resolved:true,resolvedSourceId:"count-loadula"}}};
const r173WrongFloor={floor:5,v142WardenFloors:{"4":{resolved:true,resolvedSourceId:r171Id}}};
assert.equal(r171Guard(r171Missing(),r173WrongSource).id,r171Id,
  "Count Loadula's clearance must not remove the unbeaten Death Stalker");
assert.equal(r171Guard(r171Missing(),r173WrongFloor).id,r171Id,
  "A prior floor's clearance must not suppress a new floor Warden");
console.log("PASS R173 serialised exact-source defeat survives lost host tombstones");

// R174: independent per-floor tombstones survive a transient rebuilt host for
// BOTH named supernatural actors, even when no Warden-domain record exists.
const r174Ledger={floor:4,v142DefeatedWardenIds:{"4":[r171Id,"count-loadula"]}};
const r174Host=r171Missing({
  stalker:{id:"count-loadula",awake:false,permanentlyBanished:false,near:true,
    hp:42,maxHp:42,spawnTimer:100,stunMs:20}
});
assert.equal(r171Guard(r174Host,r174Ledger),null,
  "A run-level Death Stalker tombstone alone must suppress host reconstruction");
assert.deepEqual(Array.from(r174Host.defeatedDeathStalkers),[r171Id],
  "A missing Death Stalker host ledger must be repaired from the run record");
assert.equal(r174Host.stalker.permanentlyBanished,true,
  "Previously defeated Count Loadula must remain banished after host recreation");
assert.equal(r174Host.stalker.awake,false);
assert.equal(r174Host.stalker.hp,0);
assert.equal(r174Host.stalker.v142WardenDefeated,true);
assert.equal(r174Host.stalker.v142WardenRewarded,true);
assert.equal(r174Host.stalker.spawnTimer,Number.POSITIVE_INFINITY);
r171Guard(r174Host,r174Ledger);
assert.equal(r174Host.enemies.length,0,
  "Repeated singleton ticks cannot resurrect a recorded Death Stalker");
assert.equal(r174Host.stalker.permanentlyBanished,true);
const r174Unbeaten=r171Missing({stalker:{id:"count-loadula",awake:false,permanentlyBanished:false,spawnTimer:100}});
const r174NewRun={floor:4,v142DefeatedWardenIds:{}};
assert.equal(r171Guard(r174Unbeaten,r174NewRun)?.id,r171Id,
  "A fresh run may still reconstruct an actually unbeaten Death Stalker");
assert.equal(r174Unbeaten.stalker.permanentlyBanished,false,
  "A fresh run must not inherit an old Count Loadula defeat");
const r174NextFloor=r171Missing({
  v142CampaignFloor:5,deathStalkerId:"death-stalker-floor-5",
  stalker:{id:"count-loadula",awake:false,permanentlyBanished:false,spawnTimer:100}
});
assert.equal(r171Guard(r174NextFloor,r174Ledger)?.id,"death-stalker-floor-5",
  "Floor 4's saved victories must not erase a Floor 5 Death Stalker");
assert.equal(r174NextFloor.stalker.permanentlyBanished,false,
  "Floor 4 Count tombstones must not affect Count on Floor 5");
const r174CountDomain=r171Missing({stalker:{
  id:"count-loadula",awake:true,permanentlyBanished:false,spawnTimer:0
}});
r171Guard(r174CountDomain,{
  floor:4,v142WardenFloors:{"4":{resolved:true,resolvedSourceId:"count-loadula"}}
});
assert.equal(r174CountDomain.stalker.permanentlyBanished,true,
  "Legacy Count-owned cleansed domain should also survive without the new tombstone");
console.log("PASS R174 independent Count and Death Stalker floor tombstones / fresh-floor safety");

// R182: a legitimately defeated floor Warden must remain defeated if a
// regenerated host assigns its singleton a DIFFERENT actor ID. Earlier exact-ID
// tombstones could not recognise that stale-host identity. Match the saved
// floor/domain type rather than removing the independent Count or future floors.
const r182OriginalId="death-stalker-floor-4-old",r182RegeneratedId="death-stalker-floor-4-rebuilt";
const r182ClearedRun={floor:4,
  v142WardenFloors:{"4":{resolved:true,sourceKind:"death-stalker",
    sourceId:r182OriginalId,resolvedSourceId:r182OriginalId}},
  v142DefeatedWardenIds:{"4":[r182OriginalId]}};
const r182RebuiltHost=staleId=>r171Missing({
  deathStalkerId:staleId,enemies:[{id:r182RegeneratedId,x:5,y:5,
    alive:true,deathStalker:true,voidStalker:true}]
});
const r182Restored=r182RebuiltHost(r182RegeneratedId);
assert.equal(r171Guard(r182Restored,r182ClearedRun).alive,false,
  "A regenerated ID must not revive an already-cleansed same-floor Death Stalker");
assert.ok(r182Restored.defeatedDeathStalkers.includes(r182RegeneratedId),
  "The regenerated ID must enter the host defeat ledger");
r171Guard(r182Restored,r182ClearedRun);
assert.equal(r182Restored.enemies.length,1,"Repeated reconciliation must preserve singleton count");
assert.equal(r182Restored.enemies[0].alive,false,
  "Subsequent ticks must not reawaken a regenerated defeated Warden");
const r182StaleHostId=r182RebuiltHost(r182OriginalId);
assert.equal(r171Guard(r182StaleHostId,r182ClearedRun).alive,false,
  "A stale host ID must not bypass run-level floor clearance");
const r182CountOnly={floor:4,v142WardenFloors:{"4":{
  resolved:true,sourceKind:"count-loadula",resolvedSourceId:"count-loadula"}}};
assert.equal(r171Guard(r182RebuiltHost(r182RegeneratedId),r182CountOnly).alive,true,
  "Count-only clearance must not erase a separate undefeated Death Stalker");
const r182NotCleared={floor:4,v142WardenFloors:{"4":{
  resolved:false,sourceKind:"death-stalker",resolvedSourceId:r182OriginalId}}};
assert.equal(r171Guard(r182RebuiltHost(r182RegeneratedId),r182NotCleared).alive,true,
  "An unresolved Death Stalker domain must not be treated as defeated");
const r182WrongFloor={floor:5,v142WardenFloors:{"5":{
  resolved:true,sourceKind:"death-stalker",resolvedSourceId:r182OriginalId}}};
assert.equal(r171Guard(r182RebuiltHost(r182RegeneratedId),r182WrongFloor).alive,true,
  "Another floor's defeat must not suppress the active Floor 4 Warden");
console.log("PASS R182 changed-ID restored Warden stays defeated; fresh, Count and cross-floor safeguards");






// R171_REAL_ALCHEMIST_FLASK_ROUNDTRIP: use the real Essence
// award/budget owner, Alchemist purchase boundary and both supernatural
// Ward-Break combat actors in one encounter. The Vessel can hold only
// enough Essence for ONE charge, so earn the next three after spending it.
const alchemistRoundTrip=soloEncounter(),ar=alchemistRoundTrip.ctx,arNotices=[];
ar.p1.x=6;ar.p1.y=5;
ar.p1.banishmentEssence=0;
ar.activeShop={id:"alchemist-test",title:"BANISHMENT ALCHEMIST",v142Alchemist:true};
ar.window.CCGDungeonProgressionFoundation={ready:true};
ar.window.CCGLostSizzlerV142ProceduralOverhaul={essenceCost:()=>3};
ar.buyShopItem=()=>false;
ar.renderShop=()=>{};
ar.showToast=(title,message)=>arNotices.push({title:String(title),message:String(message)});

// Source-execute the actual procedural economy functions, not a made-up
// six-Essence starting balance that the live Vessel disallows.
const r171EconomySource=readOwner("v10-42-procedural-overhaul");
const r171EconomyStart=r171EconomySource.indexOf("  function floorEssenceState(");
const r171EconomyEnd=r171EconomySource.indexOf("  function scanEssenceSources(",r171EconomyStart);
assert.ok(r171EconomyStart>=0&&r171EconomyEnd>r171EconomyStart,
  "Real floor Essence award and budget functions must be present");
ar.PD={essenceRequired:3};
ar.PROG=ar.PGR;
ar.currentHost=()=>ar.host;
ar.currentRun=()=>ar.run;
ar.essenceCost=()=>3;
ar.initRpg=()=>{};
ar.announce=()=>{};
vm.runInContext(r171EconomySource.slice(r171EconomyStart,r171EconomyEnd)+
  "\nthis.r171AwardEssence=awardEssence;",ar,
  {filename:"v10-42-procedural-overhaul.js::floorEssenceState/awardEssence"});
for(let i=0;i<3;i++){
  assert.equal(ar.r171AwardEssence(ar.p1,1,"First charge source",{silent:true}),true,
    "Real Essence awards must fund the first Flask");
}
assert.equal(ar.p1.banishmentEssence,3,"The Vessel fills to one Flask cost, not six");
assert.equal(ar.r171AwardEssence(ar.p1,1,"Overfill source",{silent:true}),false,
  "Vessel cannot accept more Essence until a charge is spent");

vm.runInContext(readOwner("v10-42-artefact-shop-stability"),ar,
  {filename:"v10-42-artefact-shop-stability.js"});
assert.equal(ar.window.CCGLostSizzlerV142ArtefactShopStability.isInstalled(),true,
  "Real shop boundary must be installed before live Alchemist purchases");
assert.equal(ar.buyShopItem("banishment"),true,"First actual Alchemist purchase succeeds");
assert.equal(ar.p1.banishmentEssence,0,"First purchase deducts only the required Essence");
assert.equal(ar.PGR.inventoryKindCount(ar.p1,"banishment"),1);
assert.equal(ar.buyShopItem("banishment"),false,
  "Real Alchemist must refuse a second charge while the first is carried");
assert.equal(ar.p1.banishmentEssence,0,"Refused extra Flask cannot consume Essence");
assert.equal(ar.activateBanishment(ar.p1),true,
  "First shop-purchased charge breaks the nearer sealed Death Stalker");
assert.equal(alchemistRoundTrip.death.v142WardBroken,true);
assert.equal(ar.PGR.inventoryKindCount(ar.p1,"banishment"),0);

for(let i=0;i<3;i++){
  assert.equal(ar.r171AwardEssence(ar.p1,1,"Second charge source",{silent:true}),true,
    "Further earned Essence must refill the Vessel after first Ward Break");
}
assert.equal(ar.p1.banishmentEssence,3);
assert.equal(ar.r171AwardEssence(ar.p1,1,"Beyond floor budget",{silent:true}),false,
  "The two-Warden floor cannot grant unlimited extra Essence");
assert.equal(ar.buyShopItem("banishment"),true,
  "Alchemist must allow a second purchase after first charge is consumed");
assert.equal(ar.p1.banishmentEssence,0);
assert.equal(ar.PGR.inventoryKindCount(ar.p1,"banishment"),1);
assert.equal(ar.activateBanishment(ar.p1),true,
  "Second genuinely purchased charge breaks the different sealed Count");
assert.equal(alchemistRoundTrip.count.v142WardBroken,true);
assert.equal(ar.run.stats.wardsBroken,2);
assert.equal(ar.PGR.inventoryKindCount(ar.p1,"banishment"),0);
assert.equal(ar.activateBanishment(ar.p1),false,
  "A third attempt without a new charge must not affect either Warden");
assert.equal(ar.run.stats.wardsBroken,2);
assert.equal(ar.score,0,"Ward-breaking alone cannot award combat kill score");
console.log("PASS R171 real Essence earn-buy-break-re-earn-buy-break against both Wardens");

console.log("PASS solo paired guardian/Stalker combat and safe, reachable, reserved Warden caches");


// R188: Count may own the optional domain even though the separate Death
// Stalker was defeated and rewarded. A regenerated actor must not lose that
// canonical same-floor tombstone, nor trigger the late reward settlement.
const r188Saved={floor:4,stats:{kills:2,wardenKills:2},
  v142WardenFloors:{"4":{resolved:true,sourceKind:"count-loadula",resolvedSourceId:"count-loadula"}},
  v142DefeatedWardenIds:{"4":[r171Id,"count-loadula"]}};
const r188RebuiltId="death-stalker-floor-4-rebuilt";
const r188Host=pointer=>r171Missing({deathStalkerId:pointer,
  enemies:[{id:r188RebuiltId,x:5,y:5,alive:true,hp:40,deathStalker:true,voidStalker:true,v142WardBroken:true,v142WardState:"broken"}],
  stalker:{id:"count-loadula",awake:true,hp:30}});
for(const pointer of [r188RebuiltId,r171Id,""]){
  const h=r188Host(pointer),actor=r171Guard(h,r188Saved);
  assert.equal(actor.alive,false,"Independent canonical kill survives changed/missing host pointer with a Count-owned domain");
  assert.equal(actor.hp,0);
  assert.equal(actor.v142WardenDefeated,true);
  assert.equal(actor.v142WardenRewarded,true,"Previously settled kill is not a new reward");
  assert.equal(actor.v142WardBroken,false);
  assert.equal(actor.v142WardState,"defeated");
  assert.ok(h.defeatedDeathStalkers.includes(r188RebuiltId));
  assert.equal(h.stalker.permanentlyBanished,true);
  r171Guard(h,r188Saved);
  assert.equal(h.enemies.length,1);
  assert.equal(h.enemies[0].alive,false);
}
const r188Absent=r188Host(r188RebuiltId);r188Absent.enemies=[];
assert.equal(r171Guard(r188Absent,r188Saved),null,"Regenerated pointer cannot recreate an independently defeated missing singleton");
assert.equal(r188Absent.enemies.length,0);
const r188Alias=r188Host("old-ds");
assert.equal(r171Guard(r188Alias,{floor:4,v142DefeatedWardenIds:{"4":["old-ds"]}}).alive,false,
  "The saved former singleton ID also proves a stale replacement is defeated");
for(const state of [{floor:4},{floor:4,v142DefeatedWardenIds:{"4":["count-loadula"]}},
  {floor:5,v142DefeatedWardenIds:{"5":["death-stalker-floor-5"]}}]){
  assert.equal(r171Guard(r188Host(r188RebuiltId),state).alive,true,"Fresh, Count-only or mismatched-floor records cannot defeat this actor");
}
const r188Next=r188Host("death-stalker-floor-5");r188Next.v142CampaignFloor=5;
r188Next.enemies[0].id="death-stalker-floor-5";
assert.equal(r171Guard(r188Next,{...r188Saved,floor:5}).alive,true,"Earlier-floor victory cannot erase the next floor's encounter");

// The real Warden maintenance timer must not award score, XP, Essence or
// a new cache when the singleton reconciles a stale broken-ward actor.
const r188Pair=soloEncounter(),r188Ctx=r188Pair.ctx;
r188Ctx.run=JSON.parse(JSON.stringify(r188Saved));
r188Ctx.host.v142CampaignFloor=4;
r188Ctx.host.deathStalkerId=r188RebuiltId;
r188Pair.death.id=r188RebuiltId;
r188Pair.death.v142WardBroken=true;
r188Pair.death.v142WardState="broken";
r188Pair.death.hp=40;
r188Ctx.SYS.enforceDeathStalkerSingleton(r188Ctx.host,r188Ctx.run);
r188Pair.advance(2100);
assert.equal(r188Pair.death.alive,false);
assert.equal(r188Pair.death.v142WardenRewarded,true);
assert.equal(r188Ctx.run.stats.wardenKills,2);
assert.equal(r188Ctx.score,0);
assert.equal(r188Ctx.p1.totalXp,0);
assert.equal(r188Ctx.p1.banishmentEssence||0,0);
assert.equal(r188Ctx.host.chests.length,0);
console.log("PASS R188 independent saved Death Stalker kill survives rebuilt IDs without repeat rewards, Count-only or cross-floor suppression");
