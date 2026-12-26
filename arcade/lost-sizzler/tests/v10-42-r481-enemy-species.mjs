import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console,performance};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","ai.js","v10-42-r94-enemy-identity.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGAI:AI,CCG_CONFIG:C,CCGSystems:SYS,CCGProgression:PGR,CCGDungeonEnemyIdentity:I}=box.window;
const expected={caveToad:[4,6,9,13],bloodLeech:[7,8,13,15],sporecap:[5,7,9,14]},hp={caveToad:4,bloodLeech:4,sporecap:5},counts={caveToad:0,bloodLeech:0,sporecap:0},distinct=new Set();
for(let floor=1;floor<=15;floor++)for(let seed=0;seed<2;seed++){
 const run=PGR.makeRun({seed:"R481-species-"+seed,difficulty:"ARCADE"});run.floor=floor;
 const w=W.generate(PGR.floorSeed(run));w.floor=floor;const h=W.createHostState(w);
 for(const e of h.enemies.filter(e=>/^e\d+$/.test(e.id)))distinct.add(e.kind);
 for(const kind of Object.keys(expected)){
  const rows=h.enemies.filter(e=>e.kind===kind);assert.equal(rows.length>0,expected[kind].includes(floor),kind+" F"+floor);
  for(const e of rows){assert.match(e.id,/^e\d+$/);assert.equal(e.hp,hp[kind]);assert.equal(e.maxHp,hp[kind]);assert.equal(e.follower,undefined);counts[kind]++}
 }
 SYS.decorate(w,h,run);
 for(const kind of Object.keys(expected))if(expected[kind].includes(floor)){
  const rows=h.enemies.filter(e=>e.kind===kind&&e.alive&&/^e\d+$/.test(e.id));
  assert(rows.length>0,"real decorated floor must retain "+kind);
  assert(rows.every(e=>!SYS.inSanctuary(w,e.x,e.y)));
 }
}
// This revision established these 21 distinct standard kinds; later
// revisions may extend the roster but must not remove any of them.
for(const kind of ["ambusher","berserker","bloodLeech","bombardier","caveToad","charger","cook","firebreather","ghost","graveMoth","guard","hexMage","hunter","knight","ranger","root","scout","skeleton","spider","sporecap","stoneGolem"])assert(distinct.has(kind),"missing R481 roster kind "+kind);
const make=(kind,extra={})=>({id:"e1",kind,alive:true,x:8,y:8,hp:hp[kind],maxHp:hp[kind],aiState:"idle",facing:{x:1,y:0},attackCooldown:0,chargeCooldown:9999,moveCooldown:0,healCooldown:9999,flash:0,...extra});
const player=(x,y,id="P1",extra={})=>({x,y,id,health:8,torchMs:0,dir:{x:1,y:0},...extra});
function fixture(kind,extra={}){
 const map=Array.from({length:C.worldHeight},(_,y)=>Array.from({length:C.worldWidth},(_,x)=>x>=2&&x<=15&&y>=2&&y<=15?0:1));
 const w={map,rooms:[{id:0,x:2,y:2,w:13,h:13}],graph:[[]],sanctuaryRooms:[]};
 const e=make(kind,extra),h={enemies:[e],doors:[],blockingDecor:[],enteredRoomIds:[0],items:[],revision:0,worldRef:w};
 const hits=[],notices=[],hooks={melee:(actor,p,n)=>{hits.push(["melee",p.id,n]);p.health-=n},drainBite:(actor,p,n)=>{hits.push(["bite",p.id,n]);if(p.armor>=n||p.invuln)return 0;p.health-=n;return n},notice:t=>notices.push(t)};
 const tick=(ps,dt)=>AI.stepEnemies(h,map,ps,dt,hooks,w);
 return {e,h,w,hits,notices,tick};
}
const json=x=>JSON.parse(JSON.stringify(x));
{
 const f=fixture("caveToad"),p=player(12,8);
 f.tick([p],1);assert.equal(f.e.r481WindupMs,1350);assert.deepEqual(json(f.e.r481Landing),{x:11,y:8});
 assert.deepEqual([f.e.x,f.e.y],[8,8]);assert(f.e.r481Cells.some(q=>q.x===12&&q.y===8));assert.equal(f.hits.length,0);
 Object.assign(f.e,json(f.e));f.tick([p],1349);assert.equal(f.hits.length,0);f.tick([p],1);
 assert.deepEqual([f.e.x,f.e.y],[11,8]);assert.deepEqual(f.hits,[["melee","P1",2]]);assert.equal(f.e.r481Cells,null);assert.equal(f.e.r481Landing,null);
}
{
 const f=fixture("caveToad"),p=player(12,8);f.tick([p],1);p.y=9;f.tick([p],1350);
 assert.deepEqual([f.e.x,f.e.y],[11,8]);assert.equal(f.hits.length,0,"dodged fixed landing/impact");
}
for(const blocker of ["player","closedDoor","boulder","pit","furniture"]){
 const f=fixture("caveToad"),p=player(12,8);f.tick([p],1);
 let players=[p];
 if(blocker==="player")players.push(player(11,8,"P2"));
 else if(blocker==="closedDoor")f.h.doors.push({x:10,y:8,locked:true,open:false});
 else if(blocker==="boulder")f.h.boulderTrap={start:{x:9,y:8},end:{x:10,y:8}};
 else if(blocker==="pit")f.h.weightBridge={pitTiles:[{x:10,y:8}]};
 else f.h.blockingDecor.push({x:9,y:8});
 f.tick(players,1350);assert.deepEqual([f.e.x,f.e.y],[8,8],blocker+" blocks entire leap");assert.equal(f.hits.length,0);
}
{
 const f=fixture("caveToad"),p=player(12,8);f.h.hazardRooms=[{cells:[{x:10,y:8}]}];f.e.moveCooldown=90000;
 f.tick([p],1);assert.equal(f.e.r481WindupMs,undefined,"cannot plan through hazards");
}
{
 const f=fixture("caveToad"),p=player(12,8);f.tick([p],1);f.e.hitStunMs=150;
 f.tick([p],1350);assert.deepEqual([f.e.x,f.e.y],[8,8]);assert.equal(f.hits.length,0);assert.equal(f.e.r481WindupMs,0);
}
{
 const f=fixture("bloodLeech",{hp:1}),p=player(9,8);f.tick([p],1);assert.equal(f.e.r481WindupMs,1050);
 f.tick([p],1049);assert.equal(f.e.hp,1);f.tick([p],1);assert.deepEqual(f.hits,[["bite","P1",2]]);assert.equal(f.e.hp,3);assert.equal(p.health,6);
 f.tick([p],1);assert.equal(f.e.hp,3,"no repeated feeding during recovery");
}
for(const extra of [{armor:10},{invuln:500}]){
 const f=fixture("bloodLeech",{hp:1}),p=player(9,8,"P1",extra);f.tick([p],1);f.tick([p],1050);assert.equal(f.e.hp,1,"no free healing without actual damage");
}
{
 const f=fixture("bloodLeech",{hp:3}),p=player(9,8);f.tick([p],1);p.y=9;f.tick([p],1050);assert.equal(f.hits.length,0);assert.equal(f.e.hp,3);
}
{
 const f=fixture("bloodLeech",{hp:3}),p=player(9,8);f.tick([p],1);f.tick([p],1050);assert.equal(f.e.hp,4,"healing capped at max HP");
}
{
 const f=fixture("sporecap"),p=player(9,8),q=player(11,8,"P2");
 f.tick([p,q],1);assert.equal(f.e.r481WindupMs,1450);assert.equal(f.e.r481Cells.length,8);assert.equal(f.hits.length,0);
 f.tick([p,q],1450);assert.equal(f.e.r481CloudMs,2100);assert.equal(f.e.r481CloudCells.length,8);assert.deepEqual(f.hits,[["melee","P1",1]]);
 // A second player enters later; existing one cannot be repeatedly damaged.
 q.x=9;q.y=9;f.tick([p,q],500);assert.deepEqual(f.hits,[["melee","P1",1],["melee","P2",1]]);
 f.e.hitStunMs=1000;Object.assign(f.e,json(f.e));f.tick([p,q],500);assert.equal(f.e.r481CloudMs,1100);assert.equal(f.e.hitStunMs,500);assert.equal(f.hits.length,2);
 f.tick([p,q],1100);assert.equal(f.e.r481CloudMs,0);assert.equal(f.e.r481CloudCells,null);assert.equal(f.hits.length,2);
}
{
 const f=fixture("sporecap"),p=player(9,8),q=player(9,9,"P2");
 f.h.doors.push({x:8,y:9,locked:true,open:false});
 f.tick([p,q],1);assert.equal(f.e.r481Cells.length,5);assert(!f.e.r481Cells.some(q=>q.y===9));
 f.tick([p,q],1450);assert.deepEqual(f.hits,[["melee","P1",1]]);assert(!f.e.r481CloudCells.some(q=>q.y===9));
 f.h.doors.push({x:9,y:8,locked:true,open:false});f.tick([p,q],100);assert(!f.e.r481CloudCells.some(q=>q.x===9&&q.y===8));
}
{
 const f=fixture("sporecap"),p=player(9,8);f.tick([p],1);f.e.hitStunMs=200;f.tick([p],1450);assert.equal(f.hits.length,0);assert.equal(f.e.r481CloudMs,undefined);
}
for(const kind of Object.keys(expected)){
 const f=fixture(kind),p=player(9,8);f.tick([p],1);f.w.sanctuaryRooms=[0];f.tick([p],1600);assert.equal(f.hits.length,0,"sanctuary protection");
 const special=fixture(kind,{follower:{name:"Authored NPC",kind}});special.tick([p],1);assert.equal(special.e.r481WindupMs,undefined);
}
// Exercise the actual local runtime's shared authoritative impact callback.
const rt=read("game-local-runtime.js"),source=rt.slice(rt.indexOf("function hostEnemyStep("),rt.indexOf("function onHit("));
// Preserve the real impact owner: healing follows actual HP loss, while
// knockback requires a surviving local player in playing mode.
for(const [label,health,mode,absorbed,target,expectedLoss,expectedKnocks] of [
 ["normal",8,"playing",false,"P1",2,1],
 ["absorbed",8,"playing",true,"P1",0,0],
 ["remote",8,"playing",false,"remote",0,0],
 ["lethal",1,"playing",false,"P1",1,0],
 ["respawning",8,"respawning",false,"P1",2,0],
 ["already dead",0,"playing",false,"P1",0,0],
]){
 const local={id:"P1",health,armor:0};let hooks,knockbacks=0;
 const impact=new Function("PGR","run","A","host","world","allPlayers","isDeathStalkerEnemy","window","findLocal","hurtPlayer","knockPlayerAway","mode",source+"\nreturn hostEnemyStep")({difficulty:()=>({enemyDamage:1,enemyTempo:1})},{floor:9},{stepEnemies:(_h,_m,_p,_dt,h)=>{hooks=h}},{},{map:[]},()=>[local],()=>false,box.window,id=>id==="P1"?local:null,(p,n)=>{if(!absorbed)p.health=Math.max(0,p.health-n)},()=>knockbacks++,mode);
 impact(1);assert.equal(hooks.drainBite,hooks.melee,label+" shared impact owner");
 assert.equal(hooks.drainBite({kind:"bloodLeech"},{id:target},2),expectedLoss,label+" HP loss");
 assert.equal(local.health,health-expectedLoss,label+" remaining HP");
 assert.equal(knockbacks,expectedKnocks,label+" knockback count");
}
const render=read("game-render.js"),src=render.slice(render.indexOf("const r322EnemyPalettes="),render.indexOf("const r322EnemyCells=")),cell=vm.runInNewContext(src+"\nr322EnemyCell");
let frames=0;const sig=new Set();
for(const kind of Object.keys(expected)){
 const idle=cell(kind,0,"idle",0),attack=cell(kind,0,"attack",2),death=cell(kind,0,"death",3);
 sig.add(String(idle.pixels));assert.notEqual(String(idle.pixels),String(attack.pixels));assert.notEqual(String(idle.pixels),String(death.pixels));
 for(let row=0;row<8;row++)for(const state of ["idle","move","attack","hurt","death"])for(let frame=0;frame<4;frame++){const c=cell(kind,row,state,frame);assert.equal(c.pixels.length,840);assert(c.pixels.some(x=>x>0));assert(c.pixels.every(x=>x<c.colours.length));frames++}
}
assert.equal(sig.size,3);assert.equal(frames,480);assert.equal(I.label({kind:"bloodLeech"}),"Blood Leech");assert.equal(I.label({kind:"caveToad"}),"Cave Toad");assert.equal(I.label({kind:"sporecap"}),"Sporecap");
const warn=render.slice(render.indexOf("function r481DrawSpeciesWarnings("),render.indexOf("function r480DrawSpeciesWarnings("));
const marks=[],ctx={save(){},restore(){},fillRect(){},strokeRect(...args){marks.push(args)},beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){}};
const actors=[{alive:true,kind:"caveToad",r481WindupMs:800,r481WindupDuration:1350,r481Cells:[{x:2,y:1}],r481Landing:{x:1,y:1}},{alive:true,kind:"sporecap",r481CloudMs:1700,r481CloudDuration:2100,r481CloudCells:[{x:3,y:1}]},{alive:false,kind:"bloodLeech",r481WindupMs:500,r481Cells:[{x:4,y:1}]}];
const draw=new Function("C","host","ctx","focus","ws","tileInRenderView","visibleTo",warn+"return r481DrawSpeciesWarnings")({tile:42},{enemies:actors},ctx,{},(x,y)=>({x:x*42,y:y*42}),()=>true,(_,x)=>x!==2);
draw();assert.deepEqual(marks.map(x=>x[0]),[45,129],"only exact visible live landing/cloud cells");assert(render.includes("r481DrawSpeciesWarnings();r480DrawSpeciesWarnings();host.enemies.forEach(drawEnemy)"));
console.log("R481 three new real species, generated roster, leap/collision, health loss, cloud latch, art PASS",{counts,frames,standardKinds:distinct.size});
