import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const src=read("ai.js"),a=src.indexOf("  function r327WraithStep("),b=src.indexOf("  function stepOne(",a);
assert(a>=0&&b>a);
let blocked=[],sanctuary=[],visible=true;
const W={roomAt:(w,x,y)=>x>=0&&x<12&&y>=0&&y<12?1:2};
const api=new Function("kind","r299Ordinary","W","man","passable","window","lineOfSight","DIRS","shotDirection","markAttackAnimation",src.slice(a,b)+"return r327WraithStep")(e=>e.kind,e=>e.alive&&!e.follower,W,(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),(e,h,m,x,y)=>!blocked.some(q=>q.x===x&&q.y===y),{CCGSystems:{inSanctuary:(w,x,y)=>sanctuary.some(q=>q.x===x&&q.y===y)}},()=>visible,[[1,0],[-1,0],[0,1],[0,-1]],()=>({x:1,y:0}),()=>{});
for(const scenario of ["success","occupied","blocked","sanctuary","lostSight"]){
 blocked=[];sanctuary=[];visible=true;
 const e={kind:"ghost",r299Role:"wraith",alive:true,x:2,y:4,attackCooldown:0,moveCooldown:0},p={x:6,y:4,health:5},players=[p];
 assert(api(e,p,players,16,{},[],{},{}));assert.equal(e.r327BlinkMs,1100);
 const q={...e.r327BlinkTarget};assert(api(e,p,players,1099,{},[],{},{}));assert.equal(e.x,2);
 if(scenario==="occupied")players.push({...q,health:5});
 if(scenario==="blocked")blocked.push(q);
 if(scenario==="sanctuary")sanctuary.push(q);
 if(scenario==="lostSight")visible=false;
 assert(api(e,p,players,1,{},[],{},{}));assert.equal(e.r327BlinkTarget,null);
 assert.equal(e.x,scenario==="success"?q.x:2);assert.equal(e.r327BlinkCooldown,5500);assert.equal(p.health,5);
}
assert(src.includes("e.r327BlinkMs=0;e.r327BlinkTarget=null;e.r327BlinkCooldown=2600"));
assert.equal(src.split("||e.r327BlinkMs>0||e.r334AlarmMs>0)return true;").length,3);
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","world.js"])vm.runInContext(read(n),box);
let count=0;const floors=new Set();
for(let floor=1;floor<=15;floor++)for(let seed=0;seed<8;seed++){
 const w=box.window.CCGWorld.generate("r327-"+seed);w.floor=floor;
 const enemies=box.window.CCGWorld.createHostState(w).enemies.filter(e=>e.r299Role==="wraith");
 if(![8,11,13,15].includes(floor))assert.equal(enemies.length,0);
 for(const e of enemies){assert.equal(e.kind,"ghost");assert(/^e\d+$/.test(e.id));count++;floors.add(floor)}
}
assert.equal(floors.size,4);assert(count>10);
console.log("R327 Wraith phase shifts and roster PASS",count);
