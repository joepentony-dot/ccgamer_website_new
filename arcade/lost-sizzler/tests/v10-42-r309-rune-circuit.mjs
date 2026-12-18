import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const src=read("v10-42-r115-floor-trials.js"),i=src.indexOf("  const r309RuneMasks="),j=src.indexOf("  const baseDecorate=",i);
assert.ok(i>=0&&j>i);
const api=new Function(src.slice(i,j)+"return {move:r309RuneMove,plan:r309RunePlan,press:r309PressRune}")();
for(let k=0;k<256;k++){
 const init=api.plan(k);assert.notEqual(init,15);
 let reachable=new Set([init]);for(let i=0;i<4;i++)for(const bits of [...reachable])reachable.add(api.move(bits,i));
 assert.ok(reachable.has(15));
}
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","v10-42-r115-floor-trials.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGSystems:S,CCGProgression:P}=box.window;
let placed=0;
for(let seed=0;seed<16;seed++){
 const run=P.makeRun({seed:"r309-runes-"+seed});let count=0;
 for(const floor of [8,10,12,14,15]){
  run.floor=floor;const world=W.generate(P.floorSeed(run));world.floor=floor;const h=W.createHostState(world);S.decorate(world,h,run);
  const v=h.r309Runes;if(!v)continue;count++;placed++;
  const pads=h.switches.filter(s=>s.r309Rune),cache=h.chests.find(s=>s.r309RuneCache),room=world.rooms.find(q=>q.id===v.roomId);
  assert.ok(pads.length===4&&cache&&!cache.active);
  const padAt=(x,y)=>pads.find(p=>p.x===x&&p.y===y),queue=[],seen=new Set();
  for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++)if(W.playerWalkable(world.map,x,y,h)&&!padAt(x,y)){queue.push({x,y,bits:v.bits,path:[]});seen.add([x,y,v.bits].join(","))}
  let sol=null;
  for(let k=0;k<queue.length;k++){
   const q=queue[k];if(q.bits===15){sol=q;break}
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const x=q.x+dx,y=q.y+dy;if(x<=room.x||x>=room.x+room.w||y<=room.y||y>=room.y+room.h||!W.playerWalkable(world.map,x,y,h))continue;
    const p=padAt(x,y),bits=p?api.move(q.bits,p.r309RuneIndex):q.bits,key=[x,y,bits].join(",");
    if(seen.has(key))continue;seen.add(key);queue.push({x,y,bits,path:[...q.path,p||null]});
   }
  }
  assert.ok(sol,"cardinal movement can solve the actual generated circuit");
  assert.equal(api.press(h,pads[0],pads[0],true),null);
  for(const p of sol.path)if(p)assert.ok(api.press(h,p,p,false));
  assert.equal(v.phase,"solved");assert.equal(cache.active,true);assert.ok(pads.every(p=>!p.active));assert.equal(api.press(h,pads[0],pads[0],false),null);
 }
 assert.ok(count<=1);
}
assert.ok(placed>=12);
console.log("R309 rune circuit solvability and optional reward PASS",placed);
