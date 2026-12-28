import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console,performance};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","ai.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGAI:AI,CCG_CONFIG:C,CCGSystems:SYS,CCGProgression:PGR}=box.window;
assert.equal(typeof SYS.r492PrepareBellkeeper,"function");
let placements=0;
for(const floor of [8,11,14])for(let seed=0;seed<5;seed++){
 const run=PGR.makeRun({seed:"R492-BELL-"+seed,difficulty:"ARCADE"});run.floor=floor;
 const w=W.generate(PGR.floorSeed(run));w.floor=floor;const h=W.createHostState(w);
 SYS.decorate(w,h,run);W.reconcileSolidFurniture(w,h);W.placeWoodenObjectives(w,h);SYS.prepareSanctuaryPads(w,h);SYS.prepareSanctuaryResident(w,h,run);
 const prior=h.enemies.slice(),objective=JSON.stringify(h.objective),doors=JSON.stringify(h.doors);
 const e=SYS.r492PrepareBellkeeper(w,h,run);if(!e)continue;placements++;
 assert.equal(h.enemies.length,prior.length+1);assert(prior.every((v,i)=>h.enemies[i]===v));assert.equal(JSON.stringify(h.objective),objective);assert.equal(JSON.stringify(h.doors),doors);
 assert.equal(e.championName,"Iron Bellkeeper");assert.equal(e.r492BellRoom,W.roomAt(w,e.x,e.y));const room=w.rooms[e.r492BellRoom];assert(!room.optional&&!room.dangerous&&!room.sanctuary&&room.depth>2);assert(!(h.switches||[]).concat(h.shrines||[]).some(q=>q.active!==false&&(q.roomId??W.roomAt(w,q.x,q.y))===room.id));assert(!SYS.inSanctuary(w,e.x,e.y));assert(!SYS.lootForbiddenCells(h).has(e.x+","+e.y));
 for(const other of [...prior,...h.items,...h.chests,...h.doors,...h.blockingDecor,...h.switches,...h.shops])assert(other.x!==e.x||other.y!==e.y);
 assert.equal(SYS.r492PrepareBellkeeper(w,h,run),null);const xy=[e.x,e.y];AI.stageUnenteredEnemies(h,w);assert.deepEqual([e.x,e.y],xy);
}
assert(placements>=3,"Expected multiple natural eligible rooms, got "+placements);
function fixture(){
 const map=Array.from({length:C.worldHeight},(_,y)=>Array.from({length:C.worldWidth},(_,x)=>x>=2&&x<=15&&y>=2&&y<=15?0:1));
 const w={map,rooms:[{id:0,x:2,y:2,w:13,h:13}],graph:[[]],sanctuaryRooms:[],start:{x:4,y:4}};
 const e={id:"r492-bellkeeper-f8",kind:"knight",champion:true,r492Bellkeeper:true,r492BellRoom:0,alive:true,x:8,y:8,hp:20,maxHp:20,aiState:"idle",facing:{x:0,y:1},attackCooldown:0,moveCooldown:0,chargeCooldown:999999};
 const h={enemies:[e],doors:[],blockingDecor:[],enteredRoomIds:[0],items:[],revision:0,worldRef:w};
 const hits=[],notices=[],hooks={melee:(actor,p,n)=>hits.push([p.id,n]),notice:t=>notices.push(t)};
 const tick=(ps,dt)=>AI.stepEnemies(h,map,ps,dt,hooks,w);
 return {e,h,w,hits,notices,tick};
}
const p=(x,y,id="P1")=>({x,y,id,health:8,maxHealth:8});
{
 const f=fixture(),a=p(10,8),b=p(8,10,"P2");f.tick([a,b],1);assert.equal(f.e.r484WindupMs,1800);assert.equal(f.e.r492BellPattern,"cardinal");assert.equal(f.e.r484Cells.length,12);assert.equal(f.hits.length,0);
 a.y=9;f.tick([a,b],1799);assert.equal(f.hits.length,0);f.tick([a,b],1);assert.deepEqual(f.hits,[["P2",2]]);assert.deepEqual([f.e.x,f.e.y],[8,8]);assert.equal(f.e.r484Cells,null);
 f.e.attackCooldown=0;a.x=10;a.y=10;b.health=0;f.tick([a,b],1);assert.equal(f.e.r492BellPattern,"diagonal");f.tick([a,b],1800);assert.deepEqual(f.hits,[["P2",2],["P1",2]]);
}
for(const block of ["stun","door","furniture","hazard","sanctuary","moved","dead"]){
 const f=fixture(),a=p(10,8);f.tick([a],1);
 if(block==="stun")f.e.hitStunMs=200;
 if(block==="door")f.h.doors.push({x:9,y:8,locked:true,open:false});
 if(block==="furniture")f.h.blockingDecor.push({x:9,y:8});
 if(block==="hazard")f.h.hazardRooms=[{cells:[{x:10,y:8}]}];
 if(block==="sanctuary")f.w.sanctuaryRooms=[0];
 if(block==="moved")f.e.x=7;
 if(block==="dead")a.health=0;
 f.tick([a],1800);assert.equal(f.hits.length,0,block);
}
for(const key of ["tutorial","tutorialSandbox","daily","weekly","specialMode"]){const f=fixture();f.h.enemies=[];assert.equal(SYS.r492PrepareBellkeeper(f.w,f.h,{floor:8,[key]:true}),null)}
const core=read("game-core.js"),render=read("game-render.js"),runtime=read("game-local-runtime.js");
assert(core.includes("SYS.r490RepairDoorwayPickups(world,host);\n  SYS.r492PrepareBellkeeper(world,host,run);"));
assert(render.includes("!r492DrawBellkeeper(e,cx,cy)&&!drawGrotesqueBossSprite"));
assert(runtime.includes('r434PlaceGuaranteedLoot(e,attacker||p1,{id:"r492-bellkeeper-cache-"+e.id'));
const i=render.indexOf("function r492DrawBellkeeper("),j=render.indexOf("function drawEnemy(",i);let saves=0,restores=0,rects=0;
const draw=new Function("C","ctx",render.slice(i,j)+"return r492DrawBellkeeper")({tile:40},{save(){saves++},restore(){restores++},fillRect(){rects++}});
assert.equal(draw({r492Bellkeeper:false},20,20),false);assert(draw({r492Bellkeeper:true,facing:{x:1},r484WindupMs:1500},20,20));assert.equal(saves,restores);assert(rects>15);
// Execute the real damage owner with minimal renderer/progression adapters;
// verify rooted interruption and the exactly-once canonical loot transaction.
const damageSource=runtime.slice(runtime.indexOf("function damageEnemy("),runtime.indexOf("function r290FurnitureBurst("));
const damageOwner=new Function("window",`
 const p1={id:"P1"},host={revision:0},run={floor:8,stats:{kills:0,champions:0}},P={},SYS={updateObjective(){}},world={},explored=new Map(),stats={},r302ImpactOrigins=new Map(),C={enemy:{hitStunMs:1000}};
 let score=0,knocks=0,rewards=[],notices=[],xp=0;
 const r302ShieldBlock=()=>false,isDeathStalkerEnemy=()=>false,r482ShellPower=(e,p)=>p,elementalDamage=(e,p)=>p,knockEnemyAway=()=>knocks++,recordEnemyDefeat=()=>{},S={sfx(){}},burst=()=>{},ring=()=>{},floatText=()=>{},awardXP=(p,n)=>xp+=n,onFX=()=>{},updateQuests=()=>{},showToast=(title)=>notices.push(title);
 const PGR={lootForChest:()=>({kind:"artefact",name:"Bellkeeper Prize"}),roomCompletion:()=>0};
 const r434PlaceGuaranteedLoot=(origin,player,item)=>{rewards.push(item);return true};
 `+damageSource+`
 const e={id:"r492-bellkeeper-f8",kind:"knight",champion:true,r492Bellkeeper:true,alive:true,hp:3,maxHp:3,armor:1};
 damageEnemy(e,2,"shock",p1);const afterHit={hp:e.hp,armor:e.armor,stun:e.hitStunMs};
 damageEnemy(e,4,"shock",p1);damageEnemy(e,4,"shock",p1);
 return {afterHit,knocks,rewards,notices,kills:run.stats.kills,champions:run.stats.champions,score,xp};
 ` )({});
assert.deepEqual(damageOwner.afterHit,{hp:2,armor:0,stun:1000});assert.equal(damageOwner.knocks,0);
assert.equal(damageOwner.kills,1);assert.equal(damageOwner.champions,1);assert.equal(damageOwner.rewards.length,1);assert.equal(damageOwner.rewards[0].id,"r492-bellkeeper-cache-r492-bellkeeper-f8");assert.equal(damageOwner.score,300);assert.equal(damageOwner.xp,100);
console.log("R492 Iron Bellkeeper placement, fixed warning, safe interrupt, sprite and canonical reward integration PASS",{placements,fixtures:15});
