import assert from "node:assert/strict";
import fs from "node:fs";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const src=read("ai.js"),i=src.indexOf("  function r306SweepCells("),j=src.indexOf("  function stepOne(",i);
assert.ok(i>=0&&j>i);
const api=new Function("kind","r299Ordinary","window","lineOfSight","markAttackAnimation","man","W",src.slice(i,j)+"return {step:r306BerserkerStep,cells:r306SweepCells}")(e=>e.kind,e=>!e.follower,{CCGSystems:{inSanctuary:(w,x,y)=>w.safe?.some(p=>p.x===x&&p.y===y)}},()=>true,()=>{},(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),{walkable:(m,x,y)=>m[y]?.[x]===0});
for(const d of [[1,0],[-1,0],[0,1],[0,-1]])for(const rage of [false,true]){
 const e={kind:"berserker",x:5,y:5,hp:rage?3:6,maxHp:6,attackCooldown:0,moveCooldown:0};
 const p={x:5+d[0],y:5+d[1],health:5},other={x:5-d[1]+d[0],y:5+d[0]+d[1],health:5};
 const map=Array.from({length:11},()=>Array(11).fill(0)),hits=[],hooks={melee:(e,p,n)=>hits.push({p,n})};
 assert.equal(api.step(e,p,[p,other],16,{},map,hooks,{}),true);
 const duration=rage?560:900;assert.equal(e.r306SweepMs,duration);
 assert.equal(api.step(e,p,[p,other],duration-1,{},map,hooks,{}),true);assert.equal(hits.length,0);
 p.x=5-d[0];p.y=5-d[1];
 assert.equal(api.step(e,p,[p,other],1,{},map,hooks,{}),true);
 assert.ok(hits.length===1&&hits[0].p===other&&hits[0].n===(rage?3:2));
 assert.equal(e.attackCooldown,rage?1450:2100);assert.equal(api.step(e,p,[p],1,{},map,hooks,{}),false);
}
assert.match(src,/if\(e\.r306SweepMs>0\)\{e\.r306SweepMs=0;e\.r306SweepDir=null/);
assert.match(read("game-render.js"),/berserker:"warrior"/);
assert.match(read("game-render.js"),/r306DrawBerserkerWarning\(e,cx,cy\)/);
assert.match(read("world.js"),/hp=kind==="berserker"\?6/);
console.log("R306 Berserker fixed melee arc, rage timing and recovery PASS");
