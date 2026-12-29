import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source=readFileSync(new URL("../js/game-play.js",import.meta.url),"utf8");
const progression=readFileSync(new URL("../js/progression.js",import.meta.url),"utf8");
const capStart=progression.indexOf("function armourCap("),capEnd=progression.indexOf("function wearableTorchBonus(",capStart);
assert.ok(capStart>=0&&capEnd>capStart);
const armourCap=new Function(progression.slice(capStart,capEnd)+";return armourCap;")();

const start=source.indexOf("function r492LateRoomEvent(");
const from=start<0?source.indexOf("function updateRoomEvents(dt)"):start;
const end=source.indexOf("function processAchievements()",from);
assert.ok(from>=0&&end>from);
const build=new Function("Math","window","C","PGR","state","showToast","r423LocalLootCell","r433ReachableLootCell","W",source.slice(from,end)+`
 const {run,host,world,players}=state;
 const localPlayers=()=>players;
 return updateRoomEvents;
`);
function scenario(roll,change=()=>{},dt=1){
 const state={run:{floor:12,alert:40},host:{enteredRoomIds:[0],nextEvent:1,revision:0,alertLevel:40,enemies:[],generators:[],items:[]},world:{rooms:[{id:0,x:0,y:0,w:4,h:4}]},players:[{id:"P1",x:1,y:1,health:5,torchMs:10000,inventory:[{kind:"torch",qty:2}]}]};
 change(state);
 const messages=[],randoms=[0,roll,0];
 const math=Object.create(Math);math.random=()=>randoms.shift()??0;
 const step=build(math,{}, {player:{torchMs:30000}}, {wearableTorchBonus:p=>p.gearTorchBonus||0,armourCap},state,(title)=>messages.push(title),()=>({x:2,y:2}),()=>state.unreachable?null:state.wrongRoom?{x:9,y:9}:{x:2,y:2},{roomAt:(_w,x,y)=>x===2&&y===2?0:99});
 step(dt);
 return {...state,messages};
}
let a=scenario(.72);assert.deepEqual(a.messages,["PATROL LULL"]);assert.equal(a.run.alert,26);assert.equal(a.host.alertLevel,26);assert.equal(a.host.revision,1);assert.equal(a.host.nextEvent,42000);
a=scenario(.79,s=>s.run.alert=3);assert.equal(a.run.alert,0);
a=scenario(.72,s=>s.run.alert=0);assert.deepEqual(a.messages,["THE DUNGEON SHIFTS"]);assert.equal(a.run.alert,8);
const gen=(id,ms,extra={})=>({id,roomId:1,alive:true,powered:true,spawnCooldown:ms,...extra});
a=scenario(.80,s=>s.host.generators=[gen("gen0",7000),gen("gen1",2000),gen("gen2",16000),gen("gen3",10,{alive:false}),gen("warden-gen",1),gen("gen4",1,{powered:false}),gen("gen5",1,{roomId:9})],1);
// Explicit protected chamber exclusion, tested separately below.
assert.deepEqual(a.messages,["NEST DORMANCY"]);assert.equal(a.host.generators[6].spawnCooldown,12000);assert.equal(a.host.generators[1].spawnCooldown,2000);
a=scenario(.87,s=>{s.host.sigilRoomId=9;s.host.generators=[gen("gen0",7000),gen("gen1",2000),gen("gen2",16000),gen("gen3",10,{alive:false}),gen("warden-gen",1),gen("gen4",1,{powered:false}),gen("gen5",1,{roomId:9})]});
assert.deepEqual(a.host.generators.map(g=>g.spawnCooldown),[7000,12000,16000,10,1,1,1]);assert.equal(a.host.revision,1);
a=scenario(.80,s=>s.host.generators=[gen("gen0",15000)]);assert.deepEqual(a.messages,["THE DUNGEON SHIFTS"]);assert.equal(a.host.generators[0].spawnCooldown,15000);
a=scenario(.88,s=>s.players.push({id:"P2",health:5,torchMs:34000,torchBonusMs:2000,gearTorchBonus:3000,inventory:[{kind:"torch",qty:1}]},{id:"P3",health:5,torchMs:0},{id:"P4",health:0,torchMs:10000},{id:"P5",health:5,torchMs:40000}));
assert.deepEqual(a.messages,["EMBER RESURGENCE"]);assert.deepEqual(a.players.map(p=>p.torchMs),[16000,35000,0,10000,40000]);assert.equal(a.players[0].inventory[0].qty,2);assert.equal(a.players[1].inventory[0].qty,1);assert.equal(a.host.revision,1);
a=scenario(.95,s=>s.players[0].torchMs=0);assert.deepEqual(a.messages,["THE DUNGEON SHIFTS"]);assert.equal(a.players[0].torchMs,0);
for(const roll of [.72,.80,.88])for(const protect of [
 s=>s.run.floor=7,s=>s.players[0].health=0]){
 a=scenario(roll,s=>{s.host.generators=[gen("gen0",2000)];protect(s)});
 assert.deepEqual(a.messages,["THE DUNGEON SHIFTS"]);assert.equal(a.host.generators[0].spawnCooldown,2000);assert.equal(a.players[0].torchMs,10000);
}
a=scenario(.88,s=>{s.run.tutorialSandbox=true;s.world.r413Training=true});assert.deepEqual(a.messages,[]);assert.equal(a.host.nextEvent,1);assert.equal(a.host.revision,0);
a=scenario(.88,s=>s.host.nextEvent=100,1);assert.deepEqual(a.messages,[]);assert.equal(a.host.nextEvent,99);
a=scenario(.96);assert.deepEqual(a.messages,["THE DUNGEON SHIFTS"]);assert.equal(a.run.alert,48);
a=scenario(.1,s=>s.host.generators=[gen("gen0",4000)]);assert.deepEqual(a.messages,["MONSTER NEST AWAKENS"]);assert.equal(a.host.generators[0].spawnCooldown,0);
a=scenario(.3,s=>s.host.enemies=[{id:"e0",alive:true,aiState:"idle"}]);assert.deepEqual(a.messages,["PATROL SHIFT"]);assert.equal(a.run.alert,58);assert.equal(a.host.enemies[0].aiState,"search");
a=scenario(.6);assert.deepEqual(a.messages,["SUPPLY SIGNAL DETECTED"]);assert.equal(a.host.items[0].kind,"ammo");

