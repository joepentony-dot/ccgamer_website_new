import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../js/game-play.js",import.meta.url),"utf8");
const systems=readFileSync(new URL("../js/systems.js",import.meta.url),"utf8");
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const footprint=new Function('const cell=(x,y)=>x+","+y;'+cut(systems,"  function lootForbiddenCells(","  function uniquePush(")+"return lootForbiddenCells;")();
const create=new Function("state","footprint",
  cut(source,"function r516ReserveReinforcementControls(","function spawnPuzzleAmbush(")+
  cut(source,"function updateGenerators(","function updateRescue(")+`
const {host,world,players,remote,sounds}=state,run={floor:12};
const C={dungeon:{generatorSpawnCap:2}},SYS={lootForbiddenCells:footprint,inSanctuary:(_,x,y)=>world.sanctuary.some(q=>q.x===x&&q.y===y)};
const W={walkable:(_,x,y)=>!world.walls.some(q=>q.x===x&&q.y===y),sameRoom:()=>false};
const localPlayers=()=>players,allPlayers=()=>[...players,...remote],S={sfx:x=>sounds.push(x)};
const generatorIlluminated=()=>true,pruneDeadGeneratorReinforcements=()=>0;
return updateGenerators;
`);
const east={x:6,y:5},west={x:4,y:5},north={x:5,y:4},south={x:5,y:6};
function fixture(){
 const state={host:{generators:[{id:"g",x:5,y:5,alive:true,powered:true,spawnCooldown:0}],enemies:[],revision:0},world:{map:[],walls:[],sanctuary:[]},players:[],remote:[],sounds:[]};
 return {...state,step:create(state,footprint),g:state.host.generators[0]};
}
const cases=[
 ["open doorway",f=>f.host.doors=[{...east,open:true}]],
 ["inactive gallery",f=>f.host.hazardRooms=[{cells:[east],cleared:true}]],
 ["floor trap",f=>f.host.traps=[east]],
 ["wind tunnel",f=>f.host.spiderNest={corridorCells:[east]}],
 ["bridge pit",f=>f.host.weightBridge={pitTiles:[east],rebuilt:true}],
 ["unbuilt bridge",f=>f.host.weightBridge={bridgeTiles:[east]}],
 ["vortex",f=>f.host.rareVortexPit={cells:[east]}],
 ["boulder path",f=>f.host.boulderTrap={start:{x:6,y:4},end:{x:6,y:6}}],
 ["questgiver",f=>f.host.r349Questgiver={...east,active:true}],
 ["resident",f=>f.host.r414Residents=[{...east,active:true}]],
 ["NPC",f=>f.host.npcs=[{...east,active:true}]],
 ["switch",f=>f.host.switches=[{...east,active:true}]],
 ["remote player",f=>f.remote.push(east)],
 ["local player",f=>f.players.push(east)],
 ["entry",f=>f.world.start=east],
 ["exit",f=>f.world.exit=east],
 ["healing pad",f=>f.world.sanctuaryPads=[east]],
 ["sanctuary",f=>f.world.sanctuary=[east]],
 ["wall",f=>f.world.walls=[east]],
 ["loot",f=>f.host.items=[{...east,active:true}]],
 ["inactive chest",f=>f.host.chests=[{...east,active:false}]],
 ["memory activator",f=>f.host.memoryPuzzle={activator:east}],
 ["memory pad",f=>f.host.memoryPuzzle={tiles:[east]}],
 ["sequence torch",f=>f.host.sequenceTorchPuzzle={torches:[east]}],
 ["chest",f=>f.host.chests=[{...east,active:true}]],
];
for(const [name,configure] of cases){
 const f=fixture();configure(f);f.step(1);
 assert.equal(f.host.enemies.length,1,name);
 assert.deepEqual({x:f.host.enemies[0].x,y:f.host.enemies[0].y},west,name);
 assert.equal(f.g.spawnTotal,1,name);assert.equal(f.host.revision,1,name);
}
let f=fixture();f.host.doors=[{...east,open:true}];f.host.hazardRooms=[{cells:[west,north]}];f.host.r349Questgiver={...south};f.step(1);
assert.equal(f.host.enemies.length,0);assert.equal(f.g.spawnTotal,undefined);assert.equal(f.host.revision,0);assert.ok(f.g.spawnCooldown>0);
f.host.r349Questgiver.active=false;f.g.spawnCooldown=0;f.step(1);assert.deepEqual({x:f.host.enemies[0].x,y:f.host.enemies[0].y},south);
f=fixture();f.host.enemies=[{generatorId:"g",alive:true},{generatorId:"g",alive:true}];f.step(1);assert.equal(f.host.enemies.length,2);assert.equal(f.g.spawnTotal,undefined);
f=fixture();f.host.r349Questgiver={...east,active:false};f.host.weightBridge={bridgeTiles:[east],rebuilt:true};f.step(1);assert.deepEqual({x:f.host.enemies[0].x,y:f.host.enemies[0].y},east);
console.log("R492 generator spawn reservations PASS (25 exclusions, blocked retry, population cap, released space)");

// A loose supply on an ordinary threshold behind a destructible crate was
// stranded on floor five. Reaching a real lock must still stop the proof.
{
  const repair=new Function("W","lootForbiddenCells",'const DIRS=[[1,0],[-1,0],[0,1],[0,-1]],cell=(x,y)=>x+","+y;'+
    cut(systems,"  function r490RepairDoorwayPickups(","\n  }\n")+"\n  }\nreturn r490RepairDoorwayPickups;")({
      roomAt:()=>0,playerWalkable:(map,x,y,h)=>map[y]?.[x]===0&&!h.blockingDecor.some(q=>q.x===x&&q.y===y)&&!h.doors.some(q=>q.x===x&&q.y===y&&!q.open)
    },footprint);
  for(const scenario of ["loose","locked","secret","owner","wall","key","optional","gate"]){
    const door={id:"room",type:"room",x:5,y:1,roomId:0,locked:scenario==="locked",hidden:scenario==="secret"};
    const doors=[door];if(scenario==="gate")doors.push({x:3,y:1,type:"bronze",locked:true});
    const item={id:"p25",x:5,y:1,kind:scenario==="key"?"key":"rapid",active:true};
    if(scenario==="owner")item.roomId=0;
    const h={items:[item],doors,blockingDecor:[{x:2,y:1,type:"crate",hp:2,structural:scenario==="wall"}]};
    const w={map:[[],[1,0,0,0,0,0,0,1]],start:{x:1,y:1},rooms:[{id:0,optional:scenario==="optional"}]};
    const initial=JSON.stringify([doors,h.blockingDecor]);
    const result=repair(w,h);
    assert.equal(result.moved,Number(scenario==="loose"),scenario);
    assert.equal(item.x,scenario==="loose"?4:5,scenario);
    assert.equal(JSON.stringify([doors,h.blockingDecor]),initial);
  }
  console.log("R503 ordinary supply repair, intact crate, ownership and lock boundaries PASS");
}
