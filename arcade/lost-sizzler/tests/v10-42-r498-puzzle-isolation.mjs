import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const source=readFileSync(new URL("../js/game-play.js",import.meta.url),"utf8");
const start=source.indexOf("function startMemoryPuzzle("),end=source.indexOf("function weightBridgeCell(",start);
assert.ok(start>0&&end>start);
const script=new vm.Script(source.slice(start,end));
for(const chamber of ["memory-basics","torch-basics"]){
  for(const scenario of ["lesson","campaign","stale-run","wrong-world","wrong-fixture","wrong-chamber","wrong-room","wrong-id"]){
    const p={id:"P1",x:3,y:4},torch={dir:"E",x:3,y:4,lit:false};
    const id="test-puzzle",roomId=4;
    const z={id,roomId,failures:0,solved:false,phase:"input",inputIndex:0,progress:0,
      sequence:chamber==="memory-basics"?[0,2,1]:["N","E","S","W"],torches:[torch]};
    const f={id:chamber,roomId,puzzleId:id};
    const host={trainingFixture:f,enemies:[],revision:0,memoryPuzzle:z,sequenceTorchPuzzle:z};
    const world={r413Training:true},run={tutorialSandbox:true,trainingChamber:chamber};
    if(scenario==="campaign"){delete host.trainingFixture;delete world.r413Training;delete run.tutorialSandbox;delete run.trainingChamber}
    if(scenario==="stale-run")run.tutorialSandbox=false;
    if(scenario==="wrong-world")world.r413Training=false;
    if(scenario==="wrong-fixture")f.id="combat-basics";
    if(scenario==="wrong-chamber")run.trainingChamber="merchant-basics";
    if(scenario==="wrong-room")f.roomId=3;
    if(scenario==="wrong-id")f.puzzleId="old";
    const waves=[],messages=[];
    const context=vm.createContext({host,world,run,localPlayers:()=>[p],W:{roomAt:()=>roomId},
      S:{sfx(){}},showToast:(title,body)=>messages.push(body),
      spawnPuzzleAmbush:(room,player,count,prefix)=>{waves.push([room,count,prefix]);return count}});
    script.runInContext(context);
    const memory=chamber==="memory-basics";
    assert.equal(memory?context.activateMemoryTile(p,2):context.activateSequenceTorch(torch,p),false);
    assert.equal(z.failures,1);assert.equal(z.solved,false);
    assert.deepEqual(waves,scenario==="lesson"?[]:[[roomId,1,memory?"memory-fail":"torch-fail"]],chamber+" "+scenario);
    if(scenario==="lesson")assert.doesNotMatch(messages.join(" "),/Floor 2|guardian|monster/i);
  }
}
console.log("PASS 16 puzzle retry, campaign penalty and stale-state cases");


