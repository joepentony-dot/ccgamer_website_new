import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console,performance,localStorage:{getItem(){return null},setItem(){}}};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js"])vm.runInContext(read(n),box);
const SYS=box.window.CCGSystems;
const make=type=>({id:type,roomId:0,type,title:type,period:type==="echoSeal"?4200:3500,warningMs:1150,activeMs:type==="echoSeal"?350:1250,phase:0,groups:2,cells:[0,1].flatMap(group=>Array.from({length:type==="echoSeal"?4:3},(_,i)=>({x:3+i,y:3+group*3,group,r485Unit:group,r485Segment:i,r485Length:type==="echoSeal"?4:3,r485Axis:"h"})))});
const at=(h,i,t)=>SYS.hazardCellState(h,h.cells[i].x,h.cells[i].y,t);
let checks=0;
for(const type of ["echoSeal","flameJet"]){
 const h=make(type);
 for(let bank=0;bank<4;bank++)for(let i=0;i<h.cells.length;i++){
  const q=h.cells[i],selected=q.group===bank%2,t=bank*h.period;
  if(type==="echoSeal"){
   for(const [ms,w,a,pulse] of [[0,true,false,0],[1149,true,false,0],[1150,false,true,0],[1499,false,true,0],[1500,false,false,0],[1949,false,false,0],[1950,true,false,1],[2849,true,false,1],[2850,false,true,1],[3199,false,true,1],[3200,false,false,1]]){
    const state=at(h,i,t+ms);assert.equal(state.warning,w&&selected);assert.equal(state.active,a&&selected);assert.equal(state.cycle,bank*2+pulse);checks+=3;
   }
  }else{
   const start=1150+q.r485Segment*260;
   for(const [ms,w,a] of [[start-1,true,false],[start,false,true],[2399,false,true],[2400,false,false]]){
    const state=at(h,i,t+ms);assert.equal(state.warning,w&&selected);assert.equal(state.active,a&&selected);checks+=2;
   }
  }
 }
 assert.equal(SYS.hazardCellState(h,99,99,1200).active,false);
 assert.equal(at({...h,period:100},0,1200).active,false);
 assert.equal(at({...h,cells:h.cells.map(q=>({...q,r485Length:99}))},0,1200).active,false);checks+=3;
}
const play=read("game-play.js"),a1=play.indexOf("const canonicalPlayerDamage=hurtPlayer;"),b1=play.indexOf("const runtimeDeathRecovery=",a1),a2=play.indexOf("const r298HazardSamples="),b2=play.indexOf("function surroundingsTick(",a2);
const native=new Function("SYS","hazard","p",`
 let authoritativeTrapDamageDepth=0;const hits=[],floats=[],host={floorElapsed:0,hazardRooms:[hazard]},run={elapsed:0,stats:{deaths:0}},world={},W={roomAt:()=>0},localPlayers=()=>[p],P={orange:"orange",red:"red",green:"green",cyan:"cyan"},S={sfx(){}},window={},burst=()=>{},floatText=(x,y,msg)=>floats.push(msg),CustomEvent=function(n,o){return {name:n,detail:o.detail}},dispatchEvent=e=>hits.push(e);
 const hurtPlayer=(p,n)=>{if(authoritativeTrapDamageDepth!==1)throw Error("noncanonical damage");p.health-=n;p.__ccgLastDamageAt=(p.__ccgLastDamageAt||0)+1};
 `+play.slice(a1,b1)+play.slice(a2,b2)+`
 return {tick(t,dt){host.floorElapsed=t;updateDedicatedHazards(dt)},hits,floats};`);
{
 const p={id:"P1",x:3,y:3,health:8},api=native(SYS,make("echoSeal"),p);
 api.tick(1149,16);assert.equal(p.health,8);api.tick(1150,1);assert.equal(p.health,7);
 api.tick(1160,10);assert.equal(p.health,7);api.tick(1950,790);assert.equal(p.health,7);
 api.tick(2850,900);assert.equal(p.health,6);api.tick(2860,10);assert.equal(p.health,6);assert.equal(api.hits.length,2);assert.equal(api.floats.length,2);checks+=8;
}
const render=read("game-render.js"),ra=render.indexOf("function r485DrawGalleryCell("),rb=render.indexOf("function drawDedicatedHazards(",ra);
let calls=[],depth=0;
const ctx={save(){depth++},restore(){depth--},beginPath(){},rect(){},clip(){},fillRect(...v){calls.push(["fill",this.fillStyle,...v])},strokeRect(...v){calls.push(["border",this.strokeStyle,...v])},moveTo(){},lineTo(){},arc(){},fill(){calls.push(["path",this.fillStyle])},stroke(){calls.push(["line",this.strokeStyle])},closePath(){}};
const draw=new Function("C","ctx",render.slice(ra,rb)+"return r485DrawGalleryCell")({tile:42},ctx);
let frames=0;for(const type of ["echoSeal","flameJet"])for(const phase of ["idle","warning","active","recover"])for(const q of make(type).cells)for(const reduced of [true,false]){
 calls=[];draw({x:0,y:0},{type},q,{warning:phase==="warning",active:phase==="active",stage:phase,progress:.5,pulse:1},reduced);
 assert.equal(depth,0);assert(calls.length>=6);assert.equal(calls.some(v=>v[0]==="border"),phase==="warning"||phase==="active");frames++;
}
assert(render.includes('"arcRune","echoSeal","flameJet","gloomPrism","aegisLattice","alarmConduit"].includes(hazard.type)){r485DrawGalleryCell'));
console.log("R492 late-floor echo and flame mechanisms", {checks,frames});