// Actual armourCap owner; independent living players, no resource spillover.
a=scenario(.96,s=>{
 s.players[0].armor=5;s.players[0].wearables={body:{armourBonus:4}};s.players[0].gold=9;
 s.players.push({id:"P2",health:3,armor:15,wearables:{body:{armourBonus:4}}},{id:"P3",health:3,armor:0},{id:"P4",health:0,armor:3},{id:"P5",health:3,armor:12},{id:"P6",health:3,armor:19},{id:"P7",health:3,armor:NaN});
});
assert.deepEqual(a.messages,["ARMOURER'S ECHO"]);assert.deepEqual(a.players.map(p=>p.armor),[7,16,0,3,12,19,NaN]);
assert.equal(a.players[0].wearables.body.armourBonus,4);assert.equal(a.players[0].gold,9);assert.equal(a.players[0].health,5);assert.equal(a.players[0].torchMs,10000);assert.equal(a.players[0].inventory[0].qty,2);assert.equal(a.run.alert,40);assert.equal(a.host.revision,1);
for(const roll of [.96,.98,.989999]){
 a=scenario(roll,s=>{s.run.floor=15;s.players[0].armor=11;});assert.deepEqual(a.messages,["ARMOURER'S ECHO"]);assert.equal(a.players[0].armor,12);
}
for(const protect of [
 s=>s.run.floor=9,s=>s.players[0].health=0]){
 a=scenario(.97,s=>{s.players[0].armor=5;protect(s)});assert.deepEqual(a.messages,["THE DUNGEON SHIFTS"]);assert.equal(a.players[0].armor,5);
}
for(const roll of [.99,.999999]){a=scenario(roll,s=>s.players[0].armor=5);assert.deepEqual(a.messages,["THE DUNGEON SHIFTS"]);assert.equal(a.players[0].armor,5);}
for(const armor of [0,-2,12,14,NaN,2.5]){a=scenario(.97,s=>s.players[0].armor=armor);assert.deepEqual(a.messages,["THE DUNGEON SHIFTS"]);assert.ok(Object.is(a.players[0].armor,armor));}
a=scenario(.97,s=>{s.players[0].armor=20;s.players[0].wearables={head:{armourBonus:6},body:{armourBonus:9}}});assert.equal(a.players[0].armor,21);

