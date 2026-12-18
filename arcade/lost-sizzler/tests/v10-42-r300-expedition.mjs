import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","v10-42-r115-floor-trials.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGSystems:SYS,CCGProgression:PGR}=box.window;
const trialSrc=read("v10-42-r115-floor-trials.js"),reachStart=trialSrc.indexOf("  function r304ExpeditionReachable("),reachEnd=trialSrc.indexOf("  function r300InstallExpedition(",reachStart);
assert.ok(reachStart>=0&&reachEnd>reachStart);
const reachable=new Function("W","cellKey",trialSrc.slice(reachStart,reachEnd)+"return r304ExpeditionReachable")(W,(x,y)=>`${x},${y}`);
let placed=0;
for(let n=0;n<24;n++){
 let count=0;const run=PGR.makeRun({seed:"r300-expedition-"+n});
 for(const floor of [6,8,10,11,13,14]){
  run.floor=floor;
  const world=W.generate(PGR.floorSeed(run));world.floor=floor;const h=W.createHostState(world);SYS.decorate(world,h,run);
  const rows=h.switches.filter(s=>s.r300Expedition),caches=h.chests.filter(c=>c.r300ExpeditionCache);
  if(!rows.length){assert.equal(caches.length,0);continue}
  count++;placed++;assert.equal(run.r300ExpeditionFloor,floor);
  const savedRun=JSON.parse(JSON.stringify(run)),rw=W.generate(PGR.floorSeed(savedRun));rw.floor=floor;const rh=W.createHostState(rw);SYS.decorate(rw,rh,savedRun);
  assert.equal(JSON.stringify(rh.switches.filter(s=>s.r300Expedition)),JSON.stringify(rows),"floor-entry reload regenerates the same notes");
  assert.equal(JSON.stringify(rh.chests.filter(c=>c.r300ExpeditionCache)),JSON.stringify(caches),"floor-entry reload regenerates the same cache");
  assert.equal(rows.length,3);assert.equal(caches.length,1);assert.equal(caches[0].active,false);assert.equal(new Set(rows.map(r=>r.roomId)).size,3);
  const access=reachable(world,h);assert.ok([...rows,...caches].every(q=>access.has(`${q.x},${q.y}`)),"all expedition notes and cache must have cardinal access from entrance");
  for(const s of rows){assert.ok(W.walkable(world.map,s.x,s.y,h));assert.ok(!h.floorTrial?.roomIds?.includes(s.roomId));assert.ok(!(h.hazardRooms||[]).some(x=>x.roomId===s.roomId));assert.ok(!world.rooms.find(q=>q.id===s.roomId)?.sanctuary)}
 }
 assert.ok(count<=1,"expedition cannot repeat in a campaign");
}
assert.ok(placed>=20,"expedition should appear in most of these 24 deterministic campaigns");
const src=read("v10-42-r115-floor-trials.js"),i=src.indexOf("  const r300ExpeditionClues="),j=src.indexOf("  const baseDecorate=",i);
assert.ok(i>=0&&j>i);
const action=new Function(src.slice(i,j)+"return r300ReadExpedition")();
for(const order of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]){
 const rows=[0,1,2].map(x=>({x,y:1,active:true,r300Expedition:true,r300Index:x,r300CacheId:"cache"}));
 const cache={id:"cache",r300ExpeditionCache:true,active:false},h={switches:rows,chests:[cache],revision:0},activate=s=>{s.active=false;s.toggled=true;return true};
 for(let n=0;n<3;n++){
  const sw=rows[order[n]],p={x:sw.x,y:sw.y};
  assert.equal(action(h,sw,p,true,activate),false);
  assert.equal(action(h,sw,{x:99,y:99},false,activate),false);
  const v=action(h,sw,p,false,activate);assert.equal(v.done,n+1);assert.equal(v.unlocked,n===2);assert.equal(cache.active,n===2);
  assert.equal(action(h,sw,p,false,activate),false);
 }
 cache.active=false;assert.equal(action(h,rows[0],{x:0,y:1},false,activate),false);assert.equal(cache.active,false);
}
console.log("R300 optional expedition placement, activation and non-repeat PASS",placed);
