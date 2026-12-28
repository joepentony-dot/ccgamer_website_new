import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console,performance};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","ai.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGAI:AI,CCG_CONFIG:C,CCGSystems:SYS,CCGProgression:PGR}=box.window;
const additions=[[3,"emberback","Emberback"],[6,"glasswing","Glasswing"],[8,"marshal","Chain Marshal"],[11,"oracle","Mire Oracle"],[14,"stormhart","Stormhart"]];
const plans=[...additions,[4,"briar","Briar Matron"],[7,"tide","Tidebreaker"],[13,"reaper","Ivory Reaper"]];
const spawn=SYS.r500PrepareMiniboss;
const sample={};let annexes=0,retained=0;
for(let floor=1;floor<=15;floor++)if(!plans.some(([n])=>n===floor))assert.equal(spawn(null,null,{floor}),null);
for(const [floor,kind,name] of plans){
 let count=0;const addedFight=additions.some(([n])=>n===floor);
 for(let i=0;i<12;i++){
  const run=PGR.makeRun({seed:(addedFight?"R502-":"R500-")+i,difficulty:"ARCADE"});run.floor=floor;
  const w=W.generate(PGR.floorSeed(run));w.floor=floor;const h=W.createHostState(w);
  SYS.decorate(w,h,run);W.reconcileSolidFurniture(w,h);W.placeWoodenObjectives(w,h);
  SYS.prepareSanctuaryPads(w,h);SYS.prepareSanctuaryResident(w,h,run);
  const unchanged=()=>JSON.stringify([h.objective,h.items,h.doors,h.hazardRooms,h.shops,h.floorTrial,h.shrines,h.switches]);
  const prior=unchanged(),enemies=h.enemies.slice();
  for(const flag of ["daily","weekly","specialMode","tutorial","tutorialSandbox"])assert.equal(spawn(w,h,{...run,[flag]:true}),null);
  assert.equal(spawn(w,{...h,trainingFixture:{}},run),null);
  assert.equal(spawn(w,{...h,enemies:[...enemies,{r492Bellkeeper:true}]},run),null);
  assert.equal(spawn({...w,rooms:w.rooms.map(r=>({...r,optional:true}))},h,run),null);
  if(addedFight){
    const veteran=SYS.r492PrepareBellkeeper(w,h,run)||SYS.r492PrepareDuelist(w,h,run);
    if(veteran){
      const old=JSON.stringify([veteran,w.map,w.rooms,h.enemies.length]);
      assert.equal(spawn(w,h,run),null);
      assert.equal(JSON.stringify([veteran,w.map,w.rooms,h.enemies.length]),old);
      retained++;continue;
    }
  }
  const before=w.map.map(row=>row.slice()),roomCount=w.rooms.length,edgeCount=w.edges.length;
  const originalRooms=JSON.stringify(w.rooms),originalEdges=JSON.stringify(w.edges);
  const surveyed=new Set(w.rooms.map(r=>Math.floor(r.x+r.w/2)+","+Math.floor(r.y+r.h/2)));
  const e=spawn(w,h,run);
  assert.equal(JSON.stringify(w.rooms.slice(0,roomCount)),originalRooms);
  assert.equal(JSON.stringify(w.edges.slice(0,edgeCount)),originalEdges);
  assert.equal(PGR.roomCompletion(surveyed,w),1);
  const added=new Set();
  for(let y=0;y<w.map.length;y++)for(let x=0;x<w.map[y].length;x++){
    if(w.map[y][x]===before[y][x])continue;
    assert.equal(before[y][x],1);assert.equal(w.map[y][x],0);
    assert(w.optionalCells.has(x+","+y));added.add(x+","+y);
  }
  if(added.size){
    annexes++;
    assert.equal(added.size,50);
    const room=w.rooms.at(-1),edge=w.edges.at(-1);
    assert.equal(room.id,roomCount);assert.equal(w.rooms.length,roomCount+1);assert.equal(w.edges.length,edgeCount+1);
    assert(room.r500Challenge&&room.optional&&e.r500Room===room.id);
    assert.equal(edge.b,room.id);assert.equal(w.graph[edge.a].at(-1).to,room.id);
    assert.equal(w.graph[room.id][0].to,edge.a);
    const exits=[];
    for(const key of added){
      const [x,y]=key.split(",").map(Number);
      for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])if(before[y+b][x+a]===0)exits.push([x+a,y+b]);
    }
    assert.deepEqual(exits,[[edge.path[0].x,edge.path[0].y]],"no bypass or shortcut");
  }else assert.equal(w.rooms.length,roomCount);
  assert.equal(unchanged(),prior);
  assert(enemies.every((o,i)=>h.enemies[i]===o));
  assert.equal(h.enemies.length,enemies.length+Number(Boolean(e)));
  if(!e)continue;
  if(addedFight)assert.equal(added.size,50,"annex only");
  assert.equal(e.r500Miniboss,kind);assert.equal(e.championName,name);assert(e.hp===e.maxHp&&e.armor===e.maxArmor);
  const room=w.rooms[e.r500Room];assert(room.depth>2&&!room.sanctuary&&!room.sigilRoom&&!room.dedicatedHazard);
  assert(!h.hazardRooms.some(r=>r.roomId===room.id));
  const reserved=SYS.lootForbiddenCells(h);
  for(let x=e.x-1;x<=e.x+1;x++)for(let y=e.y-1;y<=e.y+1;y++){
   assert.equal(W.roomAt(w,x,y),room.id);assert(!reserved.has(x+","+y));
   assert(W.playerWalkable(w.map,x,y,h));assert(![...enemies,...h.items,...h.chests,...h.doors,...h.blockingDecor].some(q=>q.x===x&&q.y===y));
  }
  assert.equal(spawn(w,h,run),null);
  sample[kind]={...e};count++;
  e.alive=false;assert.equal(spawn(w,h,run),null);
 }
 console.log(name,"safe placements",count,"of 12");assert(count>=2);
}
assert(retained>0);console.log("R502 existing encounters preserved",retained);
assert(annexes>0);console.log("Single-entry optional chambers with unchanged survey and original topology PASS",annexes);
function fixture(kind){
 const map=Array.from({length:C.worldHeight},(_,y)=>Array.from({length:C.worldWidth},(_,x)=>x>=2&&x<=18&&y>=2&&y<=15?0:1));
 const w={map,rooms:[{id:0,x:2,y:2,w:12,h:13},{id:1,x:15,y:2,w:3,h:13}],graph:[[1],[0]],sanctuaryRooms:[],start:{x:4,y:4}};
 const e={...sample[kind],r500Room:0,x:8,y:8,attackCooldown:0,moveCooldown:0};
 const h={enemies:[e],doors:[],blockingDecor:[],enteredRoomIds:[0],items:[],revision:0,worldRef:w};
 const hits=[],notices=[],hooks={melee:(actor,p,n)=>hits.push([p.id,n]),notice:t=>notices.push(t)};
 const tick=(ps,dt)=>AI.stepEnemies(h,map,ps,dt,hooks,w);
 return {e,h,w,hits,notices,tick};
}
const player=(x,y,id="P1")=>({x,y,id,health:8,maxHealth:8});
const render=read("game-render.js");
const warning=render.slice(render.indexOf("function r484DrawSpeciesWarnings("),render.indexOf("function r483DrawSpeciesWarnings("));
const drawWarning=new Function("C","host","ctx","tileInRenderView","visibleTo","focus","ws",warning+"r484DrawSpeciesWarnings()");
for(const [type,ms,length,power] of [["briar",1800,3,1],["tide",1950,16,2],["reaper",1650,8,2],
 ["emberback",2050,5,1],["glasswing",1850,14,1],["marshal",1750,4,2],["oracle",1900,12,2],["stormhart",1700,3,2]]){
 const f=fixture(type),p=player(10,8);f.tick([p],1);
 assert.equal(f.e.r484WindupMs,ms);assert.equal(f.e.r484Cells.length,length);
 const cells=f.e.r484Cells.map(c=>[c.x,c.y]);
 const frames=[],ctx={save(){},restore(){},fillRect(){},strokeRect(x,y){frames.push([(x-3)/40,(y-3)/40])},beginPath(){},moveTo(){},lineTo(){},stroke(){}};
 drawWarning({tile:40},f.h,ctx,()=>true,(_,x,y)=>x!==9,{},(x,y)=>({x:x*40,y:y*40}));
 assert.deepEqual(frames,Array.from(cells).filter(([x])=>x!==9));
 f.tick([p],ms-1);assert.equal(f.hits.length,0);f.tick([p],1);assert.deepEqual(f.hits,[["P1",power]]);
 if(type==="reaper"){
   assert.equal(f.e.r484WindupMs,1350);assert.equal(f.notices.length,2);
   assert(f.e.r484Cells.every(q=>q.y>8));p.x=8;p.y=10;
   f.tick([p],1349);assert.equal(f.hits.length,1);f.tick([p],1);assert.equal(f.hits.length,2);
 }
 if(type==="marshal"||type==="stormhart"){
   assert.equal(f.e.r484WindupMs,1550);assert.equal(f.notices.length,2);
   const second=f.e.r484Cells;
   assert(second.every(q=>!cells.some(([x,y])=>x===q.x&&y===q.y)));
   assert.equal(new Set(second.map(q=>q.x+","+q.y)).size,second.length);
   assert(second.some(q=>q.x===10&&q.y===9));
   p.y=9;f.tick([p],1549);assert.equal(f.hits.length,1);
   f.tick([p],1);assert.equal(f.hits.length,2);
 }
 assert.equal(f.e.r484Cells,null);assert(f.e.attackCooldown>=2000);
 for(const block of ["dodge","door","wall","origin moved","hazard","sanctuary","stun","death","other enemy","furniture"]){
   const g=fixture(type),a=player(10,8);g.tick([a],1);
   if(block==="dodge"){if(type==="marshal")a.y=9;else a.x=11}
   if(block==="door")g.h.doors.push({x:9,y:8,open:true});
   if(block==="wall")g.w.map[8][9]=1;
   if(block==="origin moved")g.e.y=7;
   if(block==="hazard")g.h.hazardRooms=[{cells:[{x:9,y:8}]}];
   if(block==="sanctuary")g.w.sanctuaryRooms=[0];
   if(block==="stun")g.e.hitStunMs=400;
   if(block==="death")a.health=0;
   if(block==="other enemy")g.h.enemies.push({id:"other",kind:"knight",x:9,y:8,alive:true,attackCooldown:999999,moveCooldown:999999,chargeCooldown:999999});
   if(block==="furniture")g.h.blockingDecor.push({x:9,y:8});
   g.tick([a],ms);assert.deepEqual(g.hits,[],type+" "+block);
   if(block==="stun")assert.equal(g.e.r484Cells,null);
 }
 // Include the actual spawn timers. Pursuit gets to melee range before
 // the first attack is ready, so a two-deep fan would trap its target.
 const approach=fixture(type),target=player(10,8);
 approach.e.attackCooldown=1600;approach.e.moveCooldown=950;
 for(let i=0;i<32;i++)approach.tick([target],50);
 assert.equal(approach.e.x,["oracle","stormhart","glasswing"].includes(type)?8:9);assert.equal(approach.e.r484WindupMs,ms,type+" after pursuit");
 assert(approach.e.r484Cells.some(q=>q.x===10&&q.y===8));
 if(type==="marshal")target.y=9;else target.x=11;
 assert(!approach.e.r484Cells.some(q=>q.x===target.x&&q.y===target.y));
 approach.tick([target],ms);assert.deepEqual(approach.hits,[]);
 if(type==="reaper")assert.equal(approach.e.r484WindupMs,1350);
 const trapped=fixture(type),a=player(9,8);
 trapped.h.blockingDecor=[{x:9,y:7},{x:9,y:9},{x:10,y:8}];
 trapped.tick([a],1);assert(!trapped.e.r484WindupMs,"never mark an inescapable attack");
 const other=fixture(type),b=player(15,8,"P2");other.e.x=14;
 other.tick([b],1);assert(!other.e.r484WindupMs);assert.equal(other.e.x,14);
 const inside=player(12,8);other.tick([b,inside],1);assert.equal(other.e.r484WindupMs,ms);
 other.tick([b,inside],ms);assert.deepEqual(other.hits,[["P1",power]]);
 const follow=fixture(type);follow.tick([player(14,11)],1);
 assert.equal(Math.abs(follow.e.x-8)+Math.abs(follow.e.y-8),1,"only a cardinal step is allowed");
}
// Sanctuary overflow previously populated a new optional chamber after placement.
const quality=read("v10-35-quality.js");
const expel=new Function("W","world","host","inSanctuary","allPlayers",
 quality.slice(quality.indexOf("  function safeEnemyCell("),quality.indexOf("  function regenCellOccupied("))+";return expelSanctuaryEnemies()");
