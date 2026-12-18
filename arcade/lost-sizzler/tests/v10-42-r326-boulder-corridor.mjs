import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const source=read("game-render.js");
const start=source.indexOf("function r326BoulderRoute("),end=source.indexOf("function drawBoulderTrap()",start);
let depth=0,draws=0;
const ctx=new Proxy({save(){depth++},restore(){depth--},fillRect(...args){assert(args.every(Number.isFinite));draws++}}, {get(t,k){return k in t?t[k]:()=>{}},set(t,k,v){t[k]=v;return true}});
const art=new Function("C","ctx",source.slice(start,end)+"return {route:r326BoulderRoute,draw:r326DrawBoulderRouteCell}")({tile:32},ctx);
for(const axis of ["x","y"])for(const reverse of [false,true]){
 const a={x:2,y:2},z={...a,[axis]:10},b={start:a,end:z,target:reverse?a:z,cleared:true};
 const route=art.route(b);assert.equal(route.length,9);
 assert.equal(route.filter(q=>q.endpoint).length,2);assert.equal(route.filter(q=>q.impact).length,1);
 assert.equal(route.find(q=>q.impact)[axis],b.target[axis]);
 for(const q of route){art.draw({x:0,y:0},q,b);assert.equal(depth,0)}
 b.cleared=false;b.warningMs=1000;b.x=a.x;b.y=a.y;assert.equal(art.route(b).filter(q=>q.impact).length,0);
 art.draw({x:0,y:0},art.route(b)[0],b);assert.equal(depth,0);
}
for(const b of [null,{}, {start:{x:1,y:1},end:{x:4,y:4}},{start:{x:1,y:1},end:{x:100,y:1}}])assert.equal(art.route(b).length,0);
assert(draws>0);
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","v10-42-r115-floor-trials.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGSystems:S,CCGProgression:P}=box.window;
const counts={};let total=0;
for(let seed=0;seed<12;seed++){
 const run=P.makeRun({seed:"r326-boulder-"+seed});
 for(let floor=4;floor<=15;floor++){
  run.floor=floor;const w=W.generate(P.floorSeed(run));w.floor=floor;const h=W.createHostState(w);S.decorate(w,h,run);
  const b=h.boulderTrap;counts[floor]=(counts[floor]||0)+Number(!!b);
  if(!b)continue;total++;
  const route=art.route(b);assert(route.length>=7);
  for(const q of route){
   assert.equal(w.map[q.y]?.[q.x],0);
   assert(!h.blockingDecor?.some(i=>i.x===q.x&&i.y===q.y));
   assert(!h.chests?.some(i=>i.active&&i.x===q.x&&i.y===q.y));
   assert(!h.traps?.some(i=>i.x===q.x&&i.y===q.y));
  }
 }
}
assert.equal(total,108);
for(const floor of [5,7,10])assert.equal(counts[floor],0);
console.log("R326 generated boulder placements and render routes PASS",counts);
