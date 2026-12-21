import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console,performance};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","ai.js","v10-42-r94-enemy-identity.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGAI:AI,CCG_CONFIG:C,CCGSystems:SYS,CCGProgression:PGR,CCGDungeonEnemyIdentity:I}=box.window;
const golemFloors=[8,10,12,15],mothFloors=[6,9,11,13,14],counts={stoneGolem:0,graveMoth:0};
for(let floor=1;floor<=15;floor++)for(let seed=0;seed<2;seed++){
 const run=PGR.makeRun({seed:"R480-species-"+seed,difficulty:"ARCADE"});run.floor=floor;
 const w=W.generate(PGR.floorSeed(run));w.floor=floor;const h=W.createHostState(w),base=h.enemies.filter(e=>["stoneGolem","graveMoth"].includes(e.kind));
 for(const [kind,expected,hp] of [["stoneGolem",golemFloors,7],["graveMoth",mothFloors,3]]){
  const species=base.filter(e=>e.kind===kind);assert.equal(species.length>0,expected.includes(floor),kind+" F"+floor);
  for(const e of species){assert.match(e.id,/^e\d+$/);assert.equal(e.maxHp,hp);assert.equal(e.hp,hp);assert.equal(e.follower,undefined);counts[kind]++}
 }
 SYS.decorate(w,h,run);
 for(const kind of Object.keys(counts))if((kind==="stoneGolem"?golemFloors:mothFloors).includes(floor)){
  const ordinary=h.enemies.filter(e=>e.alive&&e.kind===kind&&/^e\d+$/.test(e.id));assert(ordinary.length>0,"real decorated floor must retain "+kind);
  assert(ordinary.every(e=>!SYS.inSanctuary(w,e.x,e.y)),"no monster originates in sanctuary");
 }
}
const make=(kind,extra={})=>({id:"e1",kind,alive:true,x:8,y:8,hp:7,maxHp:7,aiState:"idle",facing:{x:1,y:0},attackCooldown:0,chargeCooldown:9999,moveCooldown:0,healCooldown:9999,flash:0,...extra});
const player=(x,y,id="P1",torchMs=0)=>({x,y,id,health:8,torchMs,dir:{x:1,y:0}});
function fixture(kind,extra={}){
 const map=Array.from({length:C.worldHeight},(_,y)=>Array.from({length:C.worldWidth},(_,x)=>x>=2&&x<=15&&y>=2&&y<=15?0:1));
 const w={map,rooms:[{id:0,x:2,y:2,w:13,h:13}],graph:[[]],sanctuaryRooms:[]};
 const e=make(kind,extra),h={enemies:[e],doors:[],blockingDecor:[],enteredRoomIds:[0],items:[],revision:0,worldRef:w};
 const hits=[],notices=[],shots=[],hooks={melee:(actor,p,n)=>hits.push([actor.id,p.id,n]),notice:t=>notices.push(t),shoot:s=>shots.push(s)};
 const tick=(ps,dt)=>AI.stepEnemies(h,map,ps,dt,hooks,w);
 return {e,h,w,hits,notices,shots,tick};
}
{
 const f=fixture("stoneGolem"),p=player(9,8),far=player(8,10,"P2");
 f.tick([p,far],1);assert.equal(f.e.r480WindupMs,1500);assert.equal(f.e.r480Cells.length,8);
 assert.equal(f.hits.length,0);assert.equal(f.notices.length,1);
 f.tick([p,far],1499);assert.equal(f.hits.length,0);
 f.tick([p,far],1);assert.deepEqual(f.hits,[["e1","P1",3],["e1","P2",1]]);assert.equal(f.e.r480Cells,null);
 f.tick([p,far],200);assert.equal(f.hits.length,2,"recovery prevents repeated damage");
}
{
 const f=fixture("stoneGolem"),p=player(10,8),q=player(8,10,"P2");
 f.h.doors.push({id:"closed",x:7,y:8,locked:true,open:false});
 f.tick([p,q],1);assert.equal(f.e.r480Cells.length,6,"blocked ray cannot cross a door");
 assert(!f.e.r480Cells.some(q=>q.x<8&&q.y===8));
 p.y=9;f.h.doors.push({id:"late",x:8,y:9,locked:true,open:false});
 f.tick([p,q],1500);assert.equal(f.hits.length,0,"dodged attacks and newly blocked rays cannot hit");
}
{
 const f=fixture("stoneGolem"),p=player(9,8);f.tick([p],1);
 const saved=JSON.parse(JSON.stringify(f.e));Object.assign(f.e,saved);f.e.hitStunMs=200;
 f.tick([p],1500);assert.equal(f.e.r480WindupMs,0);assert.equal(f.e.r480Cells,null);assert.equal(f.hits.length,0);
}
{
 const f=fixture("stoneGolem"),p=player(9,8);f.tick([p],1);f.w.sanctuaryRooms=[0];f.tick([p],1500);
 assert.equal(f.hits.length,0,"sanctuary at resolution is safe");
}
{
 const f=fixture("stoneGolem"),p=player(9,8);f.tick([p],1);
 f.e.y=7;f.tick([p],1500);assert.equal(f.hits.length,0,"displaced origin invalidates old attack");
}
{
 const f=fixture("graveMoth"),p=player(10,8),other=player(9,8,"P2");
 f.tick([p,other],1);assert.equal(f.e.r480WindupMs,1250);assert.equal(f.e.r480Cells.length,1);
 assert.deepEqual(JSON.parse(JSON.stringify(f.e.r480Cells)),[{x:9,y:8}]);
 other.x=9;other.y=9;f.tick([p,other],1250);assert.equal(f.hits.length,0,"dust stays on original tile");
}
{
 const f=fixture("graveMoth"),p=player(10,8);f.tick([p],1);f.tick([p],1249);assert.equal(f.hits.length,0);
 f.tick([p],1);assert.deepEqual(f.hits,[["e1","P1",2]]);
}
{
 const f=fixture("graveMoth"),p=player(10,8);f.tick([p],1);p.torchMs=6000;
 f.tick([p],1250);assert.equal(f.hits.length,0);assert.equal(f.e.r480WindupMs,0);
 assert(Math.abs(f.e.x-8)+Math.abs(f.e.y-8)===1);assert(Math.abs(f.e.x-p.x)+Math.abs(f.e.y-p.y)>2);
}
{
 const f=fixture("graveMoth"),p=player(10,8,undefined,6000);
 f.h.blockingDecor.push({x:7,y:8},{x:8,y:7},{x:8,y:9});
 f.tick([p],1);assert.deepEqual([f.e.x,f.e.y],[8,8],"retreat cannot cross solid scenery");assert.equal(f.e.r480WindupMs,0);
}
{
 const f=fixture("graveMoth"),p=player(10,8),q=player(8,11,"P2",6000);
 f.tick([p,q],1);assert.equal(f.e.r480WindupMs,0,"another nearby torch prevents casting");
}
for(const kind of Object.keys(counts)){
 const f=fixture(kind,{follower:{name:"Named",kind}}),p=player(9,8);f.tick([p],1);assert.equal(f.e.r480WindupMs,undefined,"authored actor remains excluded");
}
assert.equal(I.label({kind:"stoneGolem"},{floor:15}),"Stone Golem");assert.equal(I.label({kind:"graveMoth"},{floor:11}),"Grave Moth");
const render=read("game-render.js"),src=render.slice(render.indexOf("const r322EnemyPalettes="),render.indexOf("const r322EnemyCells=")),cell=vm.runInNewContext(src+"\nr322EnemyCell");
const sig=new Set();let frames=0;
for(const kind of Object.keys(counts)){
 const idle=cell(kind,0,"idle",0),attack=cell(kind,0,"attack",2),death=cell(kind,0,"death",3);
 sig.add(String(idle.pixels));assert.notEqual(String(idle.pixels),String(attack.pixels));assert.notEqual(String(idle.pixels),String(death.pixels));
 for(let row=0;row<8;row++)for(const state of ["idle","move","attack","hurt","death"])for(let frame=0;frame<4;frame++){
  const c=cell(kind,row,state,frame);assert.equal(c.pixels.length,840);assert(c.pixels.some(x=>x>0));assert(c.pixels.every(x=>x<c.colours.length));frames++;
 }
}
assert.equal(sig.size,2);assert.equal(frames,320);
const warning=render.slice(render.indexOf("function r480DrawSpeciesWarnings("),render.indexOf("function r327DrawWraithWarnings("));
const rects=[],ctx={save(){},restore(){},fillRect(){},strokeRect(...args){rects.push(args)},beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){}};
const actors=[{alive:true,kind:"stoneGolem",r480WindupMs:700,r480WindupDuration:1500,r480Cells:[{x:1,y:1},{x:2,y:1}]},{alive:true,kind:"graveMoth",r480WindupMs:600,r480WindupDuration:1250,r480Cells:[{x:3,y:1}]},{alive:false,kind:"graveMoth",r480WindupMs:300,r480Cells:[{x:4,y:1}]}];
const draw=new Function("C","host","ctx","focus","ws","tileInRenderView","visibleTo",warning+"return r480DrawSpeciesWarnings")({tile:42},{enemies:actors},ctx,{},(x,y)=>({x:x*42,y:y*42}),()=>true,(_,x)=>x!==2);
draw();assert.deepEqual(rects.map(x=>x[0]),[45,129],"render exact visible attack cells, never dead actor");
assert(render.includes("r480DrawSpeciesWarnings();host.enemies.forEach(drawEnemy)"));
console.log("R480 two real species: generated roster, real AI, safe warning zones, torchlight, artwork PASS",{counts,frames});
