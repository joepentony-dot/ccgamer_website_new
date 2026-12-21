import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {patchLockedThresholdPickups,patchFinalWorldDoorwayRepair} from './prepare-locked-threshold-pickups.mjs';
const input=process.argv[2]||'.',stage=process.argv[3]||input,read=(dir,n)=>fs.readFileSync(path.join(dir,n),'utf8');
const original=read(input,'systems.js'),prepared=patchLockedThresholdPickups(original);
const create=(systems,full=false,stageFolder=input)=>{
 const ctx=vm.createContext({window:{},localStorage:{getItem(){return null},setItem(){}},console});
 const base=['config.js','progression.js','world.js','v10-42-r7-room-objective-director.js','v10-42-r8-breakable-interaction-director.js','v10-42-r10-breakable-objective-runtime.js'];
 for(const n of base)vm.runInContext(read(input,n),ctx,{filename:n});
 vm.runInContext(systems,ctx,{filename:'systems.js'});
 if(full)for(const n of ['v10-42-stage6-zone-gameplay.js','v10-42-r15-npc-expansion.js','v10-42-stage7-npc-merchant.js','v10-42-r115-floor-trials.js','v10-42-r94-enemy-identity.js']){
  const dir=fs.existsSync(path.join(stageFolder,n))?stageFolder:input;
  vm.runInContext(read(dir,n),ctx,{filename:n});
 }
 return ctx;
};
const ctx=create(prepared),oldCtx=create(original),SYS=ctx.window.CCGSystems,W=ctx.window.CCGWorld,C=ctx.window.CCG_CONFIG;
const key=q=>q.x+','+q.y,own=q=>JSON.stringify(Object.fromEntries(Object.entries(q).filter(([k])=>!['x','y'].includes(k))));
const json=x=>JSON.stringify(x);
const fixture=()=>{
 const map=Array.from({length:C.worldHeight},()=>Array(C.worldWidth).fill(1));
 const rooms=[{id:0,x:1,y:1,w:4,h:6},{id:1,x:7,y:1,w:5,h:6,optional:true}];
 for(const r of rooms)for(let y=r.y;y<=r.y+r.h;y++)for(let x=r.x;x<=r.x+r.w;x++)map[y][x]=0;
 map[4][6]=0;
 const world={map,rooms,start:{x:2,y:4},exit:{x:3,y:7},startRoomId:0,exitRoomId:2,
   optionalCells:new Set(['6,4',...rooms.slice(1).flatMap(r=>Array.from({length:r.h+1},(_,j)=>Array.from({length:r.w+1},(_,i)=>(i+r.x)+','+(j+r.y))).flat())]),lockedRooms:new Set([1])};
 const door={id:'bonus-1',x:6,y:4,roomId:1,locked:true,open:false,type:'bronze',hidden:false};
 const item={id:'test-key',x:6,y:4,kind:'bronze',active:true,quantity:1};
 const host={items:[item],doors:[door],chests:[],enemies:[],generators:[],blockingDecor:[],hazardRooms:[]};
 return {world,host,item,door};
};
let targeted=0;
function exercise(f,check){
 const doors=json(f.host.doors),topo=json(f.world.map),items=f.host.items.map(own);
 const result=SYS.r490RepairDoorwayPickups(f.world,f.host);
 assert.equal(json(f.host.doors),doors,'door state unchanged');
 assert.equal(json(f.world.map),topo,'map unchanged');
 assert.deepEqual(f.host.items.map(own),items,'item identity/count/reward unchanged');
 check(result,f);
 targeted++;
}
function publicMoved(r,f){assert.equal(r.moved,1);assert.equal(r.unresolved.length,0);assert(f.item.x<6);assert(!SYS.lootForbiddenCells(f.host).has(key(f.item)));assert(W.playerWalkable(f.world.map,f.item.x,f.item.y,f.host))}
function unresolved(r,f){assert.equal(r.moved,0);assert.equal(r.unresolved.length,1);assert.equal(key(f.item),'6,4')}
function runR425(source,which,f){
 const a=source.indexOf('    // R425: preserve generated pickups while removing door/trap overlaps.'),b=source.indexOf('    ensureMandatoryGeneratorApproaches(world,host);',a);
 which.world=f.world;which.host=f.host;
 vm.runInContext('{const W=window.CCGWorld,cell=(x,y)=>x+","+y,md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),lootForbiddenCells=window.CCGSystems.lootForbiddenCells,r490RepairDoorwayPickups=window.CCGSystems.r490RepairDoorwayPickups;'+source.slice(a,b)+'}',which);
}
const old=fixture();runR425(original,oldCtx,old);assert.equal(key(old.item),'6,4','original locked threshold bug reproduced');
const fixed=fixture();runR425(prepared,ctx,fixed);assert(fixed.item.x<6);targeted++;
for(const kind of ['key','bronze','ammo','armour','weapon','game','health','torch','potion','xpOrb']){
 const f=fixture();f.item.kind=kind;exercise(f,publicMoved);
}
{
 const f=fixture();f.host.items.push({...f.item,id:'second',kind:'health'});
 exercise(f,(r,f)=>{assert.equal(r.moved,2);assert.equal(r.unresolved.length,0);assert(f.host.items.every(q=>q.x<6));assert.notEqual(key(f.host.items[0]),key(f.host.items[1]))});
}
{
 const f=fixture();Object.assign(f.item,{kind:'health',roomId:1});exercise(f,(r,f)=>{assert.equal(r.moved,1);assert(f.item.x>6);assert.equal(r.unresolved.length,0)});
}
{
 const f=fixture();Object.assign(f.item,{kind:'bronze',roomId:1});exercise(f,publicMoved);
}
{
 const f=fixture();Object.assign(f.item,{kind:'game',id:'jackpot-4-3'});f.host.jackpotTreasureRoom={roomId:1};
 exercise(f,(r,f)=>{assert.equal(r.moved,1);assert(f.item.x>6);assert.equal(r.unresolved.length,0)});
}
{
 const f=fixture();Object.assign(f.item,{kind:'game',id:'jackpot-4-3'});exercise(f,unresolved);
}
{
 const f=fixture();f.world.rooms.push({id:4,x:20,y:1,w:5,h:6,optional:true});Object.assign(f.item,{kind:'health',roomId:4});exercise(f,unresolved);
}
{
 const f=fixture();Object.assign(f.item,{kind:'exitSigil',roomId:1});f.door.sigilGate=true;f.world.rooms[1].sigilRoom=true;exercise(f,(r,f)=>{assert.equal(r.moved,1);assert(f.item.x>6)});
}
{
 const f=fixture();f.item.kind='exitSigil';exercise(f,unresolved);
}
{
 const f=fixture();Object.assign(f.item,{kind:'health',roomId:1,secretPassage:true});Object.assign(f.door,{secretPassage:true,type:'secret',hidden:true});exercise(f,unresolved);
}
{
 const f=fixture();Object.assign(f.door,{type:'room',locked:false});f.world.rooms[1].optional=false;f.world.lockedRooms.clear();f.world.optionalCells.clear();
 exercise(f,(r,f)=>{assert.equal(r.moved,1);assert.notEqual(key(f.item),'6,4');assert.equal(f.door.open,false)});
}
{
 const f=fixture();f.host.blockingDecor.push({x:5,y:4});exercise(f,unresolved);
}
{
 const f=fixture();for(let y=1;y<=7;y++)for(let x=1;x<=5;x++)f.host.chests.push({x,y,active:true});
 exercise(f,unresolved);runR425(prepared,ctx,f);assert.equal(key(f.item),'6,4','old loop cannot move unresolved item through lock');
}
{
 const f=fixture();f.host.doors.unshift({...f.door,id:'duplicate',locked:false,type:'room',open:true});exercise(f,unresolved);
}
{
 const f=fixture();f.item.active=false;exercise(f,(r,f)=>{assert.equal(r.moved,0);assert.equal(r.unresolved.length,0);assert.equal(key(f.item),'6,4')});
}
{
 const f=fixture();f.world.start={x:0,y:0};exercise(f,unresolved);
}
{
 const f=fixture();f.host.items.push({id:'other',x:5,y:4,kind:'ammo',active:true});f.host.shops=[{x:5,y:3}];f.host.hazardRooms=[{cells:[{x:5,y:5}]}];
 exercise(f,(r,f)=>{publicMoved(r,f);assert(!['5,4','5,3','5,5'].includes(key(f.item)))});
}
// Actual final world boundary patch, after canonical furniture and sanctuary calls.
const core=patchFinalWorldDoorwayRepair(read(input,'game-core.js'));
assert(core.includes('SYS.prepareSanctuaryResident(world,host,run);\n  SYS.r490RepairDoorwayPickups(world,host);'));
const f=fixture();
vm.runInNewContext('SYS.r490RepairDoorwayPickups(world,host)',{SYS,world:f.world,host:f.host});assert(f.item.x<6);targeted++;
console.log('TARGETED PASS',targeted,'native exact-world cases + original locked threshold regression red');

