import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console,performance};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","ai.js","v10-42-r94-enemy-identity.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGAI:AI,CCG_CONFIG:C,CCGSystems:SYS,CCGProgression:PGR,CCGDungeonEnemyIdentity:I}=box.window;
const expected={carrionRat:[3,6,8,12,14],stormIdol:[7,10,13,15],copperScorpion:[4,9,11,12,15]},hp={carrionRat:4,stormIdol:7,copperScorpion:5},counts={carrionRat:0,stormIdol:0,copperScorpion:0},distinct=new Set();
const old=["ambusher","berserker","bloodLeech","bombardier","caveToad","charger","cook","firebreather","ghost","graveMoth","guard","hexMage","hunter","knight","ranger","root","scout","skeleton","spider","sporecap","stoneGolem","cofferMimic","boneHound","shellbackBeetle"];
for(let floor=1;floor<=15;floor++)for(let seed=0;seed<3;seed++){
 const run=PGR.makeRun({seed:"R483-roster-"+seed,difficulty:"ARCADE"});run.floor=floor;
 const w=W.generate(PGR.floorSeed(run));w.floor=floor;const h=W.createHostState(w);
 const base=h.enemies.filter(e=>/^e\d+$/.test(e.id));assert(base.length<=C.dungeon.standardEnemyTarget);
 for(const e of base)distinct.add(e.kind);
 for(const kind of Object.keys(expected)){
  const rows=base.filter(e=>e.kind===kind);assert.equal(rows.length>0,expected[kind].includes(floor),kind+" F"+floor);
  for(const e of rows){assert.equal(e.hp,hp[kind]);assert.equal(e.maxHp,hp[kind]);assert.equal(e.follower,undefined);counts[kind]++}
 }
 SYS.decorate(w,h,run);
 for(const kind of Object.keys(expected))if(expected[kind].includes(floor)){
  const rows=h.enemies.filter(e=>e.kind===kind&&e.alive&&/^e\d+$/.test(e.id));assert(rows.length>0,"decorated floor retains "+kind);
  assert(rows.every(e=>!SYS.inSanctuary(w,e.x,e.y)));
 }
}
for(const k of [...old,...Object.keys(expected)])assert(distinct.has(k),"R483 roster must retain "+k);
const player=(x,y,id="P1")=>({x,y,id,health:8,maxHealth:8,torchMs:0,dir:{x:1,y:0}});
const make=(kind,extra={})=>({id:"e1",kind,alive:true,x:8,y:8,hp:hp[kind],maxHp:hp[kind],aiState:"idle",facing:{x:1,y:0},attackCooldown:0,chargeCooldown:9999,moveCooldown:0,healCooldown:9999,flash:0,...extra});
const corpse=(extra={})=>({id:"e9",kind:"hunter",x:9,y:8,alive:false,hp:0,maxHp:5,...extra});
function fixture(kind,extra={}){
 const map=Array.from({length:C.worldHeight},(_,y)=>Array.from({length:C.worldWidth},(_,x)=>x>=2&&x<=15&&y>=2&&y<=15?0:1));
 const w={map,rooms:[{id:0,x:2,y:2,w:13,h:13}],graph:[[]],sanctuaryRooms:[]};
 const e=make(kind,extra),h={enemies:[e],doors:[],blockingDecor:[],enteredRoomIds:[0],items:[],revision:0,worldRef:w};
 const hits=[],notices=[],hooks={melee:(actor,p,n)=>hits.push([p.id,n]),notice:t=>notices.push(t)};
 const tick=(ps,dt)=>AI.stepEnemies(h,map,ps,dt,hooks,w);
 return {e,h,w,hits,notices,tick};
}
const json=x=>JSON.parse(JSON.stringify(x));
{
 const f=fixture("carrionRat",{hp:1}),c=corpse(),p=player(8,9);f.h.enemies.push(c);f.h.items.push({id:"loot1",x:9,y:8,active:true});
 f.tick([p],1);assert.equal(f.e.r483FeedId,"e9");assert.equal(f.e.r483WindupMs,1500);assert.equal(f.e.hp,1);assert.deepEqual(json(f.e.r483Cells),[{x:9,y:8}]);
 f.tick([p],1499);assert.equal(f.e.hp,1);f.tick([p],1);assert.equal(f.e.hp,3);assert.equal(f.e.r483Fed,true);assert.equal(c.r483FedOn,true);assert.equal(c.alive,false);assert.equal(f.h.items[0].active,true);assert.deepEqual(f.hits,[]);
 f.e.hp=1;f.h.enemies.push(corpse({id:"e10",x:7}));f.e.attackCooldown=0;f.tick([p],1);assert.equal(f.e.r483FeedId,null);assert.equal(f.e.r483WindupMs,900);
 f.tick([p],900);assert.deepEqual(f.hits,[["P1",1]]);
}
{
 const f=fixture("carrionRat",{hp:1}),c=corpse(),p=player(8,10);
 const other=make("carrionRat",{id:"e2",x:10,y:8,hp:1});f.h.enemies.push(c,other);
 f.tick([p],1);assert.equal(f.e.r483FeedId,"e9");assert.equal(other.r483FeedId,"e9");
 f.tick([p],1500);assert.equal(f.e.hp+other.hp,4,"one corpse may heal only one rat");assert.equal(c.r483FedOn,true);
}
for(const invalid of [{alive:true,hp:1},{kind:"skeleton"},{follower:{kind:"hunter"}},{r483FedOn:true},{r115TrialTarget:true}]){
 const f=fixture("carrionRat",{hp:1});f.h.enemies.push(corpse(invalid));f.tick([player(8,10)],1);assert(!f.e.r483FeedId);
}
for(const interruption of ["stun","moved","blocked","sanctuary"]){
 const f=fixture("carrionRat",{hp:1}),c=corpse(),p=player(8,10);f.h.enemies.push(c);f.tick([p],1);
 if(interruption==="stun")f.e.hitStunMs=150;else if(interruption==="moved")f.e.y=9;else if(interruption==="blocked")f.h.doors.push({x:9,y:8,locked:true});else f.w.sanctuaryRooms=[0];
 f.tick([p],1500);assert.equal(f.e.hp,1,interruption);assert(!c.r483FedOn);
}
{
 const f=fixture("stormIdol"),p=player(11,8),q=player(8,6,"P2"),safe=player(9,9,"P3");
 f.tick([safe],1); // no target on a lane, so wait
 assert.equal(f.e.r483WindupMs,undefined);
 f.tick([p,q,safe],1);assert.equal(f.e.r483WindupMs,1650);assert.equal(f.e.r483Cells.length,12);assert.deepEqual([f.e.x,f.e.y],[8,8]);
 f.tick([p,q,safe],1649);assert.equal(f.hits.length,0);f.tick([p,q,safe],1);assert.deepEqual(f.hits,[["P1",2],["P2",2]]);
 f.tick([p,q,safe],1000);assert.equal(f.hits.length,2);assert.deepEqual([f.e.x,f.e.y],[8,8]);
}
{
 const f=fixture("stormIdol"),p=player(11,8),q=player(8,11,"P2");f.tick([p],1);
 f.h.blockingDecor.push({x:9,y:8});f.h.hazardRooms=[{cells:[{x:8,y:9}]}];f.tick([p,q],1650);assert.equal(f.hits.length,0,"blocked and hazardous lanes truncate");
}
{
 const f=fixture("stormIdol"),p=player(11,8);f.h.doors.push({x:9,y:8,open:false,locked:true});f.tick([p],1);assert(!f.e.r483WindupMs);
}
{
 const f=fixture("copperScorpion"),p=player(10,8);f.tick([p],1);assert.equal(f.e.r483WindupMs,1150);assert.deepEqual(json(f.e.r483Cells),[{x:9,y:8},{x:10,y:8}]);
 f.tick([p],1149);assert.equal(f.hits.length,0);f.tick([p],1);assert.deepEqual(f.hits,[["P1",2]]);assert.deepEqual([f.e.x,f.e.y],[7,8]);
}
for(const obstacle of ["player","door","hazard","furniture","enemy"]){
 const f=fixture("copperScorpion"),p=player(10,8);f.tick([p],1);
 let ps=[p];if(obstacle==="player")ps.push(player(7,8,"P2"));if(obstacle==="door")f.h.doors.push({x:7,y:8,open:false,locked:true});if(obstacle==="hazard")f.h.hazardRooms=[{cells:[{x:7,y:8}]}];if(obstacle==="furniture")f.h.blockingDecor.push({x:7,y:8});if(obstacle==="enemy")f.h.enemies.push(make("stormIdol",{id:"e2",x:7,y:8,attackCooldown:9999}));
 f.tick(ps,1150);assert.deepEqual([f.e.x,f.e.y],[8,8],obstacle);
}
{
 const f=fixture("copperScorpion"),p=player(10,8);f.tick([p],1);p.y=9;f.tick([p],1150);assert.equal(f.hits.length,0);assert.deepEqual([f.e.x,f.e.y],[7,8]);
}
{
 const f=fixture("copperScorpion"),p=player(10,8);f.tick([p],1);f.h.doors.push({x:9,y:8,open:false,locked:true});f.tick([p],1150);assert.equal(f.hits.length,0);
}
for(const k of Object.keys(expected)){
 const f=fixture(k),p=player(9,8);f.tick([p],1);assert(f.e.r483WindupMs>0);f.e.hitStunMs=100;f.tick([p],1650);assert.equal(f.hits.length,0);assert.equal(f.e.r483WindupMs,0);
 const g=fixture(k),q=player(9,8);g.tick([q],1);g.w.sanctuaryRooms=[0];g.tick([q],1650);assert.equal(g.hits.length,0);
 for(const flag of ["follower","guardian","exitWarden","r115TrialTarget"]){const h=fixture(k,{[flag]:true});h.tick([p],1);assert(!h.e.r483WindupMs,flag)}
}
const render=read("game-render.js"),art=render.slice(render.indexOf("const r322EnemyPalettes="),render.indexOf("function drawPunyEnemySprite(")),sprites=new Function(art+"return {cell:r322EnemyCell,kind:r329EnemyArtKind}")();
let frames=0;const ids=new Set();
for(const [k,label] of [["carrionRat","Carrion Rat"],["stormIdol","Storm Idol"],["copperScorpion","Copper Scorpion"]]){
 assert.equal(I.label({kind:k}),label);assert.equal(sprites.kind({kind:k}),k);ids.add(String(sprites.cell(k,0,"idle",0).pixels));
 for(let row=0;row<8;row++)for(const state of ["idle","move","attack","hurt","death"])for(let f=0;f<4;f++){const c=sprites.cell(k,row,state,f);assert.equal(c.pixels.length,840);assert(c.pixels.some(n=>n>0));assert(c.pixels.every(n=>n<c.colours.length));frames++}
}
assert.equal(ids.size,3);assert.equal(frames,480);
const warn=render.slice(render.indexOf("function r483DrawSpeciesWarnings("),render.indexOf("function r482DrawSpeciesWarnings("));
const marks=[],ctx={save(){},restore(){},fillRect(){},strokeRect(...args){marks.push(args)},beginPath(){},moveTo(){},lineTo(){},stroke(){}};
const actors=[{alive:true,kind:"carrionRat",r483FeedId:"e9",r483WindupMs:700,r483Cells:[{x:1,y:1}]},{alive:true,kind:"stormIdol",r483WindupMs:800,r483Cells:[{x:2,y:1},{x:3,y:1}]},{alive:false,kind:"copperScorpion",r483WindupMs:500,r483Cells:[{x:4,y:1}]}];
new Function("C","host","ctx","focus","ws","tileInRenderView","visibleTo",warn+"return r483DrawSpeciesWarnings")({tile:42},{enemies:actors},ctx,{},(x,y)=>({x:x*42,y:y*42}),()=>true,(_,x)=>x!==2)();
assert.deepEqual(marks.map(a=>a[0]),[45,129]);assert(render.includes("r483DrawSpeciesWarnings();r482DrawSpeciesWarnings();"));
console.log("R483 three integrated enemies: corpse recovery, fixed lightning cross, sting retreat, original art PASS",{counts,frames,standardKinds:distinct.size});
