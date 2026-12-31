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

// Wayfarer's Cache: ordinary auto-lighting torch, without direct resource
// grants, once per active floor and behind all existing ambient events.
const dark=s=>{s.run.floor=13;Object.assign(s.players[0],{health:6,maxHealth:6,torchMs:0,inventory:[],armor:12,gold:9});};
for(const floor of [13,14,15])for(const roll of [.80,.88,.97,.99,.99999]){
 a=scenario(roll,s=>{dark(s);s.run.floor=floor;});
 assert.deepEqual(a.messages,["WAYFARER'S CACHE"]);
 assert.deepEqual(a.host.items,[{id:"r514-wayfarer-cache-"+floor,x:2,y:2,kind:"torch",active:true,title:"Wayfarer's Torch"}]);
 assert.equal(a.host.r514WayfarerCacheIssued,true);
 assert.equal(a.players[0].torchMs,0);assert.deepEqual(a.players[0].inventory,[]);
 assert.equal(a.players[0].health,6);assert.equal(a.players[0].armor,12);
 assert.equal(a.players[0].gold,9);assert.equal(a.run.alert,40);assert.equal(a.host.revision,1);
}
for(const reject of [
 s=>s.run.daily=true,s=>s.run.floor=12,s=>s.run.floor=16,s=>s.players[0].health=0,
 s=>s.players[0].torchMs=1,s=>s.players[0].torchMs=NaN,
 s=>s.players[0].inventory.push({kind:"torch",qty:1}),s=>delete s.players[0].inventory,
 s=>s.players[0].x=NaN,s=>s.host.r514WayfarerCacheIssued=true,
 s=>s.host.items.push({id:"r514-wayfarer-cache-13",active:false}),
 s=>s.host.enteredRoomIds=[],s=>s.world.rooms[0].optional=true,
 s=>s.world.rooms[0].sanctuary=true,s=>s.world.rooms[0].sigilRoom=true,
 s=>s.world.rooms[0].dangerous=true,s=>s.world.rooms[0].dedicatedHazard=true,
 s=>s.world.exitRoomId=0,s=>s.unreachable=true,s=>s.wrongRoom=true
]){
 a=scenario(.99,s=>{dark(s);reject(s);});
 assert.ok(!a.messages.includes("WAYFARER'S CACHE"));
 assert.ok(!a.host.items.some(i=>i.kind==="torch"&&i.active));
}
for(const protect of [...locks,s=>s.run.tutorialSandbox=true,s=>s.host.trainingFixture={},s=>s.world.r413Training=true]){
 a=scenario(.99,s=>{dark(s);protect(s);});
 assert.deepEqual(a.messages,[]);assert.equal(a.host.items.length,0);assert.equal(a.host.nextEvent,1);
}
a=scenario(.99,s=>{dark(s);s.players[0].health=3;});
assert.deepEqual(a.messages,["LOST APOTHECARY'S CACHE"]);assert.equal(a.host.items[0].kind,"potion");
a=scenario(.72,dark);assert.deepEqual(a.messages,["PATROL LULL"]);assert.equal(a.host.items.length,0);
a=scenario(.80,s=>{dark(s);s.host.generators=[gen("gen0",4000)];});assert.deepEqual(a.messages,["NEST DORMANCY"]);assert.equal(a.host.items.length,0);
a=scenario(.88,s=>{dark(s);s.players.push({id:"P2",health:6,torchMs:10000});});assert.deepEqual(a.messages,["EMBER RESURGENCE"]);assert.equal(a.host.items.length,0);
a=scenario(.97,s=>{dark(s);s.players[0].armor=5;});assert.deepEqual(a.messages,["ARMOURER'S ECHO"]);assert.equal(a.host.items.length,0);
a=scenario(.99,s=>{dark(s);s.host.enemies=[distant("e0")];});assert.deepEqual(a.messages,["PATROLS LOSE THE TRAIL"]);assert.equal(a.host.items.length,0);
a=scenario(.99,s=>{dark(s);s.players[0].inventory=[{kind:"torch",qty:1}];s.players.push({id:"P2",x:1,y:1,health:6,torchMs:0,inventory:[]});});
assert.deepEqual(a.messages,["WAYFARER'S CACHE"]);assert.equal(a.host.items.length,1);assert.equal(a.players[1].torchMs,0);
const pickupSource=readFileSync(new URL("../js/game-local-runtime.js",import.meta.url),"utf8");
const pickupStart=pickupSource.indexOf("function r297AutoTorchPickup("),pickupEnd=pickupSource.indexOf("function r297IgniteCollectedTorch(",pickupStart);
assert.ok(pickupStart>=0&&pickupEnd>pickupStart);
const autoTorch=new Function(pickupSource.slice(pickupStart,pickupEnd)+";return r297AutoTorchPickup;")();
assert.equal(autoTorch(a.host.items[0]),true);
assert.equal(autoTorch({...a.host.items[0],carriedItem:{kind:"torch"}}),false);
assert.equal(autoTorch({...a.host.items[0],r115TrialSupply:true}),false);
console.log("Wayfarer's Cache: reachable torch, protected modes, event priority, one issuance and pickup classification PASS");

