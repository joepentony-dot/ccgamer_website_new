import assert from "node:assert/strict";
import fs from "node:fs";

const root=new URL("../",import.meta.url);
const repoRoot=new URL("../../",root);

const systems=fs.readFileSync(new URL("js/systems.js",root),"utf8");
const stage6=fs.readFileSync(new URL("js/v10-42-stage6-zone-gameplay.js",root),"utf8");
const reporter=fs.readFileSync(new URL("js/v10-42-bug-reporter.js",root),"utf8");
const shop=fs.readFileSync(new URL("js/v10-42-r55-shop-feedback.js",root),"utf8");
const canonical=fs.readFileSync(new URL("index.html",root),"utf8");
const publicAlias=fs.readFileSync(new URL("arcade/c64-dungeon-carnage/index.html",repoRoot),"utf8");
const version=JSON.parse(fs.readFileSync(new URL("version.json",root),"utf8"));
assert.match(version.build,/^V10\.42 r\d+$/);
assert.match(version.cacheToken,/^\d{8}r\d+$/);
const buildUpper=version.build.toUpperCase();

for(const html of [canonical,publicAlias]){
  assert.ok(html.includes(`ccg-lost-sizzler-build" content="${version.build}"`));
  assert.ok(html.includes(`ccg-lost-sizzler-cache" content="${version.cacheToken}"`));
  assert.ok(html.includes(`Latest Build Changes · ${buildUpper}`));
  assert.ok(html.includes(`ACTIVE BUILD: ${buildUpper}`));
}