// Exercise the actual campaign reinforcement owner and canonical placement
// functions. The fixture supplies only world collision and player inputs;
// the reserved-footprint, solid-NPC and enemy-spawn logic is real source.
function verifyReinforcementPlacement(src,systemsSrc,assert){
  const slice=(s,a,b)=>{
    const i=s.indexOf(a),j=s.indexOf(b,i);
    assert.ok(i>=0&&j>i,a);return s.slice(i,j);
  };
  const footprint=new Function("host","cell",slice(systemsSrc,
    "function lootForbiddenCells(","function uniquePush(")+";return lootForbiddenCells(host);");
  const build=new Function("world","host","run","localPlayers","W","SYS","Math",
    slice(src,"function r417NpcAt(","function r417BumpNpc(")+
    slice(src,"function r422ForbiddenLootCell(","function r423LocalLootCell(")+
    slice(src,"function puzzleFloorCells(","function triggerBloodClue(")+
    ";return spawnPuzzleAmbush;");
  const coord=(x,y)=>({x,y}),key=q=>q.x+","+q.y;
  const world={rooms:[{id:0,x:0,y:0,w:7,h:7}],map:Array.from({length:8},()=>Array(8).fill(0)),
    start:coord(1,3),exit:coord(2,3)};
  const p={...coord(1,1),id:"P1",health:6},p2={...coord(1,2),id:"P2",health:6};
  const host={revision:0,enemies:[{...coord(2,2),alive:true},{...coord(6,6),alive:false}],
    doors:[coord(4,1)],traps:[coord(3,1)],items:[{...coord(5,1),active:true}],
    chests:[{...coord(6,1),active:false}],generators:[{...coord(3,2),alive:true}],
    deathCaches:[{...coord(4,2),active:true}],switches:[{...coord(5,2),active:true}],
    shrines:[{...coord(6,2),active:true}],r349Questgiver:coord(3,3),
    r414Residents:[{...coord(4,3),active:true}],shops:[{...coord(5,3),active:true}],
    rescue:{...coord(6,3),following:true},memoryPuzzle:{activator:coord(1,4),tiles:[coord(2,1),coord(2,4)]},
    sequenceTorchPuzzle:{torches:[coord(3,4)]},hazardRooms:[{cells:[coord(4,4)]}],
    guardian:{...coord(5,4),alive:true},stalker:{...coord(6,4),alive:true},
    weightBridge:{pitTiles:[coord(1,5)],bridgeTiles:[coord(2,5)]}};
  world.map[5][3]=1;
  const W={playerWalkable:(map,x,y)=>map[y]?.[x]===0&&!(x===4&&y===5)};
  const SYS={lootForbiddenCells:h=>footprint(h,(x,y)=>x+","+y)};
  const math=Object.create(Math);math.random=()=>0;
  const spawn=build(world,host,{floor:14},()=>[p,p2],W,SYS,math);
  const forbidden=new Set(["1,1","1,2","2,2","4,1","3,1","5,1","6,1","3,2","4,2","5,2","6,2",
    "1,3","2,3","3,3","4,3","5,3","6,3","1,4","2,1","2,4","3,4","4,4","5,4","6,4","1,5","2,5","3,5","4,5"]);
  const before=host.enemies.length;
  const count=spawn(0,p,40,"memory-fail");
  const made=host.enemies.slice(before);
  assert.equal(count,36-forbidden.size);
  assert.equal(made.length,count);
  assert.equal(new Set(made.map(key)).size,count);
  for(const e of made){
    assert.ok(!forbidden.has(key(e)),key(e));
    assert.equal(e.puzzleSpawn,true);assert.equal(e.alive,true);
    assert.equal(e.lastSeen.x,p.x);assert.equal(e.lastSeen.y,p.y);
    assert.ok(["scout","ambusher","hunter","charger"].includes(e.kind));
  }
  assert.equal(host.revision,1);
  assert.equal(spawn(0,p,3,"boss-f14-phase3"),0);
  assert.equal(host.enemies.length,before+count);
  assert.equal(spawn(99,p,1,"torch-fail"),0);
}
const reinforcementSystems=readFileSync(new URL("../js/systems.js",import.meta.url),"utf8");
verifyReinforcementPlacement(source,reinforcementSystems,assert);
console.log("PASS campaign reinforcement placement: reserved cells, solid NPCs, distinct spawn cells and exhausted room");

 // Generator reinforcement also uses the canonical hazard footprint.
 // A generator adjacent to puzzle controls or a dormant reward must wait
 // if every exit is reserved; an available ordinary tile remains usable.
