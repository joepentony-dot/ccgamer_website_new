// Force only the event roll. Use the game's real room lookup, obstacles,
// hazard footprint and reachable-loot search, including multiplayer fallback.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=name=>readFileSync(new URL("../js/"+name+".js", import.meta.url),"utf8");
const window={};
for(const name of ["config","world","progression","systems"])new Function("window",source(name))(window);
const {CCGWorld:W,CCGSystems:SYS}=window;
const play=source("game-play");
function section(start,end){
  const a=play.indexOf("function "+start+"("), b=play.indexOf("function "+end+"(",a);
  assert.ok(a>=0&&b>a,start);
  return play.slice(a,b);
}
const step=new Function("Math","W","SYS","world","host","localPlayers","showToast",
  "const run={floor:12,alert:40};"+
  section("r417NpcAt","r417BumpNpc")+
  section("r422ForbiddenLootCell","r440PublishReward")+
  section("r492LateRoomEvent","processAchievements")+
  "updateRoomEvents(1);");
function check(label,configure,expected,choice=0){
  const map=Array.from({length:7},()=>Array(12).fill(1));
  map[3].fill(0,1,11);
  const world={map,rooms:[{id:0,x:1,y:2,w:2,h:2},{id:1,x:7,y:2,w:2,h:2}],exitRoomId:2};
  const host={doors:[{x:5,y:3,open:true,locked:false}],enteredRoomIds:[1],nextEvent:1,revision:0,items:[]};
  const players=[{x:1,y:3,health:4}],messages=[],draws=[0,.6,choice];
  configure(host,players);
  step(Object.assign(Object.create(Math),{random:()=>draws.shift()}),W,SYS,world,host,()=>players,t=>messages.push(t));
  assert.deepEqual(host.items.filter(q=>q.kind==="ammo").map(q=>[q.x,q.y]),expected,label);
  assert.deepEqual(messages,expected.length?["SUPPLY SIGNAL DETECTED"]:[],label);
}
check("open doorway",()=>{},[[8,3]]);
check("closed doorway",h=>h.doors[0].open=false,[]);
check("locked doorway",h=>h.doors[0].locked=true,[]);
check("hazard corridor",h=>h.hazardRooms=[{cells:[{x:6,y:3}]}],[]);
check("merchant",h=>h.shops=[{active:true,x:6,y:3}],[]);
check("occupied centre",h=>h.items.push({x:8,y:3,active:true}),[[7,3]]);
check("survivor beyond door",(h,p)=>{h.doors[0].locked=true;p.push({x:9,y:3,health:1})},[[8,3]]);
check("fallen player beyond door",(h,p)=>{h.doors[0].locked=true;p.push({x:9,y:3,health:0})},[]);
console.log("R505 supply paths passed 8 scenarios");

check("blocked first choice, reachable second room",h=>{h.doors[0].locked=true;h.enteredRoomIds=[0,1];},[[2,3]],.99);
check("blocked first choice, unvisited room must not be used",h=>{h.doors[0].locked=true;},[],.99);
console.log("R507 visited supply fallback PASS");