// R505: the ambient wake must affect only a powered ordinary nest with a
// future cooldown, never a scripted/sigil nest or an already-due spawn.
const wakeNests=()=>[gen("warden-gen",5000),gen("gen0",4000,{powered:false}),gen("gen1",3000,{roomId:9}),gen("gen2",2000,{alive:false}),gen("gen3",0),gen("gen4",NaN),gen("gen5",6000)];
a=scenario(.1,s=>{s.host.sigilRoomId=9;s.host.generators=wakeNests();});
assert.deepEqual(a.messages,["MONSTER NEST AWAKENS"]);assert.deepEqual(a.host.generators.map(g=>g.spawnCooldown),[5000,4000,3000,2000,0,NaN,0]);
for(const roll of [0,.24999]){
 a=scenario(roll,s=>{s.host.sigilRoomId=9;s.host.generators=wakeNests().slice(0,-1);});
 assert.deepEqual(a.messages,[]);assert.deepEqual(a.host.generators.map(g=>g.spawnCooldown),[5000,4000,3000,2000,0,NaN]);
 assert.equal(a.host.nextEvent,42000);assert.equal(a.run.alert,40);
}
console.log("R505 ambient nest wake isolation PASS");

// R505: no random room event may interfere with a sealed campaign objective.
// Cover all legacy and late event bands, not just the former late-event guard.
const locks=[
 s=>{s.host.sigilLockdown=true;return ()=>{s.host.sigilLockdown=false;}},
 s=>{s.host.memoryPuzzle={lockdownActive:true};return ()=>{s.host.memoryPuzzle.lockdownActive=false;}},
 s=>{s.host.r114BossFight={triggered:true,cleared:false};return ()=>{s.host.r114BossFight.cleared=true;}},
 s=>{s.host.timedRooms=[{triggered:true,cleared:true},{triggered:true,cleared:false}];return ()=>{s.host.timedRooms[1].cleared=true;}},
 s=>{s.host.arenas=[{triggered:true,cleared:true},{triggered:false,cleared:false},{triggered:true,cleared:false}];return ()=>{s.host.arenas[2].cleared=true;}}
];
for(const lock of locks)for(const roll of [.1,.3,.6,.72,.80,.88,.97,.999]){
 const s={run:{floor:12,alert:40},host:{enteredRoomIds:[0],nextEvent:10,revision:7,alertLevel:40,enemies:[{id:"e0",alive:true,aiState:"idle"}],generators:[gen("gen0",4000)],items:[]},world:{rooms:[{id:0,x:0,y:0,w:4,h:4}]},players:[{id:"P1",x:1,y:1,health:5,armor:5,torchMs:10000,inventory:[{kind:"torch",qty:2}]}]};
 const release=lock(s),messages=[],randoms=[0,roll,0];let draws=0;
 const math=Object.create(Math);math.random=()=>{draws++;return randoms.shift()??0;};
 const step=build(math,{}, {player:{torchMs:30000}}, {wearableTorchBonus:()=>0,armourCap},s,title=>messages.push(title),()=>({x:2,y:2}),()=>({x:2,y:2}),{roomAt:()=>0});
 const frozen=JSON.stringify(s);
 step(1000);step(60000);
 assert.equal(JSON.stringify(s),frozen,"sealed objective must keep every room-event state unchanged");
 assert.deepEqual(messages,[]);assert.equal(draws,0);
 release();
 step(9);assert.equal(s.host.nextEvent,1);assert.equal(draws,0);assert.deepEqual(messages,[]);
 step(1);assert.equal(s.host.nextEvent,42000);assert.equal(s.host.revision,8);
 assert.equal(messages.length,1);assert.ok(draws>=2);
}
console.log("R505 sealed room-event isolation and exact resume PASS (40 cases)");