// Real generated maps, composed original directors and integrated safety patch.
const game=create(read(stage,'systems.js'),true,stage),{CCGWorld:GW,CCGSystems:GS,CCGProgression:PGR}=game.window;
let worlds=0,actualDoorways=0,injected=0,unresolvedCount=0,existingRepaired=0,galleries=0;
const publicFlood=(world,host)=>{
 const h={...host,doors:host.doors.map(d=>d.type==='room'&&!d.locked&&!d.hidden?{...d,open:true}:d)};
 const blocked=new Set(h.doors.filter(d=>d.locked||d.hidden||(!d.open&&d.type!=='room')).map(key));
 const queue=[world.start],seen=new Set([key(world.start)]);
 for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const p={x:queue[i].x+dx,y:queue[i].y+dy},k=key(p);
  if(seen.has(k)||blocked.has(k)||world.map[p.y]?.[p.x]!==0||!GW.playerWalkable(world.map,p.x,p.y,h))continue;
  seen.add(k);queue.push(p);
 }
 return seen;
};
for(const prefix of ['R464-','R489-census-1-'])for(let floor=1;floor<=15;floor++){
 const seed=prefix+floor,run=PGR.makeRun({seed});run.floor=floor;game.run=run;
 const world=GW.generate(PGR.floorSeed(run));world.floor=floor;const host=GW.createHostState(world);GS.decorate(world,host,run);
 GW.reconcileSolidFurniture(world,host);GW.placeWoodenObjectives(world,host);GS.prepareSanctuaryPads(world,host);GS.prepareSanctuaryResident(world,host,run);
 existingRepaired+=host.r490DoorwayPickupRepair?.moved||0;
 GS.r490RepairDoorwayPickups(world,host);
 const dk=new Set(host.doors.map(key));assert(!host.items.some(i=>i.active!==false&&dk.has(key(i))),seed+' still has generated doorway pickup');
 const expected=floor>=12?4:floor>=8?3:floor>=3?2:1;
 assert.equal(host.hazardRooms.length,expected,seed+' gallery count');
 assert.equal(new Set(host.hazardRooms.map(q=>q.type)).size,expected,seed+' gallery type diversity');
 for(const gallery of host.hazardRooms)for(const q of gallery.cells)for(const door of host.doors)assert(Math.abs(q.x-door.x)+Math.abs(q.y-door.y)>2,seed+' gallery door clearance');
 const forbidden=GS.lootForbiddenCells(host);assert(!host.items.some(i=>i.active&&forbidden.has(key(i))),seed+' forbidden pickup');
 const gates=json(host.doors),before=host.items.length,reachable=publicFlood(world,host);
 const chosen=host.doors.filter(d=>d.locked&&[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>reachable.has((d.x+dx)+','+(d.y+dy)))&&host.doors.filter(q=>key(q)===key(d)).length===1);
 actualDoorways+=host.doors.length;
 for(const [i,d] of chosen.entries())host.items.push({id:'probe-'+i,kind:i%2?'bronze':'key',x:d.x,y:d.y,active:true,probe:true});
 const result=GS.r490RepairDoorwayPickups(world,host);
 for(const i of host.items.filter(q=>q.probe)){
  assert(reachable.has(key(i)),seed+' key moved outside accessible side');assert(!forbidden.has(key(i)));
  assert(!host.items.some(j=>i!==j&&key(j)===key(i)),seed+' probe overlap');
 }
 injected+=chosen.length;unresolvedCount+=result.unresolved.length;
 assert.equal(result.moved,chosen.length,seed+' injected lock approach unresolved');
 assert.equal(host.items.length,before+chosen.length);assert.equal(json(host.doors),gates);
 galleries+=host.hazardRooms.length;worlds++;
 console.log(seed,'generated',host.hazardRooms.length,'galleries, injected',chosen.length,'locked thresholds');
}
console.log(JSON.stringify({targeted,worlds,galleries,actualDoorways,injected,unresolved:unresolvedCount,existingRepaired},null,2));
