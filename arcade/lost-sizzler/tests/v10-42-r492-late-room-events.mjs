import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source=readFileSync(new URL("../js/game-play.js",import.meta.url),"utf8");

const start=source.indexOf("function r492LateRoomEvent(");
const from=start<0?source.indexOf("function updateRoomEvents(dt)"):start;
const end=source.indexOf("function processAchievements()",from);
assert.ok(from>=0&&end>from);
const build=new Function("Math","window","C","PGR","state","showToast","r423LocalLootCell",source.slice(from,end)+`
 const {run,host,world,players}=state;
 const localPlayers=()=>players;
 return updateRoomEvents;
`);
function scenario(roll,change=()=>{},dt=1){
 const state={run:{floor:12,alert:40},host:{nextEvent:1,revision:0,alertLevel:40,enemies:[],generators:[],items:[]},world:{rooms:[{x:0,y:0,w:4,h:4}]},players:[{id:"P1",health:5,torchMs:10000,inventory:[{kind:"torch",qty:2}]}]};
 change(state);
 const messages=[],randoms=[0,roll,0];
 const math=Object.create(Math);math.random=()=>randoms.shift()??0;
 const step=build(math,{}, {player:{torchMs:30000}}, {wearableTorchBonus:p=>p.gearTorchBonus||0},state,(title)=>messages.push(title),()=>({x:2,y:2}));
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
 s=>s.run.floor=7,s=>s.run.tutorialSandbox=true,s=>s.host.trainingFixture={},
 s=>s.host.sigilLockdown=true,s=>s.host.memoryPuzzle={lockdownActive:true},
 s=>s.host.r114BossFight={triggered:true,cleared:false},
 s=>s.host.timedRooms=[{triggered:true,cleared:false}],s=>s.players[0].health=0]){
 a=scenario(roll,s=>{s.host.generators=[gen("gen0",2000)];protect(s)});
 assert.deepEqual(a.messages,["THE DUNGEON SHIFTS"]);assert.equal(a.host.generators[0].spawnCooldown,2000);assert.equal(a.players[0].torchMs,10000);
}
a=scenario(.88,s=>{s.run.tutorialSandbox=true;s.world.r413Training=true});assert.deepEqual(a.messages,[]);assert.equal(a.host.nextEvent,1);assert.equal(a.host.revision,0);
a=scenario(.88,s=>s.host.nextEvent=100,1);assert.deepEqual(a.messages,[]);assert.equal(a.host.nextEvent,99);
a=scenario(.96);assert.deepEqual(a.messages,["THE DUNGEON SHIFTS"]);assert.equal(a.run.alert,48);
a=scenario(.1,s=>s.host.generators=[gen("gen0",4000)]);assert.deepEqual(a.messages,["MONSTER NEST AWAKENS"]);assert.equal(a.host.generators[0].spawnCooldown,0);
a=scenario(.3,s=>s.host.enemies=[{alive:true,aiState:"idle"}]);assert.deepEqual(a.messages,["PATROL SHIFT"]);assert.equal(a.run.alert,58);assert.equal(a.host.enemies[0].aiState,"search");
a=scenario(.6);assert.deepEqual(a.messages,["SUPPLY SIGNAL DETECTED"]);assert.equal(a.host.items[0].kind,"ammo");

console.log("R492 late room events PASS");
