import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const core=fs.readFileSync(new URL('../js/game-core.js',import.meta.url),'utf8');
const systems=fs.readFileSync(new URL('../js/systems.js',import.meta.url),'utf8');
const C={worldHeight:64,worldWidth:64};
const walk=(map,x,y,h)=>map[y]?.[x]===0&&!(h?.doors||[]).some(d=>d.x===x&&d.y===y&&(d.locked||!d.open));
const W={hashString:()=>12134,roomAt:(w,x,y)=>w.rooms.find(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)?.id??-1,playerWalkable:walk,walkable:walk};
const ctx=vm.createContext({window:{CCG_CONFIG:C,CCGWorld:W,CCGProgression:{}},W,C,trainingChamberPlan:id=>({title:id,copy:'Practice instructions'})});
if(process.env.CCG_WORLD_SOURCE){vm.runInContext(fs.readFileSync(process.env.CCG_WORLD_SOURCE,"utf8"),ctx);ctx.W=ctx.window.CCGWorld;}
vm.runInContext(systems,ctx);ctx.SYS=ctx.window.CCGSystems;
const slice=(a,b)=>core.slice(core.indexOf('function '+a+'('),core.indexOf('function '+b+'('));
vm.runInContext(slice('r413TrainingLayout','r413InstructorInteraction')+slice('prepareTrainingRescue','trainingRescueObjective')+slice('prepareTrainingSanctuary','seedTrainingSanctuary'),ctx);
const k=q=>q.x+','+q.y;
for(const id of ['secret-basics','bridge-basics','sanctuary-basics','rescue-basics']){
 const run={tutorialSandbox:true,trainingChamber:id};
 const {world:w,host:h}=ctx.r413TrainingLayout('seed',run);
 assert.equal(w.map[w.exit.y][w.exit.x],1,id+" no phantom exit");
 assert.equal(h.enemies.length,0,id);assert.equal(h.generators.length,0,id);assert.equal(h.shops.length,0,id);
 let spawn;
 if(id==='secret-basics'){
   spawn=ctx.SYS.prepareTrainingSecret(w,h,run);assert.ok(spawn);assert.equal(h.doors.length,1);assert.equal(h.chests.length,1);assert.equal(h.doors[0].hidden,true);assert.equal(w.rooms.length,1);
   assert.equal(ctx.W.playerWalkable(w.map,23,14,h),false);
 }else if(id==='bridge-basics'){
   spawn=ctx.SYS.prepareTrainingBridge(w,h,run);assert.ok(spawn);assert.equal(h.weightBridge.bridgeTiles.length,3);assert.equal(h.switches.length,1);assert.equal(h.chests.length,1);assert.equal(w.rooms.length,1);
 }else {
   spawn=id==='rescue-basics'?ctx.prepareTrainingRescue(w,h,run):ctx.prepareTrainingSanctuary(w,h,run);
   assert.ok(spawn,id+' spawn');assert.equal(w.rooms.length,2);assert.equal(w.sanctuaryPads.length,1);
   assert.equal(ctx.SYS.inSanctuary(w,spawn.x,spawn.y),false);
   const pad=w.sanctuaryPads[0];assert.ok(ctx.SYS.sanctuaryPadAt(w,h,pad.x,pad.y));
   assert.ok(ctx.SYS.pathStep(w,h,spawn,pad,true));
   if(id==='rescue-basics'){assert.ok(h.rescue);assert.equal(ctx.SYS.inSanctuary(w,h.rescue.x,h.rescue.y),false);assert.ok(ctx.SYS.pathStep(w,h,h.rescue,pad,true));}
 }
 assert.equal(h.trainingFixture.id,id);
 assert.ok(ctx.r413InstallInstructor(w,h,run,spawn),id+' instructor');
 const npc=h.r413Instructor;
 assert.equal(Math.abs(npc.x-spawn.x)+Math.abs(npc.y-spawn.y),1);
 assert.ok(!ctx.SYS.lootForbiddenCells(h).has(k(npc)));
 assert.ok([h.rescue,...(h.trainingFixture.route||[]),...w.sanctuaryPads,...h.chests,...h.switches].filter(Boolean).every(q=>k(q)!==k(npc)));
}
const render=fs.readFileSync(new URL('../js/game-render.js',import.meta.url),'utf8'),play=fs.readFileSync(new URL('../js/game-play.js',import.meta.url),'utf8');
assert.ok(render.includes('if(world.r413Training&&world.exitRoomId<0)return;'));
assert.ok(play.includes('if((!world.r413Training||world.exitRoomId>=0)&&nx===world.exit.x&&ny===world.exit.y)'));
console.log('R452 four authored refuge, rescue, secret and bridge fixtures PASS');
