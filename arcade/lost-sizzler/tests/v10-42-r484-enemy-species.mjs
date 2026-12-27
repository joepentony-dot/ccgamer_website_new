import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console,performance};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","ai.js","v10-42-r94-enemy-identity.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGAI:AI,CCG_CONFIG:C,CCGSystems:SYS,CCGProgression:PGR,CCGDungeonEnemyIdentity:I}=box.window;
const expected={runeSiphon:[5,8,11,14,15],wardingAcolyte:[6,10,12,14,15],ashSalamander:[4,7,9,13,15],frostWeaver:[12,13,15],lanternRevenant:[10,12,14]},hp={runeSiphon:4,wardingAcolyte:5,ashSalamander:6,frostWeaver:5,lanternRevenant:6},counts={runeSiphon:0,wardingAcolyte:0,ashSalamander:0,frostWeaver:0,lanternRevenant:0},distinct=new Set();
const old=["ambusher","berserker","bloodLeech","bombardier","caveToad","charger","cook","firebreather","ghost","graveMoth","guard","hexMage","hunter","knight","ranger","root","scout","skeleton","spider","sporecap","stoneGolem","cofferMimic","boneHound","shellbackBeetle","carrionRat","stormIdol","copperScorpion"];
for(let floor=1;floor<=15;floor++)for(let seed=0;seed<3;seed++){
 const run=PGR.makeRun({seed:"R484-roster-"+seed,difficulty:"ARCADE"});run.floor=floor;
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
assert.deepEqual([...distinct].sort(),[...old,...Object.keys(expected)].sort());
const player=(x,y,id="P1")=>({x,y,id,health:8,maxHealth:8,mana:12,torchMs:0,dir:{x:1,y:0}});
const make=(kind,extra={})=>({id:"e1",kind,alive:true,x:8,y:8,hp:hp[kind]||4,maxHp:hp[kind]||4,aiState:"idle",facing:{x:1,y:0},attackCooldown:0,chargeCooldown:9999,moveCooldown:0,healCooldown:9999,flash:0,...extra});
function fixture(kind,extra={}){
 const map=Array.from({length:C.worldHeight},(_,y)=>Array.from({length:C.worldWidth},(_,x)=>x>=2&&x<=15&&y>=2&&y<=15?0:1));
 const w={map,rooms:[{id:0,x:2,y:2,w:13,h:13}],graph:[[]],sanctuaryRooms:[]};
 const e=make(kind,extra),h={enemies:[e],doors:[],blockingDecor:[],enteredRoomIds:[0],items:[],revision:0,worldRef:w};
 const hits=[],notices=[],hooks={melee:(actor,p,n)=>hits.push(["melee",p.id,n]),siphon:(actor,p,n)=>hits.push(["siphon",p.id,n]),lanternDrain:(actor,p,n)=>hits.push(["lantern",p.id,n]),notice:t=>notices.push(t)};
 const tick=(ps,dt)=>AI.stepEnemies(h,map,ps,dt,hooks,w);
 return {e,h,w,hits,notices,tick};
}
const json=x=>JSON.parse(JSON.stringify(x));
{
 const f=fixture("runeSiphon"),p=player(11,8),q=player(10,9,"P2");f.tick([p],1);assert.equal(f.e.r484WindupMs,1300);assert.deepEqual(json(f.e.r484Cells),[{x:11,y:8}]);
 q.y=8;f.tick([p,q],1299);assert.equal(f.hits.length,0);f.tick([p,q],1);assert.deepEqual(f.hits,[["siphon","P1",1]],"only original target tile conducts");
}
for(const block of ["door","furniture","hazard","dodge","stun"]){
 const f=fixture("runeSiphon"),p=player(11,8);f.tick([p],1);
 if(block==="door")f.h.doors.push({x:10,y:8,locked:true,open:false});
 if(block==="furniture")f.h.blockingDecor.push({x:10,y:8});
 if(block==="hazard")f.h.hazardRooms=[{cells:[{x:10,y:8}]}];
 if(block==="dodge")p.y=9;if(block==="stun")f.e.hitStunMs=100;
 f.tick([p],1300);assert.equal(f.hits.length,0,block);
}
// The actual runtime hook, not a parallel mana implementation. A blocked,
// remote, lethal or low-reserve impact must never produce energy loss.
const runtime=read("game-local-runtime.js"),source=runtime.slice(0,runtime.indexOf("function onHit("));
const runHook=new Function("lp","opts",source+`
 const run={floor:5},mode=opts.mode||"playing",host={},world={map:[]},C={player:{ammoFlashMs:350}},P={cyan:"cyan"},PGR={difficulty:()=>({enemyDamage:1,enemyTempo:1})},window={},S={sfx(){}};
 let synced=0,feedback=[];
 const findLocal=id=>opts.remote?null:lp,allPlayers=()=>[lp],isDeathStalkerEnemy=()=>false,knockPlayerAway=()=>{},hurtPlayer=(p,n)=>{if(!opts.blocked)p.health=Math.max(0,p.health-n)},floatText=(x,y,t)=>feedback.push(t),sync=()=>synced++;
 const A={stepEnemies:(h,m,ps,dt,hooks)=>hooks.siphon({kind:"runeSiphon"},lp,1)};
 hostEnemyStep(16);return {mana:lp.mana,health:lp.health,synced,feedback};
`);
for(const [start,health,options,mana,loss] of [[12,8,{},10,1],[5,8,{},4,1],[4,8,{},4,1],[2,8,{},2,1],[12,8,{blocked:true},12,0],[12,8,{remote:true},12,0],[12,1,{},12,1],[12,8,{mode:"respawning"},12,1]]){
 const p=player(9,8);p.mana=start;p.health=health;const out=runHook(p,options);assert.equal(out.mana,mana);assert.equal(out.health,health-loss);assert.equal(out.synced,mana<start?1:0);
}
{
 const f=fixture("wardingAcolyte"),p=player(8,10),a=make("guard",{id:"e2",x:9,y:8,moveCooldown:99999,attackCooldown:99999}),b=make("guard",{id:"e3",x:8,y:6,moveCooldown:99999,attackCooldown:99999}),c=make("guard",{id:"e4",x:11,y:8,moveCooldown:99999,attackCooldown:99999});
 f.h.enemies.push(a,b,c);f.tick([p],1);assert.equal(f.e.r484WindupMs,1500);assert.deepEqual(json(f.e.r484WardTargets.map(t=>t.id)),["e2","e3"]);assert.equal(a.armor,undefined);
 f.tick([p],1499);assert.equal(a.armor,undefined);f.tick([p],1);assert.equal(a.armor,1);assert.equal(b.armor,1);assert.equal(c.armor,undefined);assert.equal(a.r484WardGranted,true);assert.equal(f.e.r484WardSpent,true);assert.equal(f.hits.length,0);
 a.armor=0;b.armor=0;f.e.attackCooldown=0;p.y=9;f.tick([p],1);assert.equal(f.e.r484WardTargets,null);assert.equal(f.e.r484WindupMs,1100);f.tick([p],1100);assert.deepEqual(f.hits,[["melee","P1",1]]);assert.equal(a.armor,0);assert.equal(c.armor,undefined);
}
{
 const f=fixture("wardingAcolyte"),p=player(8,10),a=make("guard",{id:"e2",x:9,y:8,moveCooldown:99999,attackCooldown:99999}),b=make("guard",{id:"e3",x:8,y:6,moveCooldown:99999,attackCooldown:99999});
 f.h.enemies.push(a,b);f.tick([p],1);a.x=10;f.h.doors.push({x:8,y:7,locked:true,open:false});f.tick([p],1500);assert.equal(a.armor,undefined);assert.equal(b.armor,undefined);assert.equal(f.e.r484WardSpent,undefined);
}
for(const flag of ["follower","guardian","exitWarden","keyGuardian","sigilDefender","champion","r115TrialTarget","r484WardGranted"]){
 const f=fixture("wardingAcolyte"),a=make("guard",{id:"e2",x:9,y:8,moveCooldown:99999,attackCooldown:99999,[flag]:true});f.h.enemies.push(a);f.tick([player(8,10)],1);assert(!f.e.r484WardTargets,flag);
}
{
 const f=fixture("ashSalamander"),p=player(11,8);f.tick([p],1);assert.equal(f.e.r484WindupMs,1450);assert.deepEqual(json(f.e.r484Cells),[{x:8,y:8},{x:9,y:8},{x:10,y:8},{x:11,y:8}]);
 f.tick([p],1449);assert.deepEqual([f.e.x,f.e.y],[8,8]);assert.equal(f.hits.length,0);f.tick([p],1);assert.deepEqual([f.e.x,f.e.y],[10,8]);assert.deepEqual(f.hits,[["melee","P1",2]]);assert.deepEqual(json(f.e.r484TrailCells),[{x:8,y:8},{x:9,y:8}]);
 const q=player(9,8,"P2");p.x=8;f.tick([p,q],200);assert.deepEqual(f.hits,[["melee","P1",2],["melee","P2",1]],"dash-struck player latched; trail only one hit per other player");
 f.tick([p,q],200);assert.equal(f.hits.length,2);f.tick([p,q],1300);assert.equal(f.e.r484TrailMs,0);assert.equal(f.e.r484TrailCells,null);
}
{
 const f=fixture("ashSalamander"),p=player(11,8);f.tick([p],1);p.y=9;f.tick([p],1450);assert.deepEqual([f.e.x,f.e.y],[11,8]);assert.equal(f.hits.length,0);assert.equal(f.e.r484TrailCells.length,3);
}
for(const obstacle of ["door","hazard","furniture","enemy"]){
 const f=fixture("ashSalamander"),p=player(11,8);f.tick([p],1);
 if(obstacle==="door")f.h.doors.push({x:10,y:8,locked:true,open:false});
 if(obstacle==="hazard")f.h.hazardRooms=[{cells:[{x:10,y:8}]}];
 if(obstacle==="furniture")f.h.blockingDecor.push({x:10,y:8});
 if(obstacle==="enemy")f.h.enemies.push(make("guard",{id:"e2",x:10,y:8,moveCooldown:99999,attackCooldown:99999}));
 f.tick([p],1450);assert.deepEqual([f.e.x,f.e.y],[9,8],obstacle);assert.deepEqual(json(f.e.r484TrailCells),[{x:8,y:8}]);assert.equal(f.hits.length,0);
}
{
 const f=fixture("ashSalamander"),p=player(11,8);f.tick([p],1);p.y=9;f.tick([p],1450);f.h.hazardRooms=[{cells:[{x:8,y:8}]}];const q=player(8,8,"P2");f.tick([p,q],100);assert.equal(f.hits.length,0);assert(!f.e.r484TrailCells.some(q=>q.x===8&&q.y===8));f.w.sanctuaryRooms=[0];f.tick([p,q],100);assert.equal(f.e.r484TrailMs,0);
}
{
 const f=fixture("frostWeaver"),p=player(11,8),q=player(11,9,"P2");
 f.tick([p,q],1);assert.equal(f.e.r492FrostPhase,"ring");assert.equal(f.e.r484WindupMs,1500);assert.equal(f.e.r484Cells.length,4);assert(!f.e.r484Cells.some(c=>c.x===11&&c.y===8));
 f.tick([p,q],1499);assert.equal(f.hits.length,0);f.tick([p,q],1);assert.deepEqual(f.hits,[["melee","P2",1]]);assert.equal(f.e.r492FrostPhase,"core");assert.equal(f.e.r484WindupMs,1200);assert.deepEqual(json(f.e.r484Cells),[{x:11,y:8}]);
 p.y=9;q.y=8;f.tick([p,q],1199);assert.equal(f.hits.length,1);f.tick([p,q],1);assert.deepEqual(f.hits,[["melee","P2",1],["melee","P2",1]]);assert.equal(f.e.r492FrostPhase,null);
}
{
 const f=fixture("frostWeaver"),p=player(11,8);f.tick([p],1);f.tick([p],1500);assert.equal(f.e.r492FrostPhase,"core");p.y=9;f.tick([p],1200);assert.equal(f.hits.length,0,"both warnings avoidable");
}
{
 const f=fixture("frostWeaver"),p=player(11,8);f.tick([p],1);f.tick([p],1500);f.e.hitStunMs=100;f.tick([p],1200);assert.equal(f.hits.length,0);assert.equal(f.e.r492FrostPhase,null);
}
{
 const f=fixture("frostWeaver"),p=player(11,8);f.tick([p],1);f.h.doors.push({x:9,y:8,locked:true,open:false});f.tick([p],1500);assert.equal(f.hits.length,0);assert.equal(f.e.r492FrostPhase,null,"closed route cancels both stages");
}
{
 const f=fixture("frostWeaver"),p=player(11,8),q=player(11,9,"P2");f.tick([p,q],1);f.h.hazardRooms=[{cells:[{x:11,y:9}]}];f.tick([p,q],1500);assert.equal(f.hits.length,0,"newly unsafe spoke not struck");assert.equal(f.e.r492FrostPhase,"core");f.w.sanctuaryRooms=[0];f.tick([p,q],1200);assert.equal(f.hits.length,0);
}
// R492 lantern tether: target selection, fixed warning, cancellation, and actual resource owner.
{
 const f=fixture("lanternRevenant"),p=player(9,8),q=player(11,8,"P2");q.torchMs=17000;
 f.tick([p,q],1);assert.equal(f.e.r484WindupMs,1600);assert.equal(f.e.r492LanternTarget,"P2");assert.deepEqual(json(f.e.r484Cells),[{x:11,y:8}]);
 f.tick([p,q],1599);assert.equal(f.hits.length,0);f.tick([p,q],1);assert.deepEqual(f.hits,[["lantern","P2",1]]);assert.equal(f.e.r492LanternTarget,null);
}
for(const reason of ["dodge","swap","dark","door","hazard","stun","sanctuary"]){
 const f=fixture("lanternRevenant"),p=player(11,8),q=player(11,9,"P2");p.torchMs=18000;q.torchMs=18000;f.tick([p,q],1);assert.equal(f.e.r484WindupMs,1600);
 if(reason==="dodge")p.y=9;if(reason==="swap"){p.y=9;q.y=8}if(reason==="dark")p.torchMs=0;
 if(reason==="door")f.h.doors.push({x:10,y:8,locked:true,open:false});if(reason==="hazard")f.h.hazardRooms=[{cells:[{x:10,y:8}]}];if(reason==="stun")f.e.hitStunMs=100;if(reason==="sanctuary")f.w.sanctuaryRooms=[0];
 f.tick([p,q],1600);assert.equal(f.hits.length,0,reason);assert.equal(f.e.r484WindupMs,0);
}
{
 const f=fixture("lanternRevenant"),p=player(11,8);p.torchMs=5000;f.tick([p],1);assert(!f.e.r484WindupMs,"no light tether below minimum");
}
const runLanternHook=new Function("lp","opts",source+`
 const run={floor:12},mode=opts.mode||"playing",host={},world={map:[]},C={player:{}},P={gold:"gold"},PGR={difficulty:()=>({enemyDamage:1,enemyTempo:1})},window={},S={sfx(){}};
 let synced=0,feedback=[];
 const findLocal=id=>opts.remote?null:lp,allPlayers=()=>[lp],isDeathStalkerEnemy=()=>false,knockPlayerAway=()=>{},hurtPlayer=(p,n)=>{if(!opts.blocked)p.health=Math.max(0,p.health-n)},floatText=(x,y,t)=>feedback.push(t),sync=()=>synced++;
 const A={stepEnemies:(h,m,ps,dt,hooks)=>hooks.lanternDrain({kind:"lanternRevenant"},lp,1)};
 hostEnemyStep(16);return {torch:lp.torchMs,health:lp.health,synced,feedback,inventory:lp.inventory};
`);
for(const [start,health,options,torch,loss] of [[18000,8,{},13000,1],[7000,8,{},5000,1],[5000,8,{},5000,0],[0,8,{},0,0],[18000,8,{blocked:true},18000,0],[18000,8,{remote:true},18000,0],[18000,1,{},18000,1],[18000,8,{mode:"respawning"},18000,1]]){
 const p=player(9,8);p.torchMs=start;p.health=health;p.inventory=[{kind:"torch",qty:3}];const out=runLanternHook(p,options);assert.equal(out.torch,torch);assert.equal(out.health,health-loss);assert.equal(out.synced,torch<start?1:0);assert.deepEqual(out.inventory,[{kind:"torch",qty:3}]);
}
for(const k of Object.keys(expected)){
 const f=fixture(k),p=player(9,8);if(k==="lanternRevenant")p.torchMs=16000;f.tick([p],1);assert(f.e.r484WindupMs>0);f.e.hitStunMs=100;f.tick([p],1500);assert.equal(f.hits.length,0);assert.equal(f.e.r484WindupMs,0);
 const g=fixture(k),q=player(9,8);if(k==="lanternRevenant")q.torchMs=16000;g.tick([q],1);g.w.sanctuaryRooms=[0];g.tick([q],1500);assert.equal(g.hits.length,0);
 for(const flag of ["follower","guardian","exitWarden","r115TrialTarget"]){const h=fixture(k,{[flag]:true});h.tick([p],1);assert(!h.e.r484WindupMs,flag)}
}
const render=read("game-render.js"),art=render.slice(render.indexOf("const r322EnemyPalettes="),render.indexOf("function drawPunyEnemySprite(")),sprites=new Function(art+"return {cell:r322EnemyCell,kind:r329EnemyArtKind}")();
let frames=0;const ids=new Set();
for(const [k,label] of [["runeSiphon","Rune Siphon"],["wardingAcolyte","Warding Acolyte"],["ashSalamander","Ash Salamander"],["frostWeaver","Frost Weaver"],["lanternRevenant","Lantern Revenant"]]){
 assert.equal(I.label({kind:k}),label);assert.equal(sprites.kind({kind:k}),k);ids.add(String(sprites.cell(k,0,"idle",0).pixels));
 for(let row=0;row<8;row++)for(const state of ["idle","move","attack","hurt","death"])for(let f=0;f<4;f++){const c=sprites.cell(k,row,state,f);assert.equal(c.pixels.length,840);assert(c.pixels.some(n=>n>0));assert(c.pixels.every(n=>n<c.colours.length));frames++}
}
assert.equal(ids.size,5);assert.equal(frames,800);
const warn=render.slice(render.indexOf("function r484DrawSpeciesWarnings("),render.indexOf("function r483DrawSpeciesWarnings("));
const marks=[],ctx={save(){},restore(){},fillRect(){},strokeRect(...args){marks.push(args)},beginPath(){},moveTo(){},lineTo(){},stroke(){}};
const actors=[{alive:true,kind:"wardingAcolyte",r484WardTargets:[{id:"e9"}],r484WindupMs:700,r484Cells:[{x:1,y:1}]},{alive:true,kind:"ashSalamander",r484TrailMs:800,r484TrailCells:[{x:2,y:1},{x:3,y:1}]},{alive:false,kind:"runeSiphon",r484WindupMs:500,r484Cells:[{x:4,y:1}]},{alive:true,kind:"frostWeaver",r492FrostPhase:"core",r484WindupMs:700,r484Cells:[{x:5,y:1}]},{alive:true,kind:"lanternRevenant",r484WindupMs:900,r484Cells:[{x:6,y:1}]}];
new Function("C","host","ctx","focus","ws","tileInRenderView","visibleTo",warn+"return r484DrawSpeciesWarnings")({tile:42},{enemies:actors},ctx,{},(x,y)=>({x:x*42,y:y*42}),()=>true,(_,x)=>x!==2)();
assert.deepEqual(marks.map(a=>a[0]),[45,129,213,255]);assert(render.includes("r484DrawSpeciesWarnings();r483DrawSpeciesWarnings();"));
console.log("R484/R492 five integrated enemies: bounded energy drain, finite ally ward, actual dash/fire trail, two-stage frost cage, fixed lantern tether, original art PASS",{counts,frames,standardKinds:distinct.size});
