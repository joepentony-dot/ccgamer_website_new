import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const ai=readFileSync(new URL("../js/ai.js",import.meta.url),"utf8");
const i=ai.indexOf("  function r299Ordinary("),j=ai.indexOf("  function r334AlarmStep(",i);
assert.ok(i>=0&&j>i);
let blocked=[],safe=[],hits=[];
const deps={window:{CCGSystems:{inSanctuary:(w,x,y)=>safe.some(q=>q[0]===x&&q[1]===y)}},kind:e=>e.kind,lineOfSight:()=>true,chaseInterval:()=>900,charge:(e,p)=>{e.chargeTelegraphMs=360;e.chargeTarget={x:p.x,y:p.y};return true},passable:(e,h,m,x,y,w,allow)=>allow&&!blocked.some(q=>q[0]===x&&q[1]===y),markAttackAnimation:()=>{}};
const api=new Function(...Object.keys(deps),ai.slice(i,j)+"return {r299RoleStep,r402VanguardCharge}")(...Object.values(deps));
const make=()=>({id:"e7",alive:true,kind:"hunter",r299Role:"vanguard",x:2,y:2,moveCooldown:0,attackCooldown:0});
const target={x:5,y:2,health:8},hooks={melee:(e,p,n)=>hits.push([p,n])};
function start(e,p=target){return api.r299RoleStep(e,p,Math.hypot(p.x-e.x,p.y-e.y),{},[],hooks,{})}
let e=make();assert.equal(start(e),true);assert.equal(e.chargeTelegraphMs,650);assert.deepEqual(e.chargeTarget,{x:5,y:2});
const dodged={...target,y:3};assert.equal(api.r402VanguardCharge(e,{},[],[dodged],hooks,{}),true);assert.deepEqual([e.x,e.y],[5,2]);assert.equal(hits.length,0);assert.equal(e.r402ChargeDir,null);assert.ok(e.attackCooldown>=850);
e=make();start(e);api.r402VanguardCharge(e,{},[],[target],hooks,{});assert.deepEqual([e.x,e.y],[4,2]);assert.deepEqual(hits,[[target,2]]);
hits=[];e=make();start(e);blocked=[[4,2]];api.r402VanguardCharge(e,{},[],[target],hooks,{});assert.deepEqual([e.x,e.y],[3,2]);assert.equal(hits.length,0);
blocked=[];e=make();start(e);safe=[[4,2]];api.r402VanguardCharge(e,{},[],[target],hooks,{});assert.deepEqual([e.x,e.y],[3,2]);assert.equal(hits.length,0);
safe=[];e=make();assert.equal(start(e,{x:4,y:4,health:8}),false);assert.equal(start(e,{x:8,y:2,health:8}),false);
assert.equal(start({...make(),follower:{name:"Named"}}),false);
for(const d of [[1,0],[-1,0],[0,1],[0,-1]]){e=make();const p={x:2+3*d[0],y:2+3*d[1],health:8};assert.equal(start(e,p),true);api.r402VanguardCharge(e,{},[],[],hooks,{});assert.deepEqual([e.x,e.y],[p.x,p.y]);}
assert.ok(ai.includes("if(e.r402ChargeDir){e.r402ChargeDir=null;e.chargeTarget=null;e.chargeTelegraphMs=0;"));
assert.ok(ai.includes("if(e.r402ChargeDir&&e.chargeTelegraphMs>0)"));
console.log("R402 fixed-lane Vanguard charge, collision and interruption PASS");
