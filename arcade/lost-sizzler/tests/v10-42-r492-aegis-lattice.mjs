import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console,performance,localStorage:{getItem(){return null},setItem(){}}};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js"])vm.runInContext(read(n),box);
const {CCGSystems:SYS,CCGWorld:W,CCGProgression:PGR}=box.window;
const make=()=>({id:"aegis",roomId:0,type:"aegisLattice",title:"AEGIS LATTICE GALLERY",period:3400,warningMs:1250,activeMs:500,phase:0,groups:2,cells:[0,1].flatMap(group=>[0,1].map(i=>({x:3+i,y:3+group*3,group,r485Unit:group,r485Segment:i,r485Length:2,r485Axis:"h"})))});
let states=0;
for(let cycle=0;cycle<6;cycle++)for(const cell of make().cells){
 const selected=cell.group===cycle%2,reverse=Math.floor(cycle/2)%2===1,start=1250+(reverse?1-cell.r485Segment:cell.r485Segment)*550,end=start+500;
 for(const [time,w,a] of [[0,true,false],[start-1,true,false],[start,false,true],[end-1,false,true],[end,false,false],[3399,false,false]]){
  const q=SYS.hazardCellState(make(),cell.x,cell.y,cycle*3400+time);
  assert.equal(q.warning,w&&selected);assert.equal(q.active,a&&selected);assert.equal(q.cycle,cycle);states++;
 }
}
assert.equal(SYS.hazardCellState(make(),99,99,1300).active,false);
const play=read("game-play.js"),a=play.indexOf("const r298HazardSamples="),b=play.indexOf("function surroundingsTick(",a);
assert(a>=0&&b>a);
const runtime=new Function("SYS","hazard","players",`
 let mode="playing",safe=false,briefing=false,updates=0;const host={floorElapsed:0,hazardRooms:[hazard]},run={stats:{deaths:0}},world={},W={roomAt:()=>0},localPlayers=()=>players,S={sfx(){}},window={},burst=()=>{},floats=[],floatText=(x,y,msg)=>floats.push(msg),sync=()=>updates++,r491InBriefing=()=>briefing,authoritativeDamagePlayer=()=>{throw Error("aegis must not call damage")};
 SYS={...SYS,inSanctuary:()=>safe};
 `+play.slice(a,b)+`
 return {tick(t){host.floorElapsed=t;updateDedicatedHazards(16)},mode:v=>mode=v,safe:v=>safe=v,briefing:v=>briefing=v,updates:()=>updates,floats};`);
const player=(id="P1",armor=5)=>({id,x:3,y:3,health:8,armor,maxArmor:10,mana:12,torchMs:20000,wearables:{body:{name:"Test Mail"}},inventory:[{kind:"torch",qty:3}]});
let contacts=0;
{
 const h=make(),p=player(),q=player("P2",2),api=runtime(SYS,h,[p,q]),gear=JSON.stringify(p.wearables);
 api.tick(1249);assert.equal(p.armor,5);api.tick(1250);assert.equal(p.armor,3);assert.equal(q.armor,1);
 p.x=4;api.tick(1800);assert.equal(p.armor,3);p.x=20;api.tick(1820);p.x=4;api.tick(1850);assert.equal(p.armor,3);
 assert.equal(p.health,8);assert.equal(p.maxArmor,10);assert.equal(p.mana,12);assert.equal(p.torchMs,20000);assert.equal(JSON.stringify(p.wearables),gear);assert.equal(p.inventory[0].qty,3);assert.equal(api.floats.length,2);
 const next=runtime(SYS,JSON.parse(JSON.stringify(h)),[p,q]);next.tick(1900);assert.equal(p.armor,3);assert.equal(next.updates(),0);
 p.x=3;p.y=6;next.tick(4650);assert.equal(p.armor,1);contacts++;
}
for(const armor of [0,1,2,3,10,NaN,Infinity]){
 const p=player("P1",armor),api=runtime(SYS,make(),[p]);api.tick(1250);
 assert.equal(p.armor,Number.isFinite(armor)?armor-Math.max(0,Math.min(2,Math.floor(armor-1))):armor);assert.equal(p.health,8);contacts++;
}
for(const condition of ["paused","sanctuary","briefing","dead"]){
 const p=player(),api=runtime(SYS,make(),[p]);if(condition==="paused")api.mode("paused");if(condition==="sanctuary")api.safe(true);if(condition==="briefing")api.briefing(true);if(condition==="dead")p.health=0;
 api.tick(1250);assert.equal(p.armor,5);assert.equal(api.updates(),0);contacts++;
}
let worlds=0,units=0;
for(let i=0;i<8;i++){
 const run=PGR.makeRun({seed:"R492-aegis-"+i,difficulty:"ARCADE"});run.floor=12;const w=W.generate(PGR.floorSeed(run));w.floor=12;const host=W.createHostState(w);SYS.decorate(w,host,run);
 const h=host.hazardRooms.find(q=>q.type==="aegisLattice");assert(h);assert.equal(host.hazardRooms.length,4);
 const room=w.rooms.find(r=>r.id===h.roomId);assert(!room.sanctuary&&!room.sigilRoom);const forbidden=SYS.lootForbiddenCells(host);
 for(const cell of h.cells){assert(forbidden.has(cell.x+","+cell.y));assert(!SYS.inSanctuary(w,cell.x,cell.y));assert.equal(w.map[cell.y][cell.x],0)}
 units+=new Set(h.cells.map(q=>q.r485Unit)).size;worlds++;
}
const render=read("game-render.js"),ra=render.indexOf("function r485DrawGalleryCell("),rb=render.indexOf("function drawDedicatedHazards(",ra);let depth=0,calls=0;
const ctx={save(){depth++},restore(){depth--},beginPath(){},rect(){},clip(){},fillRect(){calls++},strokeRect(){calls++},moveTo(){},lineTo(){},arc(){},fill(){calls++},stroke(){calls++},closePath(){}};
const draw=new Function("C","ctx",render.slice(ra,rb)+"return r485DrawGalleryCell")({tile:42},ctx);
let frames=0;for(const phase of ["idle","warning","active","recover"])for(const q of make().cells)for(const reduced of [true,false]){
 calls=0;draw({x:0,y:0},{type:"aegisLattice"},q,{warning:phase==="warning",active:phase==="active",stage:phase,progress:.5},reduced);assert.equal(depth,0);assert(calls>=6);frames++;
}
assert(render.includes('"gloomPrism","aegisLattice","alarmConduit"].includes(hazard.type)){r485DrawGalleryCell'));
console.log("R492 Aegis Lattice actual timing, protection, generated floor, renderer PASS",{states,contacts,worlds,units,frames});
