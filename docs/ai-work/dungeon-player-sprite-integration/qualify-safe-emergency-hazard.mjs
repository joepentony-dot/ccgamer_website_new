import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {patchSources} from './patch-safe-emergency-hazard.mjs';
const dir=process.argv[2]||'.',names=['systems.js','v10-42-stage6-zone-gameplay.js','game-core.js'];
const original=Object.fromEntries(names.map(n=>[n,readFileSync(dir+'/'+n,'utf8')])),patched=patchSources(original);
assert.throws(()=>patchSources({...original,'systems.js':original['systems.js']+'\n'}),/not reviewed/);
const boot=src=>{
 const W={roomAt:(w,x,y)=>w.rooms.find(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)?.id??-1};
 const env={window:{CCG_CONFIG:{},CCGWorld:W,CCGProgression:{}},console};
 vm.createContext(env);
 vm.runInContext(src['systems.js'],env);vm.runInContext(src['v10-42-stage6-zone-gameplay.js'],env);
 return env.window;
};
const old=boot(original),next=boot(patched);
const fixture=()=>{
 const map=Array.from({length:14},()=>Array(22).fill(1));
 const rooms=[{id:0,x:1,y:3,w:3,h:4},{id:1,x:6,y:2,w:9,h:8,dedicatedHazardReserved:true},{id:2,x:18,y:3,w:2,h:4}];
 for(const r of rooms)for(let y=r.y;y<=r.y+r.h;y++)for(let x=r.x;x<=r.x+r.w;x++)map[y][x]=0;
 for(let x=4;x<=6;x++)map[5][x]=0;
 for(let x=15;x<=18;x++)map[5][x]=0;
 const world={map,rooms,startRoomId:0,exitRoomId:2,start:{x:2,y:5},exit:{x:19,y:5},wallLights:[{x:9,y:4}]};
 const host={hazardRooms:[],doors:[{x:5,y:5,locked:true,roomId:1},{x:16,y:5,locked:false,roomId:1}],items:[{x:10,y:4}],chests:[{x:11,y:4}],blockingDecor:[{x:12,y:4}],shops:[{x:13,y:4}],switches:[{x:10,y:5}],shrines:[{x:11,y:5}]};
 return {world,host,run:{floor:3,seed:'safe-fallback'}};
};
const invoke=(api,{world,host,run})=>api.CCGLostSizzlerV142Stage6ZoneGameplay.ensureDedicatedHazard(world,host,run,null,run.seed);
const bad=fixture();assert.equal(invoke(old,bad),true);assert.ok(bad.host.hazardRooms[0].cells.some(p=>p.x===10&&p.y===4),'original overlaps actual pickup');
let total=0;
for(let seed=0;seed<40;seed++){
 const f=fixture(); f.run.seed+='-'+seed;
 const forbidden=next.CCGSystems.lootForbiddenCells(f.host);
 for(const p of [...f.host.items,...f.host.chests,...f.host.blockingDecor,...f.host.shops,...f.host.switches,...f.host.shrines,...f.world.wallLights])forbidden.add(p.x+','+p.y);
 const unchanged=JSON.stringify(f.world.map);assert.equal(invoke(next,f),true);
 const h=f.host.hazardRooms[0],q=h.cells[0];assert.equal(h.type,'embers');assert.equal(h.title,'EMBER-TILE VAULT');assert.equal(h.cells.length,1);assert.equal(h.roomId,1);assert.ok(!forbidden.has(q.x+','+q.y));assert.ok(Math.abs(q.x-6)+Math.abs(q.y-5)>2);assert.ok(Math.abs(q.x-15)+Math.abs(q.y-5)>2);
 assert.equal(JSON.stringify(f.world.map),unchanged);assert.equal(invoke(next,f),false);assert.equal(f.host.hazardRooms.length,1);total++;
}
for(const mutate of [
 f=>{for(const r of f.world.rooms)r.sanctuary=true},
 f=>{f.world.rooms[1].sigilRoom=true},
 f=>{f.world.rooms[1].optional=true},
 f=>{f.host.generators=[{roomId:1}]},
 f=>{f.host.hazardRooms=[{v142WardenCleansed:true,cells:[]}]},
 f=>{for(let y=3;y<10;y++)for(let x=7;x<15;x++)f.host.items.push({x,y})},
 f=>{for(let y=2;y<=10;y++)for(let x=6;x<=15;x++)if(y!==5)f.world.map[y][x]=1},
 f=>{f.world.map[5][5]=1;f.world.map[5][16]=1}
]){
 const f=fixture();mutate(f);const prior=JSON.stringify(f);assert.equal(invoke(next,f),false);assert.equal(JSON.stringify(f),prior);total++;
}
// Both world-start and decorator now delegate; ensure no private unsafe fallback remains.
// Execute extracted actual startWorld fallback call, not simulated geometry.
const line=patched['game-core.js'].match(/SYS\.r490SafeEmergencyHazard\(world,host,stage6Run\);/)[0];
const f=fixture();vm.runInNewContext(line,{SYS:next.CCGSystems,world:f.world,host:f.host,stage6Run:f.run});
assert.equal(f.host.hazardRooms[0].r490SafeEmergency,true);assert.ok(!patched['game-core.js'].includes('v142StartWorldRoomlessFallback:true'));
console.log(JSON.stringify({nativeNode:'pass',cases:total+1,oldPickupOverlapReproduced:true,blockedImpossibleCases:8,actualStage6AndCoreDelegation:true,fullPlayableHost:false},null,2));
