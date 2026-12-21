import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import {patchWindPickupExclusion} from "./prepare-wind-pickup-exclusion.mjs";
import {patchGentleOpeningGalleryDepth} from "./prepare-gentle-opening-gallery-depth.mjs";
const [input,beforePath,stage]=process.argv.slice(2);
const read=(dir,n)=>fs.readFileSync(path.join(dir,n),"utf8");
const before=fs.readFileSync(beforePath,"utf8"),after=read(stage,"systems.js");
assert.equal(after,patchGentleOpeningGalleryDepth(patchWindPickupExclusion(before)),"Test exact integrated candidate");
function create(s,full=false){
  const ctx=vm.createContext({window:{},localStorage:{getItem(){return null},setItem(){}},console});
  for(const n of ["config.js","progression.js","world.js","v10-42-r7-room-objective-director.js","v10-42-r8-breakable-interaction-director.js","v10-42-r10-breakable-objective-runtime.js"])vm.runInContext(read(input,n),ctx,{filename:n});
  vm.runInContext(s,ctx,{filename:"systems.js"});
  if(full)for(const n of ["v10-42-stage6-zone-gameplay.js","v10-42-r15-npc-expansion.js","v10-42-stage7-npc-merchant.js","v10-42-r115-floor-trials.js","v10-42-r94-enemy-identity.js"])vm.runInContext(read(fs.existsSync(path.join(stage,n))?stage:input,n),ctx,{filename:n});
  return ctx;
}
const old=create(before).window,next=create(after).window,{CCGSystems:SYS,CCGWorld:W,CCG_CONFIG:C}=next;
const key=q=>q.x+","+q.y,json=JSON.stringify;
const fixture=()=>{
  const map=Array.from({length:C.worldHeight},()=>Array(C.worldWidth).fill(1));
  const rooms=[{id:0,x:1,y:1,w:4,h:6},{id:1,x:9,y:1,w:5,h:6,optional:true}];
  for(const r of rooms)for(let y=r.y;y<=r.y+r.h;y++)for(let x=r.x;x<=r.x+r.w;x++)map[y][x]=0;
  for(let x=6;x<=9;x++)map[4][x]=0;
  const world={map,rooms,start:{x:2,y:4},exit:{x:3,y:7},startRoomId:0,exitRoomId:2,optionalCells:new Set(),lockedRooms:new Set([1])};
  const door={id:"bonus",x:8,y:4,roomId:1,type:"bronze",locked:true,open:false};
  const item={id:"test-torch",kind:"torch",x:6,y:4,active:true,qty:2};
  const host={items:[item],doors:[door],spiderNest:{corridorCells:[{x:5,y:4},{x:6,y:4},{x:7,y:4}]},chests:[],enemies:[],blockingDecor:[],hazardRooms:[]};
  return {world,host,item,door};
};
{
  const {world,host,item}=fixture();assert.equal(old.CCGSystems.lootForbiddenCells(host).has(key(item)),false);
  assert.equal(old.CCGSystems.r490RepairDoorwayPickups(world,host).moved,0);
  assert.equal(key(item),"6,4");console.log("RED: prior common footprint and repair both miss roomless wind pickup");
}
let cases=0;
const check=(f,assertResult)=>{
  const state=json(f.host.doors),map=json(f.world.map),properties=f.host.items.map(i=>json(Object.fromEntries(Object.entries(i).filter(([k])=>k!=="x"&&k!=="y"))));
  const result=SYS.r490RepairDoorwayPickups(f.world,f.host);
  assert.equal(json(f.host.doors),state);assert.equal(json(f.world.map),map);
  assert.deepEqual(f.host.items.map(i=>json(Object.fromEntries(Object.entries(i).filter(([k])=>k!=="x"&&k!=="y")))),properties);
  assertResult(result,f);cases++;
};
const moved=(r,f)=>{assert.equal(r.moved,1);assert.equal(r.unresolved.length,0);assert(f.item.x<6);assert(!SYS.lootForbiddenCells(f.host).has(key(f.item)));assert(W.playerWalkable(f.world.map,f.item.x,f.item.y,f.host));};
for(const kind of ["torch","key","bronze","health","weapon","armour","game","potion","credits","xpOrb"]){const f=fixture();f.item.kind=kind;check(f,moved)}
{
 const f=fixture();assert.deepEqual([...SYS.lootForbiddenCells(f.host,undefined,false)].sort(),["5,4","6,4","7,4"]);
 check(f,moved);
}
{
 const f=fixture();f.host.items.push({...f.item,id:"second"});check(f,(r,f)=>{assert.equal(r.moved,2);assert.notEqual(key(f.host.items[0]),key(f.host.items[1]));assert(!f.host.items.some(i=>SYS.lootForbiddenCells(f.host).has(key(i))))});
}
{
 const f=fixture();f.item.active=false;check(f,(r,f)=>{assert.equal(r.moved,0);assert.equal(r.unresolved.length,0);assert.equal(key(f.item),"6,4")});
}
{
 const f=fixture();f.item.x=8;f.host.spiderNest.corridorCells.push({x:8,y:4});f.item.kind="bronze";check(f,moved);
}
{
 const f=fixture();f.item.roomId=1;check(f,(r,f)=>{assert.equal(r.moved,0);assert.equal(r.unresolved[0].reason,"gated-reward-owner-mismatch");assert.equal(r.unresolved[0].wind,true);assert.equal(key(f.item),"6,4")});
}
{
 const f=fixture();f.host.spiderNest.corridorCells.push({x:10,y:4});f.item.x=10;f.item.roomId=1;check(f,(r,f)=>{assert.equal(r.moved,1);assert(f.item.x>=9);assert(!SYS.lootForbiddenCells(f.host).has(key(f.item)))});
}
{
 const f=fixture();for(let y=1;y<=7;y++)for(let x=1;x<=5;x++)f.host.chests.push({x,y,active:true});check(f,(r,f)=>{assert.equal(r.moved,0);assert.equal(r.unresolved[0].wind,true);assert.equal(key(f.item),"6,4")});
}
{
 const f=fixture();f.host.blockingDecor.push({x:5,y:4});check(f,(r,f)=>{assert.equal(r.moved,0);assert.equal(r.unresolved[0].reason,"no-proven-public-approach")});
}
{
 const f=fixture();f.item.x=5;f.host.hazardRooms=[{cells:[{x:4,y:4},{x:4,y:3}]}];check(f,moved);
}
console.log("GREEN",cases,"native targeted scenarios");
// Generate actual floors with composed directors; inspect every authored wind
// corridor and inject a test-only pickup at an accessible wind cell.
const game=create(after,true),{CCGWorld:GW,CCGSystems:GS,CCGProgression:PGR}=game.window;
let worlds=0,windWorlds=0,windCells=0,injected=0,galleries=0;
function reach(world,host){
 const view={...host,doors:host.doors.map(d=>d.type==="room"&&!d.locked&&!d.hidden?{...d,open:true}:d)};
 const closed=new Set(view.doors.filter(d=>d.locked||d.hidden||(!d.open&&d.type!=="room")).map(key));
 const queue=[world.start],seen=new Set([key(world.start)]);
 for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const q={x:queue[i].x+dx,y:queue[i].y+dy},k=key(q);
  if(seen.has(k)||closed.has(k)||world.map[q.y]?.[q.x]!==0||!GW.playerWalkable(world.map,q.x,q.y,view))continue;
  seen.add(k);queue.push(q);
 }
 return seen;
}
for(const prefix of ["R464-","R489-census-1-"])for(let floor=1;floor<=15;floor++){
 const seed=prefix+floor,run=PGR.makeRun({seed});run.floor=floor;game.run=run;
 const world=GW.generate(PGR.floorSeed(run));world.floor=floor;const host=GW.createHostState(world);GS.decorate(world,host,run);
 GW.reconcileSolidFurniture(world,host);GW.placeWoodenObjectives(world,host);GS.prepareSanctuaryPads(world,host);GS.prepareSanctuaryResident(world,host,run);
 GS.r490RepairDoorwayPickups(world,host);
 const forbid=GS.lootForbiddenCells(host),wind=host.spiderNest?.corridorCells||[];
 const expected=floor>=12?4:floor>=8?3:floor>=3?2:1;
 assert.equal(host.hazardRooms.length,expected,seed);assert.equal(new Set(host.hazardRooms.map(h=>h.type)).size,expected,seed);
 assert(!host.items.some(i=>i.active!==false&&forbid.has(key(i))),seed+" existing forbidden pickup");
 for(const q of wind)assert(forbid.has(key(q)));
 if(wind.length){
  windWorlds++;windCells+=wind.length;
  const publicSide=reach(world,host);
  const selected=wind.filter(q=>!host.doors.some(d=>key(d)===key(q))&&publicSide.has(key(q))&&[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>publicSide.has((q.x+dx)+","+(q.y+dy))));
  const oldDoors=json(host.doors),originalCount=host.items.length;
  for(const [i,q] of selected.entries())host.items.push({id:"wind-probe-"+i,kind:"torch",active:true,x:q.x,y:q.y,probe:true});
  const result=GS.r490RepairDoorwayPickups(world,host);
  assert.equal(result.moved,selected.length,seed+" wind probe unresolved "+json(result));
  for(const q of host.items.filter(i=>i.probe)){assert(!forbid.has(key(q)));assert(publicSide.has(key(q)));assert(!host.items.some(i=>i!==q&&key(i)===key(q)))}
  assert.equal(json(host.doors),oldDoors);assert.equal(host.items.length,originalCount+selected.length);injected+=selected.length;
 }
 worlds++;galleries+=host.hazardRooms.length;
 console.log(seed,"wind",wind.length,"galleries",host.hazardRooms.length);
}
assert(windWorlds>0&&injected>0,"require actual wind lanes and injected pickups");
console.log(JSON.stringify({cases,worlds,galleries,windWorlds,windCells,injected,unresolved:0},null,2));
