import vm from "node:vm";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
const original=process.argv[2],candidate=process.argv[3],base="arcade/lost-sizzler/js";
const read=(root,file)=>fs.readFileSync(path.join(root,base,file),"utf8");
function realm(root){
 const W={roomAt:(w,x,y)=>w.rooms.find(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)?.id??-1};
 const ctx=vm.createContext({window:{CCG_CONFIG:{},CCGWorld:W,CCGProgression:{}},console});
 for(const f of ["systems.js","v10-42-stage6-zone-gameplay.js"])vm.runInContext(read(root,f),ctx,{filename:f});
 return ctx.window;
}
const room=(id,x,y,flags={})=>({id,x,y,w:8,h:8,depth:3,...flags});
function fixture(){
 const rooms=[room(0,1,1),room(1,12,1,{sanctuary:true}),room(2,23,1,{sigilRoom:true}),room(3,34,1),room(4,45,1),room(5,56,1)];
 const map=Array.from({length:12},()=>Array(66).fill(1));
 for(const r of rooms)for(let y=r.y;y<=r.y+r.h;y++)for(let x=r.x;x<=r.x+r.w;x++)map[y][x]=0;
 const w={rooms,map,startRoomId:0,exitRoomId:5,start:{x:3,y:3},exit:{x:58,y:3},wallLights:[{x:48,y:4}]};
 const h={hazardRooms:[],doors:[{x:45,y:5,locked:true}],rescue:{roomId:3,x:37,y:4},items:[{x:49,y:5,active:true}],blockingDecor:[{x:50,y:6}],chests:[{x:50,y:4}]};
 return {w,h};
}
const old=realm(original),next=realm(candidate);
const initial=fixture();old.CCGLostSizzlerV142Stage6ZoneGameplay.ensureDedicatedHazard(initial.w,initial.h,{floor:4},null,"red");
assert.ok(initial.h.hazardRooms[0].roomId!==4||initial.h.hazardRooms[0].cells.some(q=>initial.h.items.some(i=>i.x===q.x&&i.y===q.y)),"old fallback unexpectedly safe");
let checks=0;
const stage=next.CCGLostSizzlerV142Stage6ZoneGameplay,sys=next.CCGSystems;
for(const owner of ["stage6","startworld"]){
 function call(w,h){return owner==="stage6"?stage.ensureDedicatedHazard(w,h,{floor:4},null,"green"):sys.r490EnsureSafeEmergencyGallery(w,h,4,owner)}
 for(const mode of ["ordinary","noSafeRoom","cleansed","existing","lockedDoorClearance","compact","corridor","occupied","shallow"]){
  const {w,h}=fixture();
  if(mode==="shallow")w.rooms[4].depth=1;
  if(mode==="noSafeRoom")w.rooms[4].sanctuary=true;
  if(mode==="cleansed")h.hazardRooms=[{v142WardenCleansed:true,cells:[]}];
  if(mode==="existing")h.hazardRooms=[{type:"blade",cells:[{x:49,y:7}]}];
  if(mode==="lockedDoorClearance")h.doors.push({x:51,y:5,locked:true});
  if(mode==="compact")w.rooms[4].w=2;
  if(mode==="corridor"){for(let y=1;y<=9;y++)for(let x=45;x<=53;x++)w.map[y][x]=y===5?0:1;}
  if(mode==="occupied")for(let y=1;y<=9;y++)for(let x=45;x<=53;x++)h.items.push({x,y,active:true});
  const prior=JSON.stringify(h.hazardRooms),map=JSON.stringify(w.map),ok=call(w,h);
  if(["ordinary","lockedDoorClearance"].includes(mode)){
    assert.equal(ok,true,owner+mode);const [g]=h.hazardRooms;assert.equal(g.roomId,4);assert.equal(g.type,"embers");assert.equal(g.cells.length,1);assert.equal(g.r489CanonicalGallery,true);
    const q=g.cells[0];for(const d of h.doors)assert.ok(Math.abs(d.x-q.x)+Math.abs(d.y-q.y)>2);
    for(const p of [...h.items,...h.blockingDecor,...h.chests,...w.wallLights])assert.ok(Math.abs(p.x-q.x)>1||Math.abs(p.y-q.y)>1);
    assert.equal(call(w,h),false);assert.equal(h.hazardRooms.length,1);
  }else{
    assert.equal(ok,false,owner+mode);assert.equal(JSON.stringify(h.hazardRooms),prior);
    if(!["existing","cleansed"].includes(mode))assert.equal(h.r490HazardOmission,"no-safe-emergency-gallery");
  }
  assert.equal(JSON.stringify(w.map),map,"topology changed");checks++;
 }
}
assert.ok(read(candidate,"game-core.js").includes('SYS.r490EnsureSafeEmergencyGallery(world,host,floor,"startworld")'));
console.log(JSON.stringify({oldUnsafeFallbackReproduced:true,safeEmergencyScenarios:checks,bothOwners:true,topologyUnchanged:true,guardAgainstDuplicateAndCleared:true,scope:"actual Stage6 and Systems in native Node, core caller verified syntactically"},null,2));
