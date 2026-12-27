import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const systems=read("systems.js");
const a=systems.indexOf("  function firstFreeCell("),b=systems.indexOf("  // R366:",a);
assert.ok(a>=0&&b>a);
const make=new Function("const cell=(x,y)=>x+','+y,centre=r=>({x:Math.floor(r.x+r.w/2),y:Math.floor(r.y+r.h/2)}),md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);"+systems.slice(a,b)+"return makeWeightBridge")();
function fixture(side,w=7,h=6){
 const room={id:1,x:5,y:5,w,h,depth:3,optional:true};
 const map=Array.from({length:24},()=>Array(24).fill(1));
 for(let y=room.y;y<=room.y+h;y++)for(let x=room.x;x<=room.x+w;x++)map[y][x]=0;
 const gate={id:"gate",roomId:1,x:side==="east"?room.x+w+1:side==="west"?room.x-1:room.x+3,y:side==="south"?room.y+h+1:side==="north"?room.y-1:room.y+3};
 map[gate.y][gate.x]=0;
 const host={doors:[gate],chests:[],switches:[]};const used=new Set([gate.x+","+gate.y]);
 return {world:{map,rooms:[room]},host,room,gate,used};
}
function verify(f,b){
 assert.ok(b,"bridge should fit");
 const {room,used,host,world}=f;
 const dx=b.entranceSide==="west"?1:b.entranceSide==="east"?-1:0,dy=b.entranceSide==="north"?1:b.entranceSide==="south"?-1:0;
 const sorted=[...b.bridgeTiles].sort((a,b)=>dx?(a.x-b.x)*dx:(a.y-b.y)*dy);
 assert.equal(sorted.length,3);
 const near={x:sorted[0].x-dx,y:sorted[0].y-dy},far={x:sorted[2].x+dx,y:sorted[2].y+dy};
 const crossing=[near,...sorted,far];
 const key=p=>p.x+","+p.y;
 assert.ok(crossing.every(p=>world.map[p.y]?.[p.x]===0&&used.has(key(p))&&p.x>=room.x&&p.x<=room.x+room.w&&p.y>=room.y&&p.y<=room.y+room.h));
 const forbidden=new Set([...crossing,...b.pitTiles].map(key));
 assert.ok(!forbidden.has(key(b.rewardPos))&&!forbidden.has(key(b.switchPos)),"reward and switch remain off crossing/pit");
 assert.ok((b.rewardPos.x-far.x)*dx+(b.rewardPos.y-far.y)*dy>0,"reward beyond landing");
 assert.ok((b.switchPos.x-far.x)*dx+(b.switchPos.y-far.y)*dy>0,"switch beyond landing");
 assert.ok(Math.abs(b.switchPos.x-b.rewardPos.x)+Math.abs(b.switchPos.y-b.rewardPos.y)>=2);
 assert.equal(host.chests.length,1);assert.equal(host.switches.length,1);assert.ok(host.switches[0].shotOnly);
}
for(const side of ["east","west","north","south"]){const f=fixture(side);verify(f,make(f.world,f.host,f.room,f.gate,f.used))}
const narrow=fixture("east");assert.equal(make(narrow.world,narrow.host,narrow.room,narrow.gate,narrow.used,true),null,"original centred narrow-east chamber cannot place far switch");
verify(narrow,make(narrow.world,narrow.host,narrow.room,narrow.gate,narrow.used));
const blocked=fixture("west",12,9);blocked.used.add("11,9");verify(blocked,make(blocked.world,blocked.host,blocked.room,blocked.gate,blocked.used));
const impossible=fixture("east",2,2);const before=JSON.stringify(impossible.host);assert.equal(make(impossible.world,impossible.host,impossible.room,impossible.gate,impossible.used),null);assert.equal(JSON.stringify(impossible.host),before,"failed layout must not mutate actors");
// Native generation smoke, including the seed observed on hosted CI. This
// exercises the canonical generator, not the complete browser owner chain.
const ctx=vm.createContext({window:{},console,Math,Date,performance});
for(const n of ["config.js","progression.js","world.js","systems.js","v10-42-r115-floor-trials.js"])vm.runInContext(read(n),ctx);
const {CCGWorld:W,CCGSystems:SYS,CCGProgression:PGR}=ctx.window;
for(const seed of ["YKJ8JEZ0",...Array.from({length:12},(_,i)=>"R490-BRIDGE-"+i)]){
 const run=PGR.makeRun({difficulty:"ARCADE",seed});run.floor=5;
 const world=W.generate(PGR.floorSeed(run));world.floor=5;const host=W.createHostState(world);SYS.decorate(world,host,run);
 assert.ok(host.weightBridge,seed+" missing bridge");
 const b=host.weightBridge;
 assert.equal(b.bridgeTiles.length,3);assert.ok(host.switches.some(s=>s.id===b.switchId&&s.shotOnly));
}
console.log("R490 adaptive bridge: four directions, narrow annex, occupied centre, impossible layout atomicity, 13 generated floors PASS");
