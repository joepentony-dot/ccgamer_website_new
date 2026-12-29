import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console,performance,localStorage:{getItem(){return null},setItem(){}}};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js"])vm.runInContext(read(n),box);
const {CCGSystems:SYS,CCGWorld:W,CCGProgression:PGR}=box.window;
const make=()=>({id:"prism",roomId:0,type:"gloomPrism",title:"GLOOM PRISM GALLERY",period:3600,warningMs:1400,activeMs:850,phase:0,groups:2,cells:[0,1].flatMap(group=>[0,1].map(i=>({x:3+i,y:3+group*3,group,r485Unit:group,r485Segment:i,r485Length:2,r485Axis:"h"})))});
const at=(h,i,t)=>SYS.hazardCellState(h,h.cells[i].x,h.cells[i].y,t);
let states=0;
for(let bank=0;bank<4;bank++)for(let i=0;i<4;i++){
 const h=make(),selected=h.cells[i].group===bank%2;
 for(const [ms,w,a] of [[0,true,false],[1399,true,false],[1400,false,true],[2249,false,true],[2250,false,false],[3599,false,false]]){
  const s=at(h,i,bank*h.period+ms);assert.equal(s.warning,w&&selected);assert.equal(s.active,a&&selected);assert.equal(s.cycle,bank);states++;
 }
}
const h=make();assert.equal(SYS.hazardCellState(h,99,99,1500).active,false);
assert.equal(at({...h,period:2000},0,1500).active,false);
assert.equal(at({...h,cells:h.cells.map(q=>({...q,r485Length:3}))},0,1500).active,false);
const play=read("game-play.js"),a1=play.indexOf("const canonicalPlayerDamage=hurtPlayer;"),b1=play.indexOf("const runtimeDeathRecovery=",a1),a2=play.indexOf("const r298HazardSamples="),b2=play.indexOf("function surroundingsTick(",a2);
const native=new Function("SYS","hazard","players",`
 let authoritativeTrapDamageDepth=0,mode="playing",safe=false,briefing=false,updates=0;const r491InBriefing=()=>briefing;const hits=[],floats=[],host={floorElapsed:0,hazardRooms:[hazard]},run={elapsed:0,stats:{deaths:0},gold:7},world={},W={roomAt:()=>0},localPlayers=()=>players,P={orange:"orange",red:"red",green:"green",cyan:"cyan"},S={sfx(){}},window={},burst=()=>{},floatText=(x,y,msg)=>floats.push(msg),sync=()=>updates++,CustomEvent=function(n,o){return {name:n,detail:o.detail}},dispatchEvent=e=>hits.push(e);
 const hurtPlayer=(p,n)=>{p.health-=n;};
 const base=SYS;SYS={...base,inSanctuary:()=>safe};
 `+play.slice(a1,b1)+play.slice(a2,b2)+`
 return {tick(t,dt=16){host.floorElapsed=t;updateDedicatedHazards(dt)},hits,floats,updates:()=>updates,mode:v=>mode=v,safe:v=>safe=v,briefing:v=>briefing=v,run};`);
const player=(id="P1",torchMs=20000)=>({id,x:3,y:3,health:8,mana:12,torchMs,inventory:[{kind:"torch",qty:3}]});
let cases=0;
{
 const h=make(),p=player(),q=player("P2",9000),api=native(SYS,h,[p,q]);
 api.tick(1399);assert.equal(p.torchMs,20000);api.tick(1400);assert.equal(p.torchMs,12000);assert.equal(q.torchMs,5000);
 p.x=4;api.tick(1500);assert.equal(p.torchMs,12000);p.x=20;api.tick(1600);p.x=3;api.tick(1700);assert.equal(p.torchMs,12000);
 assert.equal(p.health,8);assert.equal(p.mana,12);assert.equal(p.inventory[0].qty,3);assert.equal(api.run.gold,7);assert.equal(api.hits.length,0);assert.equal(api.floats.length,2);
 const restored=JSON.parse(JSON.stringify(h)),next=native(SYS,restored,[p,q]);next.tick(1800);assert.equal(p.torchMs,12000);assert.equal(q.torchMs,5000);assert.equal(next.updates(),0);
 p.y=6;next.tick(5000);assert.equal(p.torchMs,5000);assert.equal(next.updates(),1);
 cases++;
}
for(const t of [0,3000,5000,5001,NaN,Infinity]){
 const p=player("P1",t),api=native(SYS,make(),[p]);api.tick(1400);
 assert.equal(p.torchMs,Number.isFinite(t)&&t>5000?Math.max(5000,t-8000):t);assert.equal(p.health,8);assert.equal(p.inventory[0].qty,3);cases++;
}
for(const condition of ["paused","sanctuary","briefing","dead"]){
 const p=player(),api=native(SYS,make(),[p]);if(condition==="paused")api.mode("paused");if(condition==="sanctuary")api.safe(true);if(condition==="briefing")api.briefing(true);if(condition==="dead")p.health=0;
 api.tick(1400);assert.equal(p.torchMs,20000);assert.equal(api.updates(),0);cases++;
}
let worlds=0,units=0;
for(let i=0;i<5;i++){
 const run=PGR.makeRun({seed:"R492-gloom-"+i,difficulty:"ARCADE"});run.floor=15;const w=W.generate(PGR.floorSeed(run));w.floor=15;const host=W.createHostState(w);SYS.decorate(w,host,run);
 const g=host.hazardRooms.find(q=>q.type==="gloomPrism");assert(g);assert.equal(host.hazardRooms.length,4);
 const room=w.rooms.find(r=>r.id===g.roomId);assert(!room.sanctuary&&!room.sigilRoom);const forbidden=SYS.lootForbiddenCells(host);
 for(const cell of g.cells){assert(forbidden.has(cell.x+","+cell.y));assert(!SYS.inSanctuary(w,cell.x,cell.y));assert.equal(w.map[cell.y][cell.x],0)}
 units+=new Set(g.cells.map(q=>q.r485Unit)).size;worlds++;
}
const render=read("game-render.js"),ra=render.indexOf("function r485DrawGalleryCell("),rb=render.indexOf("function drawDedicatedHazards(",ra);let depth=0,calls=0;
const ctx={save(){depth++},restore(){depth--},beginPath(){},rect(){},clip(){},fillRect(){calls++},strokeRect(){calls++},moveTo(){},lineTo(){},arc(){},fill(){calls++},stroke(){calls++},closePath(){}};
const draw=new Function("C","ctx",render.slice(ra,rb)+"return r485DrawGalleryCell")({tile:42},ctx);
let frames=0;for(const phase of ["idle","warning","active","recover"])for(const q of make().cells)for(const reduced of [true,false]){
 calls=0;draw({x:0,y:0},{type:"gloomPrism"},q,{warning:phase==="warning",active:phase==="active",stage:phase,progress:.5},reduced);assert.equal(depth,0);assert(calls>=6);frames++;
}
assert(render.includes('"flameJet","gloomPrism","aegisLattice","alarmConduit"].includes(hazard.type)){r485DrawGalleryCell'));
console.log("R492 Gloom Prism actual timing, contact, generated floor, renderer PASS",{states,cases,worlds,units,frames});