// R505: when ember recovery has no recipient on floors 13–15, the
// same event band can offer a bounded healing current instead.
const wounded=s=>{s.run.floor=13;Object.assign(s.players[0],{health:3,maxHealth:6,torchMs:0,armor:4,gold:9,hpBarMs:4000});};
for(const floor of [13,14,15])for(const roll of [.88,.91,.95999]){
 a=scenario(roll,s=>{wounded(s);s.run.floor=floor;
   s.players.push({id:"P2",health:5,maxHealth:6,torchMs:0},{id:"P3",health:0,maxHealth:6},{id:"P4",health:6,maxHealth:6},{id:"P5",health:7,maxHealth:6},{id:"P6",health:2.5,maxHealth:6},{id:"P7",health:2,maxHealth:NaN});
 });
 assert.deepEqual(a.messages,["RESTORATIVE DRAFT"]);
 assert.deepEqual(a.players.map(p=>p.health),[4,6,0,6,7,2.5,2]);
 assert.equal(a.players[0].hpBarMs,4000);assert.equal(a.players[1].hpBarMs,3000);
 assert.equal(a.players[0].inventory[0].qty,2);assert.equal(a.players[0].armor,4);assert.equal(a.players[0].gold,9);
 assert.equal(a.players[0].torchMs,0);assert.equal(a.run.alert,40);assert.equal(a.host.revision,1);
}
for(const floor of [1,8,12]){
 a=scenario(.91,s=>{wounded(s);s.run.floor=floor;});
 assert.deepEqual(a.messages,["THE DUNGEON SHIFTS"]);assert.equal(a.players[0].health,3);
}
a=scenario(.91,s=>{wounded(s);s.players[0].torchMs=10000;});
assert.deepEqual(a.messages,["EMBER RESURGENCE"]);assert.equal(a.players[0].health,3);assert.equal(a.players[0].torchMs,16000);
a=scenario(.91,s=>{wounded(s);s.players[0].health=6;});
assert.deepEqual(a.messages,["THE DUNGEON SHIFTS"]);assert.equal(a.players[0].health,6);
a=scenario(.91,s=>{wounded(s);s.players[0].health=0;});
assert.deepEqual(a.messages,["THE DUNGEON SHIFTS"]);assert.equal(a.players[0].health,0);
a=scenario(.91,s=>{wounded(s);s.run.tutorialSandbox=true;s.world.r413Training=true;});
assert.deepEqual(a.messages,[]);assert.equal(a.players[0].health,3);
for(const lock of locks){
 a=scenario(.91,s=>{wounded(s);lock(s);});
 assert.deepEqual(a.messages,[]);assert.equal(a.players[0].health,3);assert.equal(a.host.nextEvent,1);
}
console.log("R505 late restorative draft, ember priority and protected recovery PASS");

console.log("R492 late room events PASS");

// R505: ambient patrols cannot activate authored encounter enemies.
const patrolEnemy=(id,extra={})=>({id,alive:true,aiState:"idle",...extra});
a=scenario(.3,s=>{s.host.enemies=[patrolEnemy("sigil-warden"),patrolEnemy("r492-bellkeeper-f12"),patrolEnemy("arena-wave"),patrolEnemy("f0",{follower:{}}),patrolEnemy("spawn-script",{generatorId:"warden-gen"}),patrolEnemy("e0"),patrolEnemy("e1",{alive:false}),patrolEnemy("spawn-1",{generatorId:"gen2"}),patrolEnemy("e2"),patrolEnemy("e3"),patrolEnemy("e4"),patrolEnemy("e5",{aiState:"chase"}),patrolEnemy("e6",{sigilDefender:true})]});
assert.deepEqual(a.host.enemies.filter(e=>e.aiState==="search").map(e=>e.id),["e0","spawn-1","e2","e3"]);assert.equal(a.run.alert,58);
assert.equal(a.host.enemies[11].aiState,"chase");assert.equal(a.host.enemies[12].aiState,"idle");
for(const change of [s=>s.host.enteredRoomIds=[],s=>s.world.rooms[0].sanctuary=true,s=>s.world.rooms[0].optional=true,s=>s.world.rooms[0].sigilRoom=true,s=>s.world.rooms[0].dangerous=true,s=>s.world.rooms[0].dedicatedHazard=true,s=>s.world.exitRoomId=0,s=>s.unreachable=true,s=>s.wrongRoom=true,s=>s.players[0].health=0]){
 a=scenario(.6,change);assert.deepEqual(a.messages,[]);assert.equal(a.host.items.length,0);assert.equal(a.host.nextEvent,42000);assert.equal(a.host.revision,1);
}
a=scenario(.6,s=>s.world.rooms.push({id:1,x:8,y:8,w:4,h:4}));assert.deepEqual(a.messages,["SUPPLY SIGNAL DETECTED"]);assert.equal(a.host.items.length,1);assert.equal(a.host.items[0].x,2);
console.log("R505 patrol and visited reachable supply isolation PASS");

// R507: only distant ordinary searchers can lose a trail. Preserve actual
// chase, nearby threats, scripted rosters, resource state and search ownership.
const distant=(id,extra={})=>({id,x:50,y:50,alive:true,aiState:"search",searchMs:3500,...extra});
const disperse=s=>{s.run.floor=13;s.host.sigilDefenderIds=["e9"];s.host.enemies=[
 distant("e0"),distant("spawn-1",{generatorId:"gen2"}),distant("e2"),distant("e3"),
 distant("e4",{x:3,y:3}),distant("e5",{aiState:"chase"}),distant("e6",{searchMs:200}),
 distant("e7",{r500Miniboss:true}),distant("e8",{arenaId:0}),distant("e9"),
 distant("e10",{deathStalker:true}),distant("e11",{alive:false}),distant("spawn-2",{generatorId:"warden-gen"}),
 distant("e12",{championName:"Named enemy"})];};
