import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {blobSha} from './patch-game-renderer.mjs';
const input=process.argv[2],n=Number(process.argv[3]||100),start=Number(process.argv[4]||0);
const read=name=>fs.readFileSync(path.join(input,name),'utf8');
const dialogue=read('v10-41-stage8-npc-dialogue.js'),play=read('game-play.js');
assert.equal(blobSha(dialogue),'ed25facef4a8d82d614166950a7ee612046cd23c');assert.equal(blobSha(play),'01aa7056cb839c49ee6f83cb5327d8b954840098');
const ctx=vm.createContext({window:{},localStorage:{getItem(){return null},setItem(){}},console});
for(const name of ['config.js','progression.js','world.js','v10-42-r7-room-objective-director.js','v10-42-r8-breakable-interaction-director.js','v10-42-r10-breakable-objective-runtime.js','systems.js','v10-42-stage6-zone-gameplay.js','v10-42-r15-npc-expansion.js','v10-42-stage7-npc-merchant.js','v10-42-r115-floor-trials.js','v10-42-r94-enemy-identity.js'])vm.runInContext(read(name),ctx,{filename:name});
const {CCGWorld:W,CCGSystems:SYS,CCGProgression:PGR}=ctx.window;ctx.W=W;
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert(i>=0&&j>i);return s.slice(i,j)};
vm.runInContext(cut(dialogue,'const lines=Object.freeze','  function soloDungeon') .split('\n  function ')[0] + '\n'+cut(dialogue,'function environmentalEligible(','  function currentFloorNumber(')+cut(play,'function r417NpcAt(','function r417BumpNpc('),ctx);
const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
const oldTrial=(world,host,p)=>dirs.map(([dx,dy])=>({x:p.x+dx,y:p.y+dy})).filter(q=>W.walkable(world.map,q.x,q.y,host)&&!W.doorAt(host,q.x,q.y)&&!W.chestAt(host,q.x,q.y)&&!host.enemies.some(e=>e.alive&&e.x===q.x&&e.y===q.y)&&!host.shops.some(s=>s.active&&s.x===q.x&&s.y===q.y));
const actual=(world,host,q)=>ctx.r417PlayerWalkable(world.map,q.x,q.y,host);
let bad=0,noLegal=0,npcOrGenerator=0,alternative=0,none=0,realMoveProofs=0;
vm.runInContext(cut(play,'function movePlayer(','function dashPlayer('),ctx);
function verifyMovement(world,host,from,to){
 const p={...from,health:10,dir:{x:0,y:1},id:'P1'};
 Object.assign(ctx,{world,host,mode:'playing',p1:p,p2:null,S:{sfx(){}},P:{cyan:'cyan'},r417BumpNpc(){throw Error('fixture selected NPC')},weightBridgeBlocks(_p,x,y){assert(!host.weightBridge?.pitTiles?.some(q=>q.x===x&&q.y===y));assert(!host.weightBridge?.bridgeTiles?.some(q=>q.x===x&&q.y===y));return false},tryDoor(_p,x,y){assert(!W.doorAt(host,x,y));return true},tryChest(_p,x,y){assert(!W.chestAt(host,x,y));return true},requestCollect(){},updateRoomMessage(){},reveal(){},movementTriggers(){},collideWithEnemy(){throw Error('fixture selected enemy')},hurtPlayer(){throw Error('fixture selected stalker')},floorComplete(){throw Error('fixture selected exit')},showToast(){},burst(){}});
 ctx.movePlayer(p,to.x-from.x,to.y-from.y);
 assert.equal(p.x,to.x);assert.equal(p.y,to.y);realMoveProofs++;
}
for(let i=start;i<start+n;i++){
 const seed='R489-stage8-fixture-'+i,run=PGR.makeRun({seed});run.floor=1;ctx.run=run;
 const world=W.generate(PGR.floorSeed(run));world.floor=1;const host=W.createHostState(world);SYS.decorate(world,host,run);
 W.reconcileSolidFurniture(world,host);W.placeWoodenObjectives(world,host);SYS.prepareSanctuaryPads(world,host);SYS.prepareSanctuaryResident(world,host,run);
 const roomTiles=room=>{const list=[];for(let y=room.y;y<=room.y+room.h;y++)for(let x=room.x;x<=room.x+room.w;x++)if(W.walkable(world.map,x,y,host))list.push({x,y});return list};
 const eligible=world.rooms.filter(ctx.environmentalEligible).map(room=>({room,tiles:roomTiles(room)})).filter(row=>row.tiles.length);
 if(!eligible.length){none++;continue}
 const first=eligible[0],p=first.tiles[0],old=oldTrial(world,host,p),legal=old.filter(q=>actual(world,host,q));
 if(!legal.length){bad++;if(!old.length)noLegal++;else npcOrGenerator++;
  const safe=(room,q)=>W.roomAt(world,q.x,q.y)===room.id&&actual(world,host,q)&&!W.doorAt(host,q.x,q.y)&&!W.chestAt(host,q.x,q.y)&&!host.enemies.some(e=>e.alive&&e.x===q.x&&e.y===q.y)&&!host.shops.some(e=>e.active&&e.x===q.x&&e.y===q.y)&&!(host.stalker?.awake&&host.stalker.x===q.x&&host.stalker.y===q.y)&&!(world.exit?.x===q.x&&world.exit?.y===q.y)&&![...(host.weightBridge?.pitTiles||[]),...(host.weightBridge?.bridgeTiles||[])].some(t=>t.x===q.x&&t.y===q.y);
  const step=(room,q)=>dirs.map(([dx,dy])=>({x:q.x+dx,y:q.y+dy})).find(t=>safe(room,t));
  const row=eligible.find(r=>r.tiles.some(q=>safe(r.room,q)&&step(r.room,q)));
  const from=row?.tiles.find(q=>safe(row.room,q)&&step(row.room,q)),to=from&&step(row.room,from);
  if(row){alternative++;verifyMovement(world,host,from,to)}
  if(bad<=8)console.log(JSON.stringify({seed,room:first.room.id,p,oldCandidates:old.map(q=>({...q,npc:ctx.r417NpcAt(host,q.x,q.y)?.kind||null,generator:Boolean(W.generatorAt(host,q.x,q.y))})),legal:legal.length,alternative:row?{room:row.room.id,tile:from,target:to}:null,neighbours:dirs.map(([dx,dy])=>{const q={x:p.x+dx,y:p.y+dy};return {...q,walkable:W.walkable(world.map,q.x,q.y,host),door:!!W.doorAt(host,q.x,q.y),chest:!!W.chestAt(host,q.x,q.y),enemy:host.enemies.some(e=>e.alive&&e.x===q.x&&e.y===q.y),shop:host.shops.some(s=>s.active&&s.x===q.x&&s.y===q.y)}})}));
 }
}
console.log(JSON.stringify({worlds:n,noEligible:none,originalFixtureWithoutLegalMove:bad,noGenericCandidate:noLegal,allGenericCandidatesBlockedByNpcOrGenerator:npcOrGenerator,alternativeExists:alternative,realMoveProofs},null,2));