assert.match(
  systems,
  /strictHazardRoomIds=new Set\(\[\.\.\.reservedHazardRooms,\.\.\.primaryHazardRooms,\.\.\.fallbackHazardRooms\]\.map\(room=>room\.id\)\)[\s\S]*relaxedHazardRooms=[\s\S]*!strictHazardRoomIds\.has\(room\.id\)/,
  "relaxed hazard-room candidates must exclude reserved and strict candidates so one room cannot receive duplicate dedicated hazards"
);
assert.match(
  systems,
  /hazardReserveCount=.*>=3\?2:1[\s\S]*dedicatedHazardReserved=true[\s\S]*featureRooms=rooms\.filter\(room=>!hazardReservedRoomIds\.has\(room\.id\)\)/,
  "dedicated hazard capacity must be reserved before later room owners claim the same floor spaces"
);
// R463/R478: reservations are preferred, not permission to overwrite another
// room owner or force an unsafe layout. Exercise the actual installer.
const extract=(from,to)=>{
  const a=systems.indexOf(from),b=systems.indexOf(to,a+from.length);
  assert.ok(a>=0&&b>a,"production helper boundaries");
  return systems.slice(a,b);
};
const install=new Function(
  'const cell=(x,y)=>x+","+y;const centre=r=>({x:Math.floor(r.x+r.w/2),y:Math.floor(r.y+r.h/2)});'+
  extract("  function freeInRoom(","  function freeNear(")+
  extract("  function r298ArrowCells(","  function r347HazardGroup(")+
  extract("  function r297BladeBankCell(","  function installSkeletonHorde(")+
  "return installDedicatedHazardRooms;"
)();
function fixture(){
  // Give the synthetic rooms explicit depths; undefined depth is correctly
  // protected as entrance depth by R490. Non-entrance fixtures exercise
  // real eligible reservations rather than accidental shallow rooms.
  const rooms=Array.from({length:8},(_,id)=>({id,x:2+id*16,y:2,w:12,h:10,depth:id===0?0:3}));
  const map=Array.from({length:16},()=>Array(132).fill(1));
  for(const r of rooms)for(let y=r.y;y<=r.y+r.h;y++)for(let x=r.x;x<=r.x+r.w;x++)map[y][x]=0;
  return {rooms,map,startRoomId:0,exitRoomId:7,random:()=>0.5};
}
function run(world,floor,extra={},primary=world.rooms){
  const host={enemies:[],...extra};
  install(world,host,{floor},primary,new Set());
  return host.hazardRooms;
}
{
  const w=fixture();
  w.rooms[5].dedicatedHazardReserved=true;
  w.rooms[5].dedicatedHazard=true; // harmless marker from an earlier pass
  assert.deepEqual(run(w,1).map(q=>q.roomId),[5],"eligible reserved room precedes unreserved rooms");
}
for(const [floor,depth] of [[1,1],[1,2],[2,1],[7,1]]){
  const w=fixture();
  w.rooms[5].dedicatedHazardReserved=true;w.rooms[5].depth=depth;
  const q=run(w,floor);
  assert.ok(q.length>0&&q.every(h=>h.roomId!==5),"shallow reservation cannot override gentle opening");
}
for(const flag of ["sanctuary","sigilRoom","spiderNest"]){
  const w=fixture();
  w.rooms[5].dedicatedHazardReserved=true;w.rooms[5][flag]=true;
  const q=run(w,1);
  assert.equal(q.length,1);
  assert.ok(q.every(h=>h.roomId!==5),"reservation cannot override "+flag);
}
for(const field of ["generators","arenas","timedRooms"]){
  const w=fixture();w.rooms[5].dedicatedHazardReserved=true;
  const q=run(w,1,{[field]:[{roomId:5}]});
  assert.equal(q.length,1);assert.ok(q.every(h=>h.roomId!==5),"reservation cannot override "+field);
}
for(const field of ["trader","startShop","rescue","bloodClue","memoryPuzzle","sequenceTorchPuzzle","weightBridge","spiderNest"]){
  const w=fixture();w.rooms[5].dedicatedHazardReserved=true;
  const q=run(w,1,{[field]:{roomId:5}});
  assert.equal(q.length,1);assert.ok(q.every(h=>h.roomId!==5),"reservation cannot override "+field);
}
{
  const w=fixture();
  for(const id of [0,7])w.rooms[id].dedicatedHazardReserved=true;
  const q=run(w,12);
  assert.equal(q.length,4);assert.equal(new Set(q.map(h=>h.roomId)).size,4);
  assert.ok(q.every(h=>h.roomId!==0&&h.roomId!==7&&h.cells.length&&h.cells.every(c=>w.map[c.y]?.[c.x]===0)));
}
{
  const w=fixture();
  w.rooms[5].dedicatedHazardReserved=true;
  // No valid floor cell anywhere: a forced compact fallback would violate safety.
  w.map=w.map.map(row=>row.map(()=>1));
  assert.deepEqual(run(w,12),[],"impossible layouts must never fabricate a hazard cell");
}
assert.match(
  systems,
  /const sigilChoices=world\.rooms\.filter\(r=>r\.optional&&!r\.dedicatedHazardReserved\)/,
  "Sigil annex selection must not claim a room reserved for a dedicated hazard"
);
assert.match(
  systems,
  /const traderRoom=\[\.\.\.world\.rooms\]\.filter\(r=>r\.optional&&!r\.sanctuary&&r\.id!==host\.sigilRoomId&&!r\.dedicatedHazardReserved\)/,
  "preferred hidden-trader room selection must not claim a dedicated-hazard reservation"
);
assert.match(
  systems,
  /const traderRoom=\[\.\.\.world\.rooms\]\.filter\(r=>r\.optional&&!r\.sanctuary&&r\.id!==host\.sigilRoomId&&!r\.dedicatedHazardReserved\)[\s\S]*\|\|featureRooms\.find\(r=>!r\.sanctuary&&r\.id!==world\.exitRoomId&&!r\.dedicatedHazardReserved\)\|\|null;/,
  "hidden trader fallback must stay outside rooms reserved for dedicated hazards"
);
assert.doesNotMatch(
  systems,
  /const traderRoom=[^\n]*\|\|rooms\[rooms\.length-1\]/,
  "hidden trader fallback must not reclaim a reserved mandatory room"
);
assert.match(
  systems,
  /fallbackHazardRooms=reservedHazardRooms\.length\+primaryHazardRooms\.length>=count\?\[\]:/,
  "fallback hazard rooms must only be considered when reserved and primary rooms are insufficient"
);
assert.match(
  systems,
  /R67: ordinary single-tile FIRE\/SPIKE\/SHOCK traps are retired[\s\S]*host\.traps=\[\];/,
  "R67 base decoration must leave the ordinary procedural trap collection empty"
);
assert.match(
  stage6,
  /hostState\.traps=\[\];[\s\S]*ensureDedicatedHazard\(worldState,hostState,runState,profile,seed\)/,
  "Stage 6 must clear retired ordinary traps and preserve only the dedicated hazard-room path"
);
assert.doesNotMatch(
  stage6,
  /reconcileTrapFamilies\(hostState,seed,worldState,\{\.\.\.profile,floor\}\);/,
  "Stage 6 must not restore FIRE, SPIKE or SHOCK procedural trap families"
);
assert.match(
  reporter,
  /row\?\.active===true&&Number\(row\?\.hitCooldown\|\|0\)<=0/,
  "dedicated hazard contacts under the normal hit cooldown must not be reported as missed damage"
);
assert.match(
  reporter,
  /damageObserved=Boolean\(exactSignal\)/,
  "trap polling must require exact player-and-contact evidence"
);
assert.match(
  reporter,
  /signal\.playerId===String\(before\?\.playerId\|\|""\)[\s\S]*signal\.x===Number\(before\?\.x\)&&signal\.y===Number\(before\?\.y\)/,
  "movement-boundary diagnostics must be tied to the exact player and cell"
);
assert.match(
  shop,
  /if\(shopVisible\(\)&&serial===before&&revisionNow\(\)<=beforeRevision\)fallbackFeedback\(id\)/,
  "successful purchases must not be overwritten by a post-purchase INVENTORY FULL or price blocker"
);
assert.match(shop,/INVENTORY FULL/);

console.log("Dungeon Carnage R69 post-merge blocker regression contract passed.");
