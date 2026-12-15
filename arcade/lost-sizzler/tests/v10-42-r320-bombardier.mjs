import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const src=read("ai.js"),a=src.indexOf("  function r320BombardierCells("),b=src.indexOf("  function stepOne(",a);
assert.ok(a>=0&&b>a);
const W={walkable:(m,x,y,h)=>m[y]?.[x]===0&&!h.blocked?.some(q=>q.x===x&&q.y===y)};
const api=new Function("kind","r299Ordinary","window","W","markAttackAnimation","man","lineOfSight","shotDirection",src.slice(a,b)+"return {cells:r320BombardierCells,step:r320BombardierStep}")(e=>e.kind,e=>e.alive&&!e.follower,{CCGSystems:{inSanctuary:(w,x,y)=>w.safe?.some(q=>q.x===x&&q.y===y)}},W,()=>{},(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),()=>true,()=>({x:1,y:0}));
for(const offset of [[1,0],[-1,0],[0,1],[0,-1]]){
 const e={kind:"bombardier",alive:true,x:1,y:4,attackCooldown:0,moveCooldown:0},p={x:5,y:4,health:5},other={x:5+offset[0],y:4+offset[1],health:5};
 const map=Array.from({length:12},()=>Array(12).fill(0)),host={},world={},hits=[],hooks={melee:(e,p,n)=>hits.push({p,n})};
 assert.equal(api.step(e,p,[p,other],16,host,map,hooks,world),true);assert.equal(e.r320FuseMs,1200);assert.equal(e.r320Cells.length,5);
 assert.equal(api.step(e,p,[p,other],1199,host,map,hooks,world),true);assert.equal(hits.length,0);
 p.x=9;p.y=9;assert.equal(api.step(e,p,[p,other],1,host,map,hooks,world),true);assert.equal(hits.length,1);assert.equal(hits[0].p,other);assert.equal(hits[0].n,1);assert.equal(e.attackCooldown,3400);
 assert.equal(api.step(e,p,[p,other],1,host,map,hooks,world),false);
}
const e={kind:"bombardier",alive:true,x:1,y:4,attackCooldown:0,moveCooldown:0},p={x:5,y:4,health:5},q={x:6,y:4,health:5},m=Array.from({length:12},()=>Array(12).fill(0)),h={blocked:[{x:4,y:4}]},w={safe:[{x:5,y:5}]},hits=[];
assert.equal(api.step(e,p,[p,q],16,h,m,{melee:(e,p,n)=>hits.push(n)},w),true);assert.equal(e.r320Cells.length,3);
h.blocked.push({x:6,y:4});api.step(e,p,[p,q],1200,h,m,{melee:(e,p,n)=>hits.push(n)},w);assert.equal(hits.length,1);assert.equal(hits[0],3);
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","world.js"])vm.runInContext(read(n),box);
let total=0;for(let floor=1;floor<=15;floor++)for(let seed=0;seed<4;seed++){
 const w=box.window.CCGWorld.generate("r320-"+seed);w.floor=floor;const host=box.window.CCGWorld.createHostState(w),bombs=host.enemies.filter(e=>e.kind==="bombardier");
 if(![10,12,14,15].includes(floor))assert.equal(bombs.length,0);
 else{total+=bombs.length;for(const e of bombs){assert.equal(e.hp,4);assert.ok(/^e\d+$/.test(e.id))}}
}
assert.ok(total>10);assert.ok(src.includes("e.r320FuseMs=0;e.r320Target=null;e.r320Cells=null"));assert.ok(read("game-render.js").includes("r320DrawBombardierWarnings();"));
console.log("R320 bombardier fixed blast, sanctuary/obstacle exclusions and floor roster PASS",total);
