import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const core=fs.readFileSync(new URL('../js/game-core.js',import.meta.url),'utf8');
const systems=fs.readFileSync(new URL('../js/systems.js',import.meta.url),'utf8');
const isolate=core.slice(core.indexOf('function r413TrainingLayout('),core.indexOf('function r413InstructorInteraction('));
const W={hashString:()=>12134,roomAt:(w,x,y)=>w.rooms.find(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)?.id??-1,playerWalkable:(map,x,y)=>map[y]?.[x]===0};
const C={worldHeight:64,worldWidth:64};
const ctx=vm.createContext({window:{CCG_CONFIG:C,CCGWorld:W,CCGProgression:{}},W,C,trainingChamberPlan:id=>({title:id,copy:'Practice instructions'})});
vm.runInContext(systems,ctx);ctx.SYS=ctx.window.CCGSystems;vm.runInContext(isolate,ctx);
const cases={'quest-basics':'prepareTrainingQuest','wind-basics':'prepareTrainingWind','crossbow-basics':'prepareTrainingHazard','boulder-basics':'prepareTrainingHazard','memory-basics':'prepareTrainingPuzzle','torch-basics':'prepareTrainingPuzzle'};
for(const [id,helper] of Object.entries(cases)){
  const run={tutorialSandbox:true,trainingChamber:id};
  const {world:w,host:h}=ctx.r413TrainingLayout('seed',run);
  assert.equal(w.rooms.length,1,id);assert.equal(w.map.flat().filter(c=>c===0).length,id==="crossbow-basics"?143:117,id);
  assert.equal(h.enemies.length,0,id);assert.equal(h.generators.length,0,id);assert.equal(h.shops.length,0,id);
  const spawn=ctx.SYS[helper](w,h,run);assert.ok(spawn,id+' fixture');assert.equal(h.trainingFixture.id,id);
  assert.ok(ctx.r413InstallInstructor(w,h,run,spawn),id+' instructor');
  const npc=h.r413Instructor,k=q=>q.x+','+q.y;
  assert.equal(Math.abs(npc.x-w.start.x)+Math.abs(npc.y-w.start.y),3,id+' nearby briefing instructor');
  assert.ok(npc.x!==w.start.x&&npc.y!==w.start.y,id+' instructor off both initial movement lanes');
  assert.equal(npc.roomId,w.startRoomId,id+' briefing ownership');
  assert.notEqual(w.startRoomId,ctx.W.roomAt(w,spawn.x,spawn.y),id+' separate practice area');
  assert.ok(w.rooms.find(r=>r.id===w.startRoomId)?.trainingBriefing,id+' dedicated briefing room');
  assert.ok(w.edges.some(e=>e.a===w.startRoomId&&e.b===ctx.W.roomAt(w,spawn.x,spawn.y)&&e.path.every(q=>w.map[q.y][q.x]===0)),id+' walkable practice connection');
  const forbidden=ctx.SYS.lootForbiddenCells(h,h.weightBridge,false);
  const blocked=new Set([k(npc),...(h.r349Questgiver?[k(h.r349Questgiver)]:[])]);
  const queue=[w.start],seen=new Set([k(w.start)]);
  while(queue.length){const q=queue.shift();for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const n={x:q.x+dx,y:q.y+dy},key=k(n);if(!seen.has(key)&&!blocked.has(key)&&!forbidden.has(key)&&ctx.W.playerWalkable(w.map,n.x,n.y,h)){seen.add(key);queue.push(n)}}}
  const adjacent=q=>[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:q.x+dx,y:q.y+dy}));
  assert.ok(adjacent(w.start).every(q=>seen.has(k(q))),id+' all four initial movement directions safe and unblocked');
  assert.ok(adjacent(npc).some(q=>seen.has(k(q))),id+' solid instructor has accessible adjacent interaction tile');
  const ingress=w.edges.find(e=>e.a===w.startRoomId&&e.b===ctx.W.roomAt(w,spawn.x,spawn.y)).path;
  assert.ok(ingress.every(q=>seen.has(k(q))),id+' hazard-free route into practice room');
  if(id==='boulder-basics')assert.ok(seen.has(k(h.trainingFixture.escape)),id+' reachable safe escape tile');
  else if(id==='bridge-basics')assert.ok(h.switches.some(q=>seen.has(k(q))),id+' reachable bridge switch');
  else assert.ok(seen.has(k(spawn)),id+' hazard-free route to practice entrance');
  assert.ok([...forbidden].every(key=>{const [x,y]=key.split(',').map(Number);return ctx.W.roomAt(w,x,y)!==w.startRoomId}),id+' no hazards in briefing');
  assert.ok(!ctx.SYS.lootForbiddenCells(h).has(k(npc)),id+' hazard collision');
  const reserved=[h.r349Questgiver,h.trainingFixture.escape,h.trainingFixture.goal,h.memoryPuzzle?.activator,...(h.memoryPuzzle?.tiles||[]),...(h.sequenceTorchPuzzle?.torches||[]),...(h.spiderNest?.corridorCells||[]),...h.chests,...h.shrines,...h.items].filter(Boolean);
  assert.ok(reserved.every(q=>k(q)!==k(npc)),id+' fixture collision');
  if(id==='crossbow-basics'){
    assert.equal(h.hazardRooms[0].cells.length,20);
    assert.equal(h.trainingFixture.crossings.length,4);
    assert.deepEqual(Array.from(h.trainingFixture.crossings,q=>h.hazardRooms[0].cells.find(c=>c.y===q.y).group),[0,2,1,3]);
  }
  if(id==='boulder-basics')assert.ok(h.boulderTrap);
  if(id==='wind-basics')assert.equal(h.spiderNest.corridorCells.length,4);
  if(id==='memory-basics')assert.ok(h.memoryPuzzle.tiles.length>=3);
  if(id==='torch-basics')assert.equal(h.sequenceTorchPuzzle.torches.length,4);
  if(id==='quest-basics'){
    assert.equal(h.shrines.length,1);
    const giver=h.r349Questgiver;
    assert.equal(giver.roomId,w.startRoomId,'questgiver is in peaceful briefing');
    assert.notEqual(k(giver),k(npc));
    assert.ok([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>seen.has(k({x:giver.x+dx,y:giver.y+dy}))), 'solid questgiver has an accessible adjacent interaction tile');
  }
}
assert.equal(ctx.r413TrainingLayout('seed',{tutorialSandbox:false,trainingChamber:'quest-basics'}),null);
console.log('R451 six native isolated mechanism lessons and safe instructor placement PASS');