const rooms=[{id:0,x:2,y:2,w:4,h:4,sanctuary:true},{id:1,x:7,y:2,w:4,h:4,optional:true,r500Challenge:true},{id:2,x:15,y:2,w:4,h:4}];
const world={rooms,map:Array.from({length:22},()=>Array(25).fill(0))};
const displaced={alive:true,x:5,y:4};
assert.equal(expel(W,world,{enemies:[displaced]},e=>e.x===5,()=>[]),1);
assert.equal(W.roomAt(world,displaced.x,displaced.y),2);
const art=render.slice(render.indexOf("const r500ChampionArt="),render.indexOf("function r492DrawDuelist("));
const renderBoss=new Function("ctx","e","const C={tile:40};"+art+";return r500DrawChampion(e,20,20)");
const designs=new Set();
for(const [,kind] of additions)for(const raised of [0,1]){
 const pixels=[],ctx={save(){},restore(){},fillRect(...args){assert.match(this.fillStyle,/^#[a-f0-9]{6}$/i);pixels.push([...args,this.fillStyle])}};
 assert(renderBoss(ctx,{r500Miniboss:kind,r484WindupMs:raised,facing:{x:1}}));
 assert(pixels.length>40);designs.add(JSON.stringify(pixels));
}
assert.equal(designs.size,10,"five distinct sprites with visible attack cues");
console.log("R502 sanctuary relocation and five two-pose designs PASS");
console.log("Warned attacks, fixed tiles, independent second sweep, legal escapes, interruptions and co-op room boundaries PASS");
const runtime=read("game-local-runtime.js");
const damageSource=runtime.slice(runtime.indexOf("function damageEnemy("),runtime.indexOf("function r290FurnitureBurst("));
const defeat=new Function("window","actor","floor","placed",`
 const p1={id:"P1"},host={revision:0},run={floor,stats:{kills:0,champions:0}},P={},SYS={updateObjective(){}},world={},explored=new Map(),stats={},r302ImpactOrigins=new Map(),C={enemy:{hitStunMs:1000}};
 let score=0,knocks=0,rewards=[],notices=[],xp=0;
 const r302ShieldBlock=()=>false,isDeathStalkerEnemy=()=>false,r482ShellPower=(e,p)=>p,elementalDamage=(e,p)=>p,knockEnemyAway=()=>knocks++,recordEnemyDefeat=()=>{},S={sfx(){}},burst=()=>{},ring=()=>{},floatText=()=>{},awardXP=(p,n)=>xp+=n,onFX=()=>{},updateQuests=()=>{},showToast=(title)=>notices.push(title);
 const PGR={lootForChest:()=>({kind:"artefact",name:"Cache"}),roomCompletion:()=>0};
 const r434PlaceGuaranteedLoot=(origin,player,item)=>{rewards.push(item);return placed};
 `+damageSource+`
 const e={...actor,hp:3,maxHp:3,armor:1};
 damageEnemy(e,2,"ice",p1);const afterHit={hp:e.hp,armor:e.armor,stun:e.hitStunMs};
 damageEnemy(e,4,"ice",p1);damageEnemy(e,4,"ice",p1);
 return {afterHit,knocks,rewards,notices,kills:run.stats.kills,champions:run.stats.champions,score,xp};
 `);
for(const [floor,type,name] of plans)for(const placed of [true,false]){
 const damageOwner=defeat({},sample[type],floor,placed);
assert.deepEqual(damageOwner.afterHit,{hp:2,armor:0,stun:1000});assert.equal(damageOwner.knocks,0);
assert.equal(damageOwner.kills,1);assert.equal(damageOwner.champions,1);assert.equal(damageOwner.rewards.length,1);assert.equal(damageOwner.rewards[0].id,"r500-cache-"+sample[type].id);assert.equal(damageOwner.score,300);assert.equal(damageOwner.xp,100);
 assert(damageOwner.notices.includes(name.toUpperCase()+" DEFEATED"));
}
console.log("One kill, one cache and one XP/Score credit per defeat PASS");