for(const roll of [.99,.99999,.72]){
 a=scenario(roll,s=>{disperse(s);if(roll===.72)s.run.alert=0;});
 assert.deepEqual(a.messages,["PATROLS LOSE THE TRAIL"]);
 assert.deepEqual(a.host.enemies.map(e=>e.searchMs),[500,500,500,3500,3500,3500,200,3500,3500,3500,3500,3500,3500,3500]);
 assert.ok(a.host.enemies.slice(0,3).every(e=>e.aiState==="search"));
 assert.equal(a.run.alert,roll===.72?0:40);assert.equal(a.players[0].torchMs,10000);assert.equal(a.host.revision,1);
}
for(const protect of [s=>s.run.floor=12,s=>s.players.push({id:"P2",health:4,x:49,y:49}),s=>s.players[0].health=0,s=>s.players[0].x=NaN,s=>s.run.tutorialSandbox=true,s=>s.host.trainingFixture={}]) {
 a=scenario(.99,s=>{disperse(s);protect(s);});
 assert.ok(!a.messages.includes("PATROLS LOSE THE TRAIL"));assert.equal(a.host.enemies[0].searchMs,3500);
}
for(const lock of locks){a=scenario(.99,s=>{disperse(s);lock(s);});assert.deepEqual(a.messages,[]);assert.equal(a.host.enemies[0].searchMs,3500);assert.equal(a.host.nextEvent,1);}
a=scenario(.72,s=>disperse(s));assert.deepEqual(a.messages,["PATROL LULL"]);assert.equal(a.host.enemies[0].searchMs,3500);
console.log("R507 bounded distant patrol dispersal PASS");

 // R507: both directions of ambient patrol changes share the protected roster.
 a=scenario(.30,s=>{s.host.sigilDefenderIds=["e6"];s.host.enemies=[
 patrolEnemy("e0",{arenaId:0}),patrolEnemy("e1",{championName:"Champion"}),
 patrolEnemy("e2",{deathStalker:true}),patrolEnemy("e3",{passiveNpc:true}),
 patrolEnemy("e4",{puzzleSpawn:true}),patrolEnemy("e5",{r500Miniboss:true}),
 patrolEnemy("e6"),patrolEnemy("e7"),patrolEnemy("spawn-8",{generatorId:"gen4"}),
 patrolEnemy("e9"),patrolEnemy("e10"),patrolEnemy("e11")];});
 assert.deepEqual(a.host.enemies.filter(e=>e.aiState==="search").map(e=>e.id),["e7","spawn-8","e9","e10"]);
 assert.equal(a.host.enemies[0].aiState,"idle");assert.equal(a.host.enemies[6].aiState,"idle");
 assert.equal(a.host.enemies[11].aiState,"idle");assert.equal(a.run.alert,58);
 console.log("R507 shared protected patrol roster PASS");