function verifyGeneratorControlReservation(src,systemsSrc,assert){
  const slice=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i,a);return s.slice(i,j);};
  const footprint=new Function("host","cell",slice(systemsSrc,
    "function lootForbiddenCells(","function uniquePush(")+";return lootForbiddenCells(host);");
  const helper=src.includes("function r516ReserveReinforcementControls(")?
    slice(src,"function r516ReserveReinforcementControls(","function spawnPuzzleAmbush("):"";
  const build=new Function("world","host","run","localPlayers","allPlayers","W","SYS","C","S","Math","generatorIlluminated",
    helper+slice(src,"function pruneDeadGeneratorReinforcements(","function updateRescue(")+";return updateGenerators;");
  const q=(x,y)=>({x,y}),p={...q(1,1),id:"P1",health:5};
  function fixture(change=()=>{}){
    const g={...q(3,3),id:"gen0",alive:true,powered:true,spawnCooldown:0};
    const host={revision:0,generators:[g],enemies:[],memoryPuzzle:{activator:q(4,3),tiles:[q(2,3)]},
      sequenceTorchPuzzle:{torches:[q(3,4)]},chests:[{...q(3,2),active:false}]};
    const world={map:Array.from({length:7},()=>Array(7).fill(0)),start:q(0,0),exit:q(6,6)};
    const W={walkable:(map,x,y)=>map[y]?.[x]===0,sameRoom:()=>true};
    const SYS={lootForbiddenCells:h=>footprint(h,(x,y)=>x+","+y),inSanctuary:()=>false};
    const math=Object.create(Math);math.random=()=>0;
    const sounds=[];change(host,world,g,SYS);
    const step=build(world,host,{floor:13},()=>[p],()=>[p],W,SYS,{dungeon:{generatorSpawnCap:3}},
      {sfx:s=>sounds.push(s)},math,()=>true);
    step(1);return {host,g,sounds,step};
  }
  let s=fixture();assert.equal(s.host.enemies.length,0,"all four control/reward cells must remain clear");
  assert.equal(s.host.revision,0);assert.equal(s.g.spawnTotal,undefined);assert.equal(s.sounds.length,0);
  assert.ok(s.g.spawnCooldown>0);
  const releases=[
    [h=>delete h.memoryPuzzle.activator,4,3],
    [h=>h.memoryPuzzle.tiles=[],2,3],
    [h=>h.sequenceTorchPuzzle.torches=[],3,4],
    [h=>h.chests=[],3,2]
  ];
  for(const [release,x,y] of releases){
    s=fixture(release);assert.equal(s.host.enemies.length,1);
    const e=s.host.enemies[0];assert.equal(e.x,x);assert.equal(e.y,y);
    assert.equal(e.hp,15);assert.equal(e.generatorId,"gen0");assert.equal(e.generatorSpawnOrdinal,1);
    assert.equal(s.g.spawnTotal,1);assert.equal(s.host.revision,1);assert.equal(s.sounds.length,1);
    s.g.spawnCooldown=0;s.step(1);assert.equal(s.host.enemies.length,1,"living reinforcement occupies the only safe cell");
    assert.equal(s.g.spawnTotal,1);
  }
  for(const block of [
    h=>h.traps=[q(4,3)],h=>h.doors=[{...q(4,3),open:true,locked:false}],
    h=>h.hazardRooms=[{cells:[q(4,3)]}],h=>h.items=[{...q(4,3),active:true}],
    h=>h.r349Questgiver=q(4,3),h=>h.rescue={...q(4,3),following:true},
    (h,w)=>w.map[3][4]=1,(h,w,g,SYS)=>SYS.inSanctuary=(_w,x,y)=>x===4&&y===3
  ]){
    s=fixture((h,w,g,SYS)=>{delete h.memoryPuzzle.activator;block(h,w,g,SYS);});
    assert.equal(s.host.enemies.length,0);assert.equal(s.host.revision,0);
  }
  s=fixture(h=>{delete h.memoryPuzzle.activator;h.enemies=Array.from({length:3},(_,i)=>({...q(i,0),alive:true,generatorId:"gen0"}));});
  assert.equal(s.host.enemies.length,3);assert.equal(s.g.spawnTotal,undefined);
}
verifyGeneratorControlReservation(source,reinforcementSystems,assert);
console.log("PASS generator reinforcement: puzzle controls, dormant rewards, safe fallback and existing cap");