// Ambient supplies must search *within* the selected visited room, not
// discard a valid tile because an adjacent corridor is closer to its centre.
function verifyAmbientRoomPlacement(src,assert){
 const chunk=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
 const factory=new Function("world","host","W","SYS","r417PlayerWalkable","Math",chunk("function r422ForbiddenLootCell","function r423LocalLootCell")+chunk("function r433ReachableLootCell","// R434:")+chunk("function r507SupplySpot","// Late-floor patrols")+ ";return {r507SupplySpot,r433ReachableLootCell};");
 const room={id:0,x:2,y:2,w:4,h:4},world={rooms:[room],map:Array.from({length:9},()=>Array(9).fill(0))};
 const roomAt=(_w,x,y)=>x>=3&&x<=5&&y>=3&&y<=5?0:99;
 const p={x:4,y:1,health:5},spot={x:5,y:5};
 const items=[];for(let y=3;y<=5;y++)for(let x=3;x<=5;x++)if(x!==5||y!==5)items.push({x,y,active:true});
 const host={enteredRoomIds:[0],items};
 const forbidden=new Set(),blocked=new Set();
 const math=Object.create(Math);math.random=()=>0;
 const api=factory(world,host,{roomAt},{lootForbiddenCells:()=>forbidden},(_m,x,y)=>!blocked.has(x+","+y),math);
 const origin={x:4,y:4};
 assert.deepEqual(api.r507SupplySpot([p]),spot,"valid visited-room supply must survive closer corridor candidates");
 const legacy=api.r433ReachableLootCell(origin,p);
 assert.equal(roomAt(world,legacy.x,legacy.y),99,"unconstrained reward placement retains existing behavior");
 assert.deepEqual(api.r433ReachableLootCell(origin,p,0),spot,"room ID zero remains valid");
 forbidden.add("5,5");assert.equal(api.r507SupplySpot([p]),null,"forbidden tile must remain excluded");forbidden.clear();
 blocked.add("5,5");assert.equal(api.r507SupplySpot([p]),null,"blocked tile must remain excluded");blocked.clear();
 host.items.push({...spot,active:true});assert.equal(api.r507SupplySpot([p]),null,"no stacking on live loot");host.items.pop();
 host.enteredRoomIds=[];assert.equal(api.r507SupplySpot([p]),null,"unvisited room excluded");host.enteredRoomIds=[0];
 room.dangerous=true;assert.equal(api.r507SupplySpot([p]),null,"dangerous room excluded");room.dangerous=false;
 for(let x=0;x<9;x++)world.map[2][x]=1;
 assert.equal(api.r507SupplySpot([p]),null,"unreachable room excluded");
}
verifyAmbientRoomPlacement(source,assert);
console.log("Ambient supply room-constrained search and legacy reward isolation PASS");

 // The first reachable player owns the search. Do not traverse the whole
 // dungeon for another player if the first has already found a safe tile.
