import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console,performance};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","ai.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGAI:AI,CCG_CONFIG:C,CCGSystems:SYS,CCGProgression:PGR}=box.window;
assert.equal(typeof SYS.r492PrepareDuelist,"function");
let placements=0;
for(const floor of [6,9,12])for(let seed=0;seed<5;seed++){
 const run=PGR.makeRun({seed:"R492-DUEL-"+seed,difficulty:"ARCADE"});run.floor=floor;
 const w=W.generate(PGR.floorSeed(run));w.floor=floor;const h=W.createHostState(w);
 SYS.decorate(w,h,run);W.reconcileSolidFurniture(w,h);W.placeWoodenObjectives(w,h);SYS.prepareSanctuaryPads(w,h);SYS.prepareSanctuaryResident(w,h,run);
 const prior=h.enemies.slice(),objective=JSON.stringify(h.objective),doors=JSON.stringify(h.doors);
 assert.equal(SYS.r492PrepareBellkeeper(w,h,run),null);
 const e=SYS.r492PrepareDuelist(w,h,run);if(!e)continue;placements++;
 assert.equal(h.enemies.length,prior.length+1);assert(prior.every((v,i)=>h.enemies[i]===v));assert.equal(JSON.stringify(h.objective),objective);assert.equal(JSON.stringify(h.doors),doors);
 assert.equal(e.championName,"Ashen Duelist");assert.equal(e.r492DuelRoom,W.roomAt(w,e.x,e.y));const room=w.rooms[e.r492DuelRoom];assert(!room.optional&&!room.dangerous&&!room.sanctuary&&room.depth>2);assert(!SYS.inSanctuary(w,e.x,e.y));assert(!SYS.lootForbiddenCells(h).has(e.x+","+e.y));
 assert(!(h.switches||[]).concat(h.shrines||[]).some(q=>q.active!==false&&(q.roomId??W.roomAt(w,q.x,q.y))===room.id));
 for(const other of [...prior,...h.items,...h.chests,...h.doors,...h.blockingDecor,...h.switches,...h.shops])assert(other.x!==e.x||other.y!==e.y);
 assert.equal(SYS.r492PrepareDuelist(w,h,run),null);const xy=[e.x,e.y];AI.stageUnenteredEnemies(h,w);assert.deepEqual([e.x,e.y],xy);
}
assert(placements>=3,"Expected multiple eligible placements, got "+placements);
function fixture(){
 const map=Array.from({length:C.worldHeight},(_,y)=>Array.from({length:C.worldWidth},(_,x)=>x>=2&&x<=15&&y>=2&&y<=15?0:1));
 const w={map,rooms:[{id:0,x:2,y:2,w:13,h:13}],graph:[[]],sanctuaryRooms:[],start:{x:4,y:4}};
 const e={id:"r492-ashen-duelist-f6",kind:"knight",champion:true,r492AshenDuelist:true,r492DuelRoom:0,alive:true,x:8,y:8,hp:20,maxHp:20,aiState:"idle",facing:{x:0,y:1},attackCooldown:0,moveCooldown:0,chargeCooldown:999999};
 const h={enemies:[e],doors:[],blockingDecor:[],enteredRoomIds:[0],items:[],revision:0,worldRef:w};
 const hits=[],notices=[],hooks={melee:(actor,p,n)=>hits.push([p.id,n]),notice:t=>notices.push(t)};
 const tick=(ps,dt)=>AI.stepEnemies(h,map,ps,dt,hooks,w);
 return {e,h,w,hits,notices,tick};
}
const p=(x,y,id="P1")=>({x,y,id,health:8,maxHealth:8});
{
 const f=fixture(),a=p(10,8),b=p(11,8,"P2");f.tick([a,b],1);assert.equal(f.e.r484WindupMs,1450);assert.deepEqual(JSON.parse(JSON.stringify(f.e.r484Cells)),[{x:9,y:8},{x:10,y:8},{x:11,y:8}]);assert.equal(f.hits.length,0);
 f.tick([a,b],1449);assert.equal(f.hits.length,0);f.tick([a,b],1);assert.deepEqual(f.hits,[["P1",2]]);assert.deepEqual([f.e.x,f.e.y],[7,8]);assert.equal(f.e.r484Cells,null);
 f.tick([a,b],2199);assert.deepEqual([f.e.x,f.e.y],[7,8]);assert.equal(f.hits.length,1);f.tick([a,b],1);assert.equal(f.e.r484WindupMs,1450);
}
{
 const f=fixture(),a=p(10,8);f.tick([a],1);a.y=9;f.tick([a],1450);assert.equal(f.hits.length,0);assert.deepEqual([f.e.x,f.e.y],[7,8]);
}
for(const block of ["stun","door","furniture","hazard","sanctuary","moved","dead","other enemy"]){
 const f=fixture(),a=p(10,8);f.tick([a],1);
 if(block==="stun")f.e.hitStunMs=200;
 if(block==="door")f.h.doors.push({x:9,y:8,locked:true,open:false});
 if(block==="furniture")f.h.blockingDecor.push({x:9,y:8});
 if(block==="hazard")f.h.hazardRooms=[{cells:[{x:9,y:8}]}];
 if(block==="sanctuary")f.w.sanctuaryRooms=[0];
 if(block==="moved")f.e.x=7;
 if(block==="dead")a.health=0;
 if(block==="other enemy")f.h.enemies.push({id:"other",kind:"guard",x:9,y:8,alive:true,attackCooldown:999999,moveCooldown:999999,chargeCooldown:999999});
 f.tick([a],1450);assert.equal(f.hits.length,0,block);
}
{
 const f=fixture(),a=p(12,10);f.tick([a],1);assert.deepEqual([f.e.x,f.e.y],[9,8]);assert.equal(f.e.r484WindupMs,undefined);
 f.tick([a],100);assert.deepEqual([f.e.x,f.e.y],[9,8]);f.h.hazardRooms=[{cells:[{x:10,y:8},{x:9,y:9}]}];f.tick([a],650);assert.deepEqual([f.e.x,f.e.y],[9,8]);
}
{
 const f=fixture(),a=p(10,8);f.h.blockingDecor.push({x:7,y:8});f.tick([a],1);f.tick([a],1450);assert.deepEqual([f.e.x,f.e.y],[8,8]);
}
for(const key of ["tutorial","tutorialSandbox","daily","weekly","specialMode"]){const f=fixture();f.h.enemies=[];assert.equal(SYS.r492PrepareDuelist(f.w,f.h,{floor:6,[key]:true}),null)}
const core=read("game-core.js"),render=read("game-render.js"),runtime=read("game-local-runtime.js");
assert(core.includes("SYS.r492PrepareBellkeeper(world,host,run);\n  SYS.r492PrepareDuelist(world,host,run);"));
assert(render.includes("!r492DrawDuelist(e,cx,cy)&&!r492DrawBellkeeper"));
const i=render.indexOf("function r492DrawDuelist("),j=render.indexOf("function r492DrawBellkeeper(",i);let saves=0,restores=0,rects=0;
const draw=new Function("C","ctx",render.slice(i,j)+"return r492DrawDuelist")({tile:40},{save(){saves++},restore(){restores++},fillRect(){rects++}});
assert.equal(draw({r492AshenDuelist:false},20,20),false);assert(draw({r492AshenDuelist:true,facing:{x:1},r484WindupMs:1450},20,20));assert.equal(saves,restores);assert(rects>15);
// Draw the actual warning renderer: only saved thrust cells are drawn,
// never the entire room or the player who dodges.
const wa=render.indexOf("function r484DrawSpeciesWarnings("),wb=render.indexOf("function r483DrawSpeciesWarnings(",wa),frames=[];
const warningCtx={save(){},restore(){},fillRect(){},strokeRect(x,y,w,h){frames.push([x,y,w,h])},beginPath(){},moveTo(){},lineTo(){},stroke(){}};
const warningEntity={alive:true,kind:"knight",r492AshenDuelist:true,r484WindupMs:725,r484WindupDuration:1450,r484Cells:[{x:9,y:8},{x:10,y:8}],r484Dir:{x:1,y:0}};
new Function("C","host","ctx","tileInRenderView","visibleTo","focus","ws",render.slice(wa,wb)+"r484DrawSpeciesWarnings();")({tile:40},{enemies:[warningEntity]},warningCtx,()=>true,()=>true,{},(x,y)=>({x:x*40,y:y*40}));
assert.deepEqual(frames,[[363,323,34,34],[403,323,34,34]]);
const damageSource=runtime.slice(runtime.indexOf("function damageEnemy("),runtime.indexOf("function r290FurnitureBurst("));
const damageOwner=new Function("window",`
 const p1={id:"P1"},host={revision:0},run={floor:6,stats:{kills:0,champions:0}},P={},SYS={updateObjective(){}},world={},explored=new Map(),stats={},r302ImpactOrigins=new Map(),C={enemy:{hitStunMs:1000}};
 let score=0,knocks=0,rewards=[],notices=[],xp=0;
 const r302ShieldBlock=()=>false,isDeathStalkerEnemy=()=>false,r482ShellPower=(e,p)=>p,elementalDamage=(e,p)=>p,knockEnemyAway=()=>knocks++,recordEnemyDefeat=()=>{},S={sfx(){}},burst=()=>{},ring=()=>{},floatText=()=>{},awardXP=(p,n)=>xp+=n,onFX=()=>{},updateQuests=()=>{},showToast=(title)=>notices.push(title);
 const PGR={lootForChest:()=>({kind:"artefact",name:"Duelist Prize"}),roomCompletion:()=>0};
 const r434PlaceGuaranteedLoot=(origin,player,item)=>{rewards.push(item);return false};
 `+damageSource+`
 const e={id:"r492-ashen-duelist-f6",kind:"knight",champion:true,r492AshenDuelist:true,alive:true,hp:3,maxHp:3,armor:1};
 damageEnemy(e,2,"ice",p1);const afterHit={hp:e.hp,armor:e.armor,stun:e.hitStunMs};
 damageEnemy(e,4,"ice",p1);damageEnemy(e,4,"ice",p1);
 return {afterHit,knocks,rewards,notices,kills:run.stats.kills,champions:run.stats.champions,score,xp};
 ` )({});
