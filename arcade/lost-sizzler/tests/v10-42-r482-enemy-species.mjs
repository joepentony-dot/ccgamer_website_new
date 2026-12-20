import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console,performance};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","ai.js","v10-42-r94-enemy-identity.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGAI:AI,CCG_CONFIG:C,CCGSystems:SYS,CCGProgression:PGR,CCGDungeonEnemyIdentity:I}=box.window;
const expected={cofferMimic:[4,5,8,14],boneHound:[5,7,10,13,15],shellbackBeetle:[6,9,11,12,15]},hp={cofferMimic:5,boneHound:4,shellbackBeetle:6},counts={cofferMimic:0,boneHound:0,shellbackBeetle:0},distinct=new Set();
for(let floor=1;floor<=15;floor++)for(let seed=0;seed<2;seed++){
 const run=PGR.makeRun({seed:"R482-species-"+seed,difficulty:"ARCADE"});run.floor=floor;
 const w=W.generate(PGR.floorSeed(run));w.floor=floor;const h=W.createHostState(w);
 for(const e of h.enemies.filter(e=>/^e\d+$/.test(e.id)))distinct.add(e.kind);
 for(const kind of Object.keys(expected)){
  const rows=h.enemies.filter(e=>e.kind===kind);assert.equal(rows.length>0,expected[kind].includes(floor),kind+" F"+floor);
  for(const e of rows){assert.match(e.id,/^e\d+$/);assert.equal(e.hp,hp[kind]);assert.equal(e.maxHp,hp[kind]);assert.equal(e.follower,undefined);counts[kind]++}
 }
 SYS.decorate(w,h,run);
 for(const kind of Object.keys(expected))if(expected[kind].includes(floor)){
  const rows=h.enemies.filter(e=>e.kind===kind&&e.alive&&/^e\d+$/.test(e.id));assert(rows.length>0,"real decorated floor retains "+kind);
  assert(rows.every(e=>!SYS.inSanctuary(w,e.x,e.y)));
  if(kind==="cofferMimic")assert(rows.every(e=>!h.chests.some(ch=>ch.active&&ch.x===e.x&&ch.y===e.y)),"not actual loot chests");
 }
}
for(const k of ["cofferMimic","boneHound","shellbackBeetle"])assert(distinct.has(k));
assert(distinct.size>=24,"Previously generated roster retained");
const make=(kind,extra={})=>({id:"e1",kind,alive:true,x:8,y:8,hp:hp[kind],maxHp:hp[kind],aiState:"idle",facing:{x:1,y:0},attackCooldown:0,chargeCooldown:9999,moveCooldown:0,healCooldown:9999,flash:0,...extra});
const player=(x,y,id="P1",extra={})=>({x,y,id,health:8,maxHealth:8,torchMs:0,dir:{x:1,y:0},...extra});
function fixture(kind,extra={}){
 const map=Array.from({length:C.worldHeight},(_,y)=>Array.from({length:C.worldWidth},(_,x)=>x>=2&&x<=15&&y>=2&&y<=15?0:1));
 const w={map,rooms:[{id:0,x:2,y:2,w:13,h:13}],graph:[[]],sanctuaryRooms:[]};
 const e=make(kind,extra),h={enemies:[e],doors:[],blockingDecor:[],enteredRoomIds:[0],items:[],revision:0,worldRef:w};
 const hits=[],shots=[],notices=[],hooks={melee:(actor,p,n)=>hits.push([p.id,n]),shoot:s=>shots.push(s),notice:t=>notices.push(t)};
 const tick=(ps,dt)=>AI.stepEnemies(h,map,ps,dt,hooks,w);
 return {e,h,w,hits,shots,notices,tick};
}
const json=x=>JSON.parse(JSON.stringify(x));
{
 const f=fixture("cofferMimic"),p=player(13,8);f.tick([p],4000);assert.deepEqual([f.e.x,f.e.y],[8,8]);assert.equal(f.e.r482WakeMs,undefined);
 p.x=10;f.tick([p],1);assert.equal(f.e.r482WakeMs,1100);assert.equal(f.e.r482MimicAwake,undefined);assert.equal(f.hits.length,0);
 f.tick([p],1099);assert.equal(f.e.r482MimicAwake,undefined);f.tick([p],1);assert.equal(f.e.r482MimicAwake,true);assert.equal(f.hits.length,0);
 f.tick([p],251);assert.equal(f.e.r482WindupMs,1250);assert.deepEqual(json(f.e.r482Cells),[{x:10,y:8}]);
 Object.assign(f.e,json(f.e));f.tick([p],1249);assert.equal(f.hits.length,0);f.tick([p],1);assert.deepEqual(f.hits,[["P1",2]]);assert.equal(f.e.r482Cells,null);
}
{
 const f=fixture("cofferMimic",{r482MimicAwake:true}),p=player(10,8);f.tick([p],1);p.y=9;f.tick([p],1250);assert.equal(f.hits.length,0,"dodge fixed target");
}
{
 const f=fixture("cofferMimic",{r482MimicAwake:true}),p=player(10,8);f.tick([p],1);f.h.doors.push({x:9,y:8,locked:true,open:false});f.tick([p],1250);assert.equal(f.hits.length,0,"cannot bite behind a new door");
}
{
 const f=fixture("cofferMimic"),p=player(14,8);f.e.hitStunMs=250;f.tick([p],251);assert.equal(f.e.r482MimicAwake,true,"being struck wakes mimic rather than damaging player instantly");assert.equal(f.hits.length,0);
}
{
 const f=fixture("cofferMimic"),p=player(10,8);f.h.blockingDecor.push({x:9,y:8});f.tick([p],1);assert.equal(f.e.r482WakeMs,undefined,"cannot sense through solid scenery");
}
{
 const f=fixture("boneHound"),healthy=player(9,8),wounded=player(8,12,"P2",{health:3});
 f.tick([healthy,wounded],1);assert.equal(f.e.r482ScentTarget,"P2");assert.deepEqual([f.e.x,f.e.y],[8,9]);assert.equal(f.hits.length,0);assert.equal(f.notices.length,1);
 f.tick([healthy,wounded],480);assert.deepEqual([f.e.x,f.e.y],[8,10]);assert.equal(f.notices.length,1,"scent notice not repeated");
 wounded.health=8;f.tick([healthy,wounded],480);assert.equal(f.e.r482ScentTarget,null,"healed adventurer loses scent priority");
}
{
 const f=fixture("boneHound"),healthy=player(9,8),hidden=player(8,12,"P2",{health:2,r315SmokeMs:8000});
 f.tick([healthy,hidden],1);assert.equal(f.e.r482ScentTarget,null);assert.equal(f.e.r482WindupMs,950);assert.deepEqual(json(f.e.r482Cells),[{x:9,y:8}]);healthy.y=9;f.tick([healthy,hidden],950);assert.equal(f.hits.length,0);
}
{
 const f=fixture("boneHound"),p=player(9,8);f.tick([p],1);f.tick([p],949);assert.equal(f.hits.length,0);f.tick([p],1);assert.deepEqual(f.hits,[["P1",1]]);
}
for(const open of [true,false]){
 const f=fixture("boneHound"),p=player(11,8,"P2",{health:3});
 f.w.rooms=[{id:0,x:2,y:2,w:6,h:13},{id:1,x:10,y:2,w:5,h:13}];f.w.graph=[[1],[0]];f.h.enteredRoomIds=[0,1];
 for(let y=2;y<=15;y++)if(y!==8)f.w.map[y][9]=1;
 f.h.doors.push({x:9,y:8,locked:!open,open});f.tick([p],1);
 if(open){assert.equal(f.e.r482ScentTarget,"P2");assert.deepEqual([f.e.x,f.e.y],[9,8],"bounded path uses genuinely open passage")}
 else {assert.equal(f.e.r482ScentTarget,null,"closed room cannot be scented through a wall");assert.notEqual(f.e.x,9)}
}
{
 const f=fixture("boneHound"),p=player(9,8);f.tick([p],1);f.e.hitStunMs=150;f.tick([p],950);assert.equal(f.hits.length,0);assert.equal(f.e.r482WindupMs,0);
}
{
 const f=fixture("shellbackBeetle"),p=player(12,8);f.tick([p],1);assert.equal(f.e.r482WindupMs,1200);assert.equal(f.e.r482ShellOpenMs,2700);assert.equal(f.e.r482Cells.length,5);
 p.y=9;f.tick([p],1199);assert.equal(f.shots.length,0);f.tick([p],1);
 assert.equal(f.shots.length,1);assert.deepEqual([f.shots[0].dx,f.shots[0].dy,f.shots[0].ttl,f.shots[0].power],[1,0,5,2]);
 assert.equal(f.e.r482ShellOpenMs,1500);assert.equal(f.e.r482Cells,null);f.tick([p],1500);assert.equal(f.e.r482ShellOpenMs,0);assert.equal(f.shots.length,1);
}
{
 const f=fixture("shellbackBeetle"),p=player(12,8);f.tick([p],1);f.h.doors.push({x:10,y:8,locked:true,open:false});f.tick([p],1200);
 assert.equal(f.shots.length,1);assert.equal(f.shots[0].ttl,1,"shot cannot exceed remaining original safe prefix");
}
{
 const f=fixture("shellbackBeetle"),p=player(12,8);f.tick([p],1);f.h.hazardRooms=[{cells:[{x:9,y:8}]}];f.tick([p],1200);assert.equal(f.shots.length,0);
}
{
 const f=fixture("shellbackBeetle"),p=player(12,8);f.tick([p],1);f.e.hitStunMs=100;f.tick([p],1200);assert.equal(f.shots.length,0);assert.equal(f.e.r482WindupMs,0);assert(f.e.r482ShellOpenMs>=1500);
}
for(const kind of Object.keys(expected)){
 const f=fixture(kind,{r482MimicAwake:true}),p=player(9,8);f.tick([p],1);f.w.sanctuaryRooms=[0];f.tick([p],1600);assert.equal(f.hits.length,0);assert.equal(f.shots.length,0);
 const special=fixture(kind,{follower:{name:"Authored",kind}});special.tick([p],1);assert.equal(special.e.r482WindupMs,undefined);assert.equal(special.e.r482WakeMs,undefined);
}
const src=read("game-local-runtime.js"),a=src.indexOf("const r302ImpactOrigins="),b=src.indexOf("function r290FurnitureBurst(",a);
const api=new Function(src.slice(a,b)+`
 const p1={x:6,y:5},host={revision:0,enemies:[]},C={enemy:{hitStunMs:1000}},S={sfx(){}},P={cyan:"cyan",blue:"blue",orange:"orange",white:"white"};
 const isDeathStalkerEnemy=()=>false,elementalDamage=(e,p)=>p,ring=()=>{},floatText=()=>{},burst=()=>{},knockEnemyAway=()=>{};
 return {impact:r302PlayerImpact,damage:damageEnemy,shell:r482ShellPower};
`)();
for(const [element,origin,open,expectedLoss] of [["energy",{x:1,y:0},0,2],["shock",{x:-1,y:0},0,2],["energy",{x:1,y:0},1500,4],["physical",{x:1,y:0},0,4],["fire",{x:1,y:0},0,4],["energy",null,0,4],["energy",{x:NaN,y:0},0,4]]){
 const e=make("shellbackBeetle",{hp:20,maxHp:20,armor:0,r482ShellOpenMs:open});
 if(origin)api.impact(e,4,element,{x:6,y:5},origin);else api.damage(e,4,element);
 assert.equal(e.hp,20-expectedLoss,element+" "+open+" "+JSON.stringify(origin));
}
const e=make("shellbackBeetle",{hp:20,maxHp:20,armor:0});api.impact(e,1,"energy",{x:6,y:5},{x:1,y:0});assert.equal(e.hp,19,"never invulnerable");
for(const flag of ["follower","guardian","keyGuardian","exitWarden","sigilDefender","champion","championName","ccgBoss","deathStalker","voidStalker","bridgeThief","timedHunter","arenaId","r115Trial","r115TrialTarget","treasureGoblin"])assert.equal(api.shell({...e,[flag]:true},4,"energy",{x:1,y:0}),4);
const render=read("game-render.js"),art=render.slice(render.indexOf("const r322EnemyPalettes="),render.indexOf("function drawPunyEnemySprite(")),sprites=new Function(art+"return {cell:r322EnemyCell,kind:r329EnemyArtKind}")();
assert.equal(sprites.kind({kind:"cofferMimic"}),"cofferMimicDormant");assert.equal(sprites.kind({kind:"cofferMimic",r482WakeMs:200}),"cofferMimic");assert.equal(sprites.kind({kind:"cofferMimic",r482MimicAwake:true}),"cofferMimic");assert.equal(sprites.kind({kind:"shellbackBeetle",r482ShellOpenMs:300}),"shellbackOpen");assert.equal(sprites.kind({kind:"shellbackBeetle"}),"shellbackBeetle");
let frames=0;const sig=new Set();for(const kind of ["cofferMimic","cofferMimicDormant","boneHound","shellbackBeetle","shellbackOpen"]){
 const idle=sprites.cell(kind,0,"idle",0),attack=sprites.cell(kind,0,"attack",2),death=sprites.cell(kind,0,"death",3);
 sig.add(String(idle.pixels));assert.notEqual(String(idle.pixels),String(attack.pixels));assert.notEqual(String(idle.pixels),String(death.pixels));
 for(let row=0;row<8;row++)for(const state of ["idle","move","attack","hurt","death"])for(let frame=0;frame<4;frame++){
  const c=sprites.cell(kind,row,state,frame);assert.equal(c.pixels.length,840);assert(c.pixels.some(x=>x>0));assert(c.pixels.every(x=>x<c.colours.length));frames++;
 }
}
assert.equal(sig.size,5);assert.equal(frames,800);assert.equal(I.label({kind:"cofferMimic"}),"Coffer Mimic");assert.equal(I.label({kind:"boneHound"}),"Bone Hound");assert.equal(I.label({kind:"shellbackBeetle"}),"Shellback Beetle");
const warn=render.slice(render.indexOf("function r482DrawSpeciesWarnings("),render.indexOf("function r481DrawSpeciesWarnings("));
const marks=[],ctx={save(){},restore(){},fillRect(){},strokeRect(...args){marks.push(args)},beginPath(){},moveTo(){},lineTo(){},stroke(){}};
const actors=[{alive:true,kind:"cofferMimic",x:1,y:1,r482WakeMs:800,r482WakeDuration:1100},{alive:true,kind:"shellbackBeetle",r482WindupMs:600,r482WindupDuration:1200,r482Dir:{x:1,y:0},r482Cells:[{x:2,y:1},{x:3,y:1}]},{alive:false,kind:"boneHound",r482WindupMs:500,r482Cells:[{x:4,y:1}]}];
const draw=new Function("C","host","ctx","focus","ws","tileInRenderView","visibleTo",warn+"return r482DrawSpeciesWarnings")({tile:42},{enemies:actors},ctx,{},(x,y)=>({x:x*42,y:y*42}),()=>true,(_,x)=>x!==2);
draw();assert.deepEqual(marks.map(x=>x[0]),[45,129]);assert(render.includes("r482DrawSpeciesWarnings();r481DrawSpeciesWarnings();r480DrawSpeciesWarnings();host.enemies.forEach(drawEnemy)"));
console.log("R482 three real standard species, wake, scent path, shell damage, fixed projectile, original art PASS",{counts,frames,standardKinds:distinct.size});
