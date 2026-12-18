import assert from "node:assert/strict";
import fs from "node:fs";
const src=fs.readFileSync(new URL("../js/v10-42-r115-floor-trials.js",import.meta.url),"utf8");
const i=src.indexOf("  function r307Recruit("),j=src.indexOf("  const r309RuneMasks=",i);
assert.ok(i>=0&&j>i);
const tick=new Function(src.slice(i,j)+"return r307EscortTick")();
const w={rooms:[{id:1,x:1,y:0,w:4,h:4},{id:2,x:6,y:0,w:4,h:4}]};
const roomAt=(w,x,y)=>x>=2&&x<=4&&y>=1&&y<=3?1:x>=7&&x<=9&&y>=1&&y<=3?2:0;
const api={roomAt,inSanctuary:(w,x,y)=>roomAt(w,x,y)>0,walkable:()=>true,goldBalance:r=>r.gold,
pathStep:(w,h,m,q)=>{for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){const x=m.x+dx,y=m.y+dy;if(Math.abs(q.x-x)+Math.abs(q.y-y)>=Math.abs(q.x-m.x)+Math.abs(q.y-m.y))continue;if(!h.blockingDecor.some(o=>o.x===x&&o.y===y))return {x,y}}return null}};
const r={gold:2},p={x:2,y:1,health:5},h={r307Merchant:{x:1,y:1,phase:"following",reward:5,stepMs:0},blockingDecor:[]};
assert.equal(tick(w,h,r,[p],16,api),null);assert.equal(h.r307Merchant.y,2);
assert.equal(tick(w,h,r,[p],280,api),"rescued");assert.equal(r.gold,7);
assert.equal(tick(w,h,r,[p],280,api),null);assert.equal(r.gold,7);
const a={r307Merchant:{x:2,y:2,phase:"following",reward:5,stepMs:0},blockingDecor:[]};
assert.equal(tick(w,a,r,[{x:7,y:2,health:5}],16,{...api,pathStep:()=>null}),null);assert.equal(r.gold,7);assert.equal(a.r307Merchant.phase,"following");
const bridge={r307Merchant:{x:0,y:1,phase:"following",reward:5,stepMs:0},weightBridge:{pitTiles:[{x:1,y:1}]}};
assert.equal(tick(w,bridge,r,[{x:3,y:1,health:5}],16,{...api,pathStep:()=>({x:1,y:1})}),null);assert.equal(bridge.r307Merchant.x,0);
console.log("R311 merchant sanctuary threshold, shared room and pit safety PASS");
