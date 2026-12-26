import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";
import vm from "node:vm";

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,"..");
const play=fs.readFileSync(path.join(root,"js/game-play.js"),"utf8");

assert.match(play,/function furnitureAmbushCell\(blocker,attacker\)/,
  "furniture ambushes must choose a separate adjacent spawn cell");
assert.match(play,/\[\[1,0\],\[-1,0\],\[0,1\],\[0,-1\]\]/,
  "furniture ambushes must search cardinal cells beside the destroyed prop");
assert.match(play,/r429LootCellValid\(q\.x,q\.y,footprint\)/,
  "furniture ambush spawn must use the canonical safe placement owner");
assert.match(play,/!localPlayers\(\)\.some\(p=>p&&p\.x===q\.x&&p\.y===q\.y\)/,
  "furniture ambush spawn cell must never overlap the player");
assert.match(play,/x:spawn\.x,y:spawn\.y/,
  "spawned furniture enemy must use the resolved adjacent floor cell");
assert.doesNotMatch(play,/x:blocker\.x,y:blocker\.y,kind,hp,maxHp:hp,alive:true,aiState:"chase"/,
  "furniture enemy must not materialise inside the destroyed prop tile");
assert.match(play,/FURNITURE AMBUSH — \$\{enemyName\}/,
  "ambush feedback must identify the released enemy");
assert.match(play,/was hiding behind the \$\{blocker\.type\}/,
  "ambush copy must describe the enemy emerging from behind furniture");

// Exercise the actual source owners, including trap footprint and NPC checks.
const read=name=>fs.readFileSync(path.join(root,"js",name),"utf8");
const ctx=vm.createContext({window:{},localStorage:{getItem(){return null},setItem(){}},
  md:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)});
for(const name of ["config","world","progression","systems"])
  vm.runInContext(read(name+".js"),ctx,{filename:name+".js"});
Object.assign(ctx,{W:ctx.window.CCGWorld,SYS:ctx.window.CCGSystems,
  world:{map:Array.from({length:13},()=>Array(13).fill(0)),
    rooms:[{id:0,x:1,y:1,w:10,h:10}],start:{x:1,y:1},exit:{x:11,y:11}},
  host:{items:[],chests:[],enemies:[],doors:[],traps:[],blockingDecor:[]},
  p1:{x:4,y:5,health:10}});
ctx.localPlayers=()=>[ctx.p1];
const section=(a,b)=>{const i=play.indexOf(a),j=play.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return play.slice(i,j)};
vm.runInContext(section("function r417NpcAt(","function r417BumpNpc(")+
  section("function r422ForbiddenLootCell(","function bossRewardCell(")+
  section("function furnitureAmbushCell(","function furnitureAmbush("),ctx);
const prop={x:5,y:5,type:"barrel",roomId:0},right={x:6,y:5},south={x:5,y:6},north={x:5,y:4};
const key=q=>q&&q.x+","+q.y;
const pick=()=>key(ctx.furnitureAmbushCell(prop,ctx.p1));
assert.equal(pick(),"6,5","retain farthest-first legal adjacent spawning");
const blockers=[
  ()=>{ctx.host.traps=[right]},
  ()=>{ctx.host.doors=[{...right,open:true,locked:false}]},
  ()=>{ctx.host.hazardRooms=[{cells:[right]}]},
  ()=>{ctx.host.rareVortexPit={cells:[right]}},
  ()=>{ctx.host.boulderTrap={start:{x:6,y:4},end:{x:6,y:6}}},
  ()=>{ctx.host.items=[{...right,active:true}]},
  ()=>{ctx.host.chests=[{...right,active:true}]},
  ()=>{ctx.host.enemies=[{...right,alive:true}]},
  ()=>{ctx.host.generators=[{...right,alive:true}]},
  ()=>{ctx.host.r349Questgiver={...right,active:true}},
  ()=>{ctx.world.exit=right},
];
for(const arrange of blockers){
  ctx.host={items:[],chests:[],enemies:[],doors:[],traps:[],blockingDecor:[]};
  ctx.world.exit={x:11,y:11};arrange();
  assert.notEqual(pick(),"6,5","blocked adjacent tile must not be selected");
  assert.ok(pick(),"another valid neighbouring tile should remain usable");
}
ctx.world.exit={x:11,y:11};
ctx.host={traps:[right],chests:[{...south,active:true}],r349Questgiver:{...north,active:true}};
assert.equal(pick(),null,"no safe neighbour: skip the ambush instead of overlapping the player");
ctx.host={rareVortexPit:{cells:[right]}};
assert.ok(ctx.SYS.lootForbiddenCells(ctx.host).has("6,5"),"real vortex footprint must also forbid loot");
assert.notEqual(key(ctx.r433ReachableLootCell(right,ctx.p1)),"6,5","guaranteed rewards must not fall into a real vortex");
console.log("Dungeon R79 furniture ambush placement and R472 safe loot regression checks passed.");