function verifySupplySearchShortCircuit(src,assert){
 const start=src.indexOf("function r507SupplySpot("),end=src.indexOf("// Late-floor patrols",start);
 const room={id:0,x:2,y:2,w:4,h:4},world={rooms:[room]},host={enteredRoomIds:[0]};
 const players=[{id:"P1"},{id:"P2"},{id:"P3"}],spot={x:4,y:4},calls=[];
 let answer=p=>p.id==="P1"?spot:null;
 const math=Object.create(Math);math.random=()=>0;
 const build=new Function("world","host","W","Math","r433ReachableLootCell",src.slice(start,end)+";return r507SupplySpot;");
 const choose=build(world,host,{roomAt:(_w,x,y)=>x===4&&y===4?0:99},math,(_origin,p,id)=>{calls.push([p.id,id]);return answer(p);});
 assert.deepEqual(choose(players),spot);assert.deepEqual(calls,[["P1",0]]);
 calls.length=0;answer=p=>p.id==="P2"?spot:null;
 assert.deepEqual(choose(players),spot);assert.deepEqual(calls,[["P1",0],["P2",0]]);
 calls.length=0;answer=p=>p.id==="P1"?{x:9,y:9}:p.id==="P2"?spot:null;
 assert.deepEqual(choose(players),spot);assert.deepEqual(calls,[["P1",0],["P2",0]]);
 calls.length=0;answer=()=>null;
 assert.equal(choose(players),null);assert.deepEqual(calls,[["P1",0],["P2",0],["P3",0]]);
}
verifySupplySearchShortCircuit(source,assert);
console.log("Ambient supply search stops after first valid player PASS");

