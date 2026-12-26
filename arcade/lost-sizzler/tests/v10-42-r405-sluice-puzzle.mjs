import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","v10-42-r115-floor-trials.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGSystems:S,CCGProgression:P,CCGLostSizzlerV142R115FloorTrials:T}=box.window;
function solve(start){
 const queue=[{levels:[...start],moves:[]}],seen=new Set([start.join()]);
 for(const q of queue){
  if(q.levels.every(n=>n===2))return q.moves;
  for(let i=0;i<3;i++)if(q.levels[i]){
   const next=[...q.levels];next[i]--;next[(i+1)%3]++;
   if(!seen.has(next.join())){seen.add(next.join());queue.push({levels:next,moves:[...q.moves,i]})}
  }
 }
 return null;
}
let installed=0;const distribution={};
for(let seed=0;seed<12;seed++){
 const run=P.makeRun({seed:"r405-sluice-"+seed});let count=0;
 for(const floor of [8,10,11,12,14,15]){
  run.floor=floor;const w=W.generate(P.floorSeed(run));w.floor=floor;const h=W.createHostState(w);S.decorate(w,h,run);
  if(!h.r405Sluice)continue;count++;installed++;distribution[floor]=(distribution[floor]||0)+1;
  const v=h.r405Sluice,rows=[0,1,2,3].map(i=>h.switches.find(q=>q.r405Sluice===i));
  assert.ok(rows.every(Boolean));assert.equal(new Set(rows.map(q=>q.x+","+q.y)).size,4);
  assert.ok(rows.every(q=>q.roomId===v.roomId&&W.playerWalkable(w.map,q.x,q.y,h)));
  assert.ok(rows.every(q=>!(h.hazardRooms||[]).some(hz=>(hz.cells||[]).some(c=>c.x===q.x&&c.y===q.y))));
  assert.ok(!h.r403Salvage||h.r403Salvage.roomId!==v.roomId);
  const saved=JSON.parse(JSON.stringify(run)),w2=W.generate(P.floorSeed(saved));w2.floor=floor;const h2=W.createHostState(w2);S.decorate(w2,h2,saved);assert.equal(JSON.stringify(h2.r405Sluice),JSON.stringify(v));
  const obj=JSON.stringify(h.objective),gold=run.gold,score=run.score,p={health:5,inventorySlots:5,inventoryCapacityVersion:2,inventory:[]};
  const use=(i,shot=false)=>{p.x=rows[i].x;p.y=rows[i].y;return T.useSluice(h,p,rows[i],shot)};
  assert.equal(use(3),null);assert.equal(use(0,true),null);
  const moves=solve(v.levels);assert.ok(moves&&moves.length>0);
  for(const i of moves){const result=use(i);assert.ok(result);assert.equal(v.levels.reduce((a,b)=>a+b,0),6)}
  assert.equal(v.levels.join(),"2,2,2");assert.equal(v.phase,"solved");assert.ok(rows.slice(0,3).every(q=>!q.active));
  p.inventory=Array.from({length:5},(_,i)=>({kind:"wearable",slot:"head",name:"Test helmet "+i,qty:1}));
  assert.equal(use(3).full,true);assert.equal(v.phase,"solved");p.inventory.pop();
  assert.equal(use(3).claimed,true);assert.equal(P.inventoryKindCount(p,v.loot),1);assert.equal(use(3),null);
  assert.equal(v.phase,"claimed");assert.equal(JSON.stringify(h.objective),obj);assert.equal(run.gold,gold);assert.equal(run.score,score);
 }
 assert.ok(count<=1);
}
assert.ok(installed>=8);
for(let a=0;a<=6;a++)for(let b=0;b<=6-a;b++)assert.ok(solve([a,b,6-a-b])!==null);
console.log("R405 actual generated sluices, solvability and one-time canonical rewards PASS",installed,JSON.stringify(distribution));
