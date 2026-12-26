import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const source=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const systems=fs.readFileSync(new URL("../js/systems.js",import.meta.url),"utf8");
const extract=(s,start,end)=>s.slice(s.indexOf(start),s.indexOf(end,s.indexOf(start)));
const art=extract(source,"function r325CrossbowPose","function r298DrawMechanicalArrowCrossing");
const placement=extract(systems,"function installBoulderTrap","function torchSequenceFor");
let calls=0,depth=0;
const ctx=new Proxy({save(){depth++},restore(){depth--},fillRect(...args){assert(args.every(Number.isFinite));calls++}}, {get(t,k){return k in t?t[k]:()=>{}},set(t,k,v){t[k]=v;return true}});
const box={C:{tile:32,dungeon:{boulderFloor:4}},ctx,W:{roomAt:()=>null}};
vm.createContext(box);vm.runInContext('const cell=(x,y)=>`${x},${y}`;'+art+"\n"+extract(systems,"function lootForbiddenCells","function uniquePush")+"\n"+placement,box);
for(const dir of [-1,1])for(const still of [false,true])for(const progress of [-1,-.01,0,.05,.5,.99,1,NaN]){
  const state={progress,warning:progress<0,firing:progress>=0&&progress<1};
  const pose=box.r325CrossbowPose(state,still);assert.equal(pose.loaded,state.warning);
  assert.equal(pose.flash,state.firing&&progress<.1);assert(pose.recoil>=0&&pose.recoil<=1);
  if(still)assert.equal(pose.recoil,0);
  box.r325DrawCrossbowLauncher({x:0,y:0},dir,state,still);assert.equal(depth,0);
}
assert(calls>0);
const early=box.r325CrossbowPose({warning:true,progress:-1.39});
const late=box.r325CrossbowPose({warning:true,progress:-.01});
assert(early.draw<late.draw);
assert.equal(box.r325CrossbowPose({warning:true,progress:-1.39},true).draw,1);
assert.equal(box.r325CrossbowPose({firing:true,progress:0}).draw,0);
for(let floor=1;floor<=15;floor++){
  const room={id:2,x:2,y:2,w:12,h:9,optional:true};
  const world={rooms:[room],startRoomId:0,exitRoomId:1,map:Array.from({length:20},()=>Array(20).fill(0))};
  const host={};const trap=box.installBoulderTrap(world,host,{floor});
  assert.equal(Boolean(trap),[4,6,8,9,11,12,13,14,15].includes(floor));
  if(trap){assert.equal(trap.roomId,2);assert.equal(trap.active,false)}
}
for(const flag of ["sanctuary","sigilRoom","dedicatedHazard","spiderNest","voidRoom","dedicatedHazardReserved","dangerous"]){
  const world={rooms:[{id:2,x:2,y:2,w:12,h:9,[flag]:true}],startRoomId:0,exitRoomId:1,map:Array.from({length:20},()=>Array(20).fill(0))};
  assert.equal(box.installBoulderTrap(world,{}, {floor:8}),null);
}
console.log("R325 physical crossbow pose and extra boulder eligibility passed");