// Quartermaster's Reserve: an exhausted late-floor firearm user may find
// one physical emergency pack, only after all previous event choices fail.
function verifyQuartermasterReserve(src,pickupSrc,assert){
 const from=src.indexOf("function r492LateRoomEvent("),end=src.indexOf("function processAchievements()",from);
 const build=new Function("Math","window","C","PGR","state","showToast","r433ReachableLootCell","W",src.slice(from,end)+`
 const {run,host,world,players}=state;
 const localPlayers=()=>players;
 return updateRoomEvents;
 `);
 const fixture=(floor=13,change=()=>{},roll=.999)=>{
  const state={run:{floor,alert:40},host:{nextEvent:1,revision:0,enteredRoomIds:[0],items:[],enemies:[],generators:[]},world:{rooms:[{id:0,x:0,y:0,w:4,h:4}]},players:[{id:"P1",x:1,y:1,health:6,maxHealth:6,armor:12,mana:0,maxMana:100,torchMs:10000,inventory:[]}]};
  change(state);
  const messages=[],calls=[];let draw=0;
  const math=Object.create(Math);math.random=()=>draw++%3===1?roll:0;
  const step=build(math,{}, {player:{torchMs:30000}}, {wearableTorchBonus:()=>0,armourCap:()=>12},state,title=>messages.push(title),(_o,p)=>{calls.push(p.id);return state.unreachable?null:{x:2,y:2};},{roomAt:()=>0});
  const tick=()=>{state.host.nextEvent=1;draw=0;step(1);};
  tick();return {...state,messages,calls,tick};
 };
 for(const floor of [13,14,15]){
  const s=fixture(floor);
  assert.deepEqual(s.messages,["QUARTERMASTER'S RESERVE"]);
  assert.deepEqual(s.host.items,[{id:"r515-quartermaster-reserve-"+floor,x:2,y:2,kind:"ammo",active:true,title:"Quartermaster's Reserve"}]);
  assert.equal(s.players[0].mana,0);assert.equal(s.players[0].health,6);assert.equal(s.run.alert,40);
  assert.equal(s.host.r515QuartermasterReserveIssued,true);assert.equal(s.host.revision,1);
  s.host.items[0].active=false;s.tick();assert.equal(s.host.items.length,1);
  assert.equal(s.messages.filter(m=>m==="QUARTERMASTER'S RESERVE").length,1);
 }
 for(const change of [
  s=>s.run.daily=true,s=>s.run.floor=12,s=>s.run.floor=16,
  s=>s.players[0].mana=1,s=>s.players[0].mana=NaN,s=>delete s.players[0].mana,
  s=>s.players[0].maxMana=0,s=>s.players[0].maxMana=NaN,s=>s.players[0].health=0,
  s=>s.players[0].x=NaN,s=>s.host.r515QuartermasterReserveIssued=true,
  s=>s.host.items.push({id:"r515-quartermaster-reserve-13",kind:"ammo",active:false}),
  s=>s.host.items.push({id:"supply-123",kind:"ammo",active:true}),
  s=>s.host.enteredRoomIds=[],s=>s.world.rooms[0].optional=true,s=>s.world.rooms[0].dangerous=true,
  s=>s.world.rooms[0].dedicatedHazard=true,s=>s.world.exitRoomId=0,s=>s.unreachable=true
 ]){
  const s=fixture(13,change);
  assert.ok(!s.messages.includes("QUARTERMASTER'S RESERVE"));
  assert.ok(!s.host.items.some(i=>i.id==="r515-quartermaster-reserve-13"&&i.active));
 }
 for(const protect of [
  s=>s.run.tutorialSandbox=true,s=>s.world.r413Training=true,s=>s.host.trainingFixture={},
  s=>s.host.sigilLockdown=true,s=>s.host.memoryPuzzle={lockdownActive:true},
  s=>s.host.r114BossFight={triggered:true,cleared:false},
  s=>s.host.timedRooms=[{triggered:true,cleared:false}],
  s=>s.host.arenas=[{triggered:true,cleared:false}]
 ]){
  const s=fixture(13,protect);assert.deepEqual(s.messages,[]);assert.equal(s.host.items.length,0);assert.equal(s.host.nextEvent,1);
 }
 let s=fixture(13,s=>{s.players[0].mana=10;s.players.push({...s.players[0],id:"P2",mana:0});});
 assert.deepEqual(s.calls,["P2"]);assert.equal(s.host.items.length,1);assert.equal(s.players[1].mana,0);
 s=fixture(13,s=>s.host.items.push({id:"supply-123",kind:"ammo",active:false}));
 assert.equal(s.host.items.length,2);assert.equal(s.messages[0],"QUARTERMASTER'S RESERVE");
 s=fixture(13,s=>s.players[0].torchMs=0);assert.deepEqual(s.messages,["WAYFARER'S CACHE"]);
 s=fixture(13,s=>s.players[0].health=3);assert.deepEqual(s.messages,["LOST APOTHECARY'S CACHE"]);
 s=fixture(13,()=>{},.72);assert.deepEqual(s.messages,["PATROL LULL"]);
 s=fixture(13,()=>{},.88);assert.deepEqual(s.messages,["EMBER RESURGENCE"]);
 s=fixture(13,s=>s.players[0].armor=8,.97);assert.deepEqual(s.messages,["ARMOURER'S ECHO"]);
 s=fixture(13,()=>{},.6);assert.deepEqual(s.messages,["SUPPLY SIGNAL DETECTED"]);
 const pickStart=pickupSrc.indexOf("function resourcePickupBlock("),pickEnd=pickupSrc.indexOf("\nfunction reserveAmmoCollection(",pickStart);
 assert.ok(pickStart>=0&&pickEnd>pickStart);
 const pickupBlock=new Function("C","host",pickupSrc.slice(pickStart,pickEnd)+";return resourcePickupBlock;")({player:{maxMana:100}},{});
 s=fixture();
 assert.equal(pickupBlock(s.host.items[0],s.players[0]),null);
 assert.equal(pickupBlock(s.host.items[0],{mana:100,maxMana:100}).title,"AMMO FULL");
 const reserve={kind:"ammo",v130ReserveAmmo:true,ammoRounds:481};
 assert.equal(pickupBlock(reserve,{mana:91,maxMana:120}).title,"SAVE THE AMMO");
 assert.equal(pickupBlock(reserve,{mana:90,maxMana:120}),null);
}
verifyQuartermasterReserve(source,pickupSource,assert);
console.log("Quartermaster's Reserve: late-floor ammo fallback, one issuance, existing event priority and pickup eligibility PASS");