assert.deepEqual(damageOwner.afterHit,{hp:2,armor:0,stun:1000});assert.equal(damageOwner.knocks,0);
assert.equal(damageOwner.kills,1);assert.equal(damageOwner.champions,1);assert.equal(damageOwner.rewards.length,1);assert.equal(damageOwner.rewards[0].id,"r492-duelist-cache-r492-ashen-duelist-f6");assert.equal(damageOwner.score,300);assert.equal(damageOwner.xp,100);
console.log("R492 Ashen Duelist safe placement, pursuit, fixed thrust, recovery, sprite and reward PASS",{placements,fixtures:15});


// Room-bound co-op targeting: an adjacent-room player may be closer than
// a living same-room target. Neither miniboss may become inert or strike
// the out-of-room player; dead players do not qualify as targets.
for(const kind of ["bell","duel"])for(const variant of ["inside","both","outside","deadInside"]){
 const map=Array.from({length:C.worldHeight},(_,y)=>Array.from({length:C.worldWidth},(_,x)=>x>=2&&x<=15&&y>=2&&y<=15?0:1));
 const w={map,rooms:[{id:0,x:2,y:2,w:8,h:13},{id:1,x:10,y:2,w:6,h:13}],graph:[[1],[0]],sanctuaryRooms:[],start:{x:4,y:4}};
 const e={id:"boss",kind:"knight",champion:true,...(kind==="bell"?{r492Bellkeeper:true,r492BellRoom:0}:{r492AshenDuelist:true,r492DuelRoom:0}),alive:true,x:8,y:8,hp:20,maxHp:20,aiState:"idle",facing:{x:0,y:1},attackCooldown:0,moveCooldown:0,chargeCooldown:999999};
 const a={x:5,y:8,id:"inside",health:variant==="deadInside"?0:8,maxHealth:8},b={x:10,y:8,id:"outside",health:8,maxHealth:8};
 const players=variant==="inside"?[a]:variant==="outside"?[b]:[b,a];
 const h={enemies:[e],doors:[],blockingDecor:[],enteredRoomIds:[0,1],items:[],revision:0,worldRef:w};
 const hits=[],hooks={melee:(actor,p)=>hits.push(p.id)};
 assert.equal(W.roomAt(w,e.x,e.y),0);assert.equal(W.roomAt(w,a.x,a.y),0);assert.equal(W.roomAt(w,b.x,b.y),1);
 AI.stepEnemies(h,map,players,1,hooks,w);
 const active=variant==="inside"||variant==="both";
 assert.equal(e.r484WindupMs||0,active?(kind==="bell"?1800:1450):0,kind+" "+variant);
 AI.stepEnemies(h,map,players,1800,hooks,w);
 assert.deepEqual(hits,active?["inside"]:[],kind+" "+variant);
}