// R507: a partially restored tutorial must not run any campaign event band.
// Every training ownership marker freezes the event clock and all resources.
for(const mark of [s=>s.run.tutorialSandbox=true,s=>s.world.r413Training=true,s=>s.host.trainingFixture={id:"combat-basics"},s=>{s.run.tutorialSandbox=true;s.world.r413Training=true;s.host.trainingFixture={id:"count-loadula"};}]){
 for(const roll of [.1,.3,.6,.72,.80,.88,.97,.999]){
  a=scenario(roll,s=>{s.run.floor=15;s.host.generators=[gen("gen0",4000)];s.host.enemies=[patrolEnemy("e0")];s.players[0].armor=5;mark(s);},60000);
  assert.deepEqual(a.messages,[]);assert.equal(a.host.nextEvent,1);assert.equal(a.host.revision,0);
  assert.equal(a.run.alert,40);assert.equal(a.host.generators[0].spawnCooldown,4000);
  assert.equal(a.host.enemies[0].aiState,"idle");assert.equal(a.host.items.length,0);
  assert.equal(a.players[0].torchMs,10000);assert.equal(a.players[0].armor,5);assert.equal(a.players[0].health,5);
 }
}
console.log("R507 independent training ownership freezes all eight campaign event bands PASS");

 // R507: new recovery event uses real pickup ownership and an eligible
 // survivor's reachable route, never a direct heal or inventory grant.
 const needy=s=>{s.run.floor=13;Object.assign(s.players[0],{health:3,maxHealth:6,armor:4,gold:9,torchMs:10000,inventory:[{kind:"torch",qty:2}]});};
 for(const floor of [13,14,15])for(const roll of [.80,.97,.99,.99999]){
  a=scenario(roll,s=>{needy(s);s.run.floor=floor;if(roll===.97)s.players[0].armor=12;});
  assert.deepEqual(a.messages,["LOST APOTHECARY'S CACHE"]);
  assert.deepEqual(a.host.items,[{id:"r507-restoration-cache-"+floor,x:2,y:2,kind:"potion",active:true,title:"Lost Apothecary's Potion"}]);
  assert.equal(a.host.r507RestorationCacheIssued,true);
  assert.equal(a.players[0].health,3);assert.equal(a.players[0].gold,9);assert.equal(a.players[0].armor,roll===.97?12:4);
  assert.equal(a.players[0].torchMs,10000);assert.deepEqual(a.players[0].inventory,[{kind:"torch",qty:2}]);
  assert.equal(a.host.revision,1);assert.equal(a.run.alert,40);
 }
 for(const reject of [
  s=>s.run.floor=12,s=>s.run.floor=16,s=>s.players[0].health=4,s=>s.players[0].health=0,
  s=>s.players[0].maxHealth=NaN,s=>s.players[0].inventory.push({kind:"potion",qty:1}),
  s=>delete s.players[0].inventory,s=>s.players[0].x=NaN,s=>s.host.r507RestorationCacheIssued=true,
  s=>s.host.items.push({id:"r507-restoration-cache-13",active:false}),s=>s.host.enteredRoomIds=[],
  s=>s.world.rooms[0].optional=true,s=>s.world.rooms[0].sanctuary=true,s=>s.world.rooms[0].sigilRoom=true,
  s=>s.world.rooms[0].dangerous=true,s=>s.world.rooms[0].dedicatedHazard=true,s=>s.world.exitRoomId=0,
  s=>s.unreachable=true,s=>s.wrongRoom=true
 ]){
  a=scenario(.99,s=>{needy(s);reject(s);});
  assert.ok(!a.messages.includes("LOST APOTHECARY'S CACHE"));
  assert.ok(!a.host.items.some(i=>i.kind==="potion"&&i.active));
 }
 for(const protect of [...locks,s=>s.run.tutorialSandbox=true,s=>s.host.trainingFixture={},s=>s.world.r413Training=true]){
  a=scenario(.99,s=>{needy(s);protect(s);});
  assert.deepEqual(a.messages,[]);assert.equal(a.host.items.length,0);assert.equal(a.host.nextEvent,1);
 }
 a=scenario(.99,s=>{needy(s);s.host.enemies=[distant("e0")];});
 assert.deepEqual(a.messages,["PATROLS LOSE THE TRAIL"]);assert.equal(a.host.items.length,0);
 a=scenario(.72,s=>needy(s));assert.deepEqual(a.messages,["PATROL LULL"]);assert.equal(a.host.items.length,0);
 a=scenario(.80,s=>{needy(s);s.host.generators=[gen("gen0",4000)];});assert.deepEqual(a.messages,["NEST DORMANCY"]);assert.equal(a.host.items.length,0);
 a=scenario(.88,s=>needy(s));assert.deepEqual(a.messages,["EMBER RESURGENCE"]);assert.equal(a.host.items.length,0);
 a=scenario(.97,s=>needy(s));assert.deepEqual(a.messages,["ARMOURER'S ECHO"]);assert.equal(a.host.items.length,0);
 a=scenario(.99,s=>{needy(s);s.players[0].health=6;s.players.push({id:"P2",x:1,y:1,health:2,maxHealth:6,inventory:[]});});
 assert.deepEqual(a.messages,["LOST APOTHECARY'S CACHE"]);assert.equal(a.players[1].health,2);
 a=scenario(.99,s=>{needy(s);s.players[0].inventory.push({kind:"potion",qty:1});s.players.push({id:"P2",x:1,y:1,health:2,maxHealth:6,inventory:[]});});
 assert.deepEqual(a.messages,["LOST APOTHECARY'S CACHE"]);assert.equal(a.host.items.length,1);
 console.log("R507 lost apothecary reachable recovery cache PASS");
