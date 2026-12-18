import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const read=name=>fs.readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
const sys=read("systems.js");
const i=sys.indexOf("  function r298ArrowCellState("),j=sys.indexOf("  function hazardCellState(",i);
assert.ok(i>=0&&j>i);
const api=new Function(sys.slice(i,j)+"return {r298ArrowCellState,r298ArrowCells}")();
let checks=0;
for(let w=5;w<22;w++)for(let h=5;h<19;h++){
 const room={x:0,y:0,w,h},map=Array.from({length:h+1},()=>Array(w+1).fill(0)),cells=api.r298ArrowCells(room,map);
 assert.ok(cells.length>0&&cells.length<(w-1)*(h-1));
 for(const cell of cells){
  const cycle=[0,2,1,3].indexOf(cell.group)*2050,offset=cell.direction>0?cell.x-cell.laneStart:cell.laneEnd-cell.x,t=cycle+780+560*(offset+.5)/(cell.laneEnd-cell.laneStart+1),hazard={period:2050,warningMs:780,activeMs:560,phase:0};
  assert.ok(api.r298ArrowCellState(hazard,cell,t).active);
  assert.ok(api.r298ArrowCellState(hazard,cell,cycle+400).warning);
  assert.ok(!api.r298ArrowCellState(hazard,cell,cycle+1500).active);
  checks++;
 }
}
// Swept collision regression: the bolt traverses a stationary tile between samples.
const play=read("game-play.js"),si=play.indexOf("function r298SweptArrowCycle("),sj=play.indexOf("function updateDedicatedHazards(",si);
assert.ok(si>=0&&sj>si);
const sweep=new Function(play.slice(si,sj)+"return r298SweptArrowCycle")();
let sweepChecks=0;
for(let length=3;length<=30;length++)for(let group=0;group<4;group++)for(const dir of [-1,1])for(let x=0;x<length;x++){
 const cell={x,y:2,group,direction:dir,laneStart:0,laneEnd:length-1},hazard={type:"arrows",r298ArrowMechanism:true,cells:[cell],period:2050,warningMs:780,activeMs:560,phase:0};
 const cycle=[0,2,1,3].indexOf(group),offset=dir>0?x:length-1-x,begin=cycle*2050+780+560*offset/length,end=begin+560/length;
 assert.equal(sweep(hazard,x,2,begin-1,end+1),cycle);
 assert.equal(sweep(hazard,x,2,begin-10,begin-1),null);
 assert.equal(sweep(hazard,x,3,begin-1,end+1),null);
 assert.equal(sweep(hazard,x,2,begin-300,end+1),null);
 assert.equal(sweep(hazard,x,2,end+1,begin-1),null);
 assert.equal(sweep({...hazard,r298ArrowMechanism:false},x,2,begin-1,end+1),null);
 sweepChecks+=6;
}
assert.ok(play.includes("prior?.host===host&&prior.x===p.x&&prior.y===p.y"),"sweep only when floor and tile match");
console.log("R298 swept arrow contact PASS",sweepChecks);
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","v10-42-r115-floor-trials.js"])vm.runInContext(read(n),box,{filename:n});
const {CCGWorld:W,CCGSystems:SYS,CCGProgression:PGR}=box.window;
for(const floor of [4,6,9,12,14])for(let i=0;i<20;i++){
 const run=PGR.makeRun({seed:"r298-boulder-"+i});run.floor=floor;
 const world=W.generate(PGR.floorSeed(run));world.floor=floor;const host=W.createHostState(world);SYS.decorate(world,host,run);
 const b=host.boulderTrap;assert.ok(b,"boulder seed "+i+" floor "+floor);
 if(floor!==4){assert.ok(!host.hazardRooms.some(h=>h.roomId===b.roomId));assert.ok(!host.floorTrial?.nodes?.some(n=>n.roomId===b.roomId))}
 if([6,9,14].includes(floor))assert.ok(host.floorTrial);
}
console.log("R298 spaced crossbow lanes / boulder distribution PASS",checks,100);
