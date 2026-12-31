import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=name=>fs.readFileSync(new URL('../js/'+name,import.meta.url),'utf8');
const core=read('game-core.js'),render=read('game-render.js'),trials=read('v10-42-r115-floor-trials.js');
function setup(indexed){
 const counts={door:0,room:0,index:0},draws=[];
 const world={map:Array.from({length:48},()=>Array(48).fill(0)),rooms:[{id:0,x:1,y:1,w:23,h:46},{id:1,x:24,y:1,w:23,h:46}],wallLights:[{x:8,y:8,roomId:0,radius:5},{x:30,y:30,roomId:1,radius:5}],fireplaces:[{x:29,y:24}],exit:{x:43,y:43}};
 for(let y=1;y<47;y++)world.map[y][23]=1;world.map[23][23]=0;
 const focus={id:'p1',x:19,y:23,torchMs:5000};
 const host={doors:[{x:23,y:23,open:false,locked:true}],blockingDecor:[{x:21,y:24}],enemies:[{alive:true,follower:{},x:29,y:22},{alive:false,follower:{},x:18,y:20}],exitOpen:true};
 const c=vm.createContext({world,focus,host,run:{},PGR:{effectiveSight:p=>p.torchMs>0?16:4},
 C:{tile:1,worldWidth:48,worldHeight:48,enemy:{followerLightRadius:8}},cam:{x:4,y:10},view:{w:36,h:28},explored:new Map([['p1',new Set(['4,10','23,23'])]]),ctx:{fillRect(x,y,w,h){draws.push([x,y,w,h,this.fillStyle]);}},ws:(x,y)=>({x,y}),dungeonRenderQuality:()=> 'rich',drawDynamicLighting(){}});
 c.window=c;c.CCG_CONFIG=c.C;
 vm.runInContext(read('world.js'),c);
 const w=c.CCGWorld;
 c.W=c.CCGWorld={...w,doorAt(...args){counts.door++;return w.doorAt(...args)},roomAt(...args){counts.room++;return w.roomAt(...args)}};
 vm.runInContext(read('ai.js'),c);
 const a=c.CCGAI;
 c.A={...a,explorationBlockers:indexed?host=>{counts.index++;return a.explorationBlockers(host)}:undefined};
 vm.runInContext(core.slice(core.indexOf('function effectiveSight('),core.indexOf('function reveal(')),c);
 c.roomAt=(w,x,y)=>c.W.roomAt(w,x,y);
 const stateFn=trials.slice(trials.indexOf('  function r297BrazierRoomState('),trials.indexOf('  // Floor 7 dark-room mask'));
 const wrapper=trials.slice(trials.indexOf('  if(typeof permanentLightVisibleTo==="function")'),trials.indexOf('  if(typeof drawDynamicLighting==="function")',trials.indexOf('  if(typeof permanentLightVisibleTo==="function")')));
 vm.runInContext(stateFn+wrapper,c);
 vm.runInContext(render.slice(render.indexOf('function drawFog('),render.indexOf('let referenceGuideBuilt=')),c);
 return {c,counts,draws,frame(){draws.length=0;counts.door=counts.room=counts.index=0;c.drawFog();return {draws:[...draws],counts:{...counts}}}};
}
const baseline=setup(false),optimized=setup(true);
for(const [i,modify] of [
 [0,()=>{}],
 [1,c=>{c.host.doors[0].open=true;c.host.doors[0].locked=false;c.host.blockingDecor.length=0}],
 [2,c=>{c.host.enemies[0].x=31;c.host.enemies[0].y=30;c.focus.x=26}],
 [3,c=>{c.focus.torchMs=0}],
 [4,c=>{c.focus.torchMs=3000;c.host.doors[0].locked=true;c.host.blockingDecor.push({x:27,y:23})}],
 [5,c=>{c.host.floorTrial={kind:'crypt-braziers',nodes:[{roomId:1,lit:false}]}}],
 [6,c=>{c.host.floorTrial.nodes[0].lit=true}]
]){
 modify(baseline.c);modify(optimized.c);
 const a=baseline.frame(),b=optimized.frame();
 assert.deepEqual(b.draws,a.draws,'fog geometry and alpha must match frame '+i);
 if(i!==3){
  assert.ok(a.counts.door>0,'reference must perform actual ray scans');
  assert.equal(b.counts.index,1,'one blocker snapshot per lit fog pass');
  assert.equal(b.counts.door,0,'indexed fog rays must not repeatedly scan doors');
 }else assert.equal(b.counts.index,0,'unlit frame does not build a snapshot');
 console.log('frame',i,'door lookup count:',a.counts.door,'→',b.counts.door,'; fog tiles:',b.draws.length);
}


 // A room lookup is a reverse linear scan of the room list. Distant lights and
 // ordinary enemies must not trigger it for every tile in a large viewport.
 const distant=setup(true),direct=setup(false);
 for(const g of [distant,direct]){
  g.c.world.wallLights=[{x:47,y:47,roomId:1,radius:2}];
  g.c.host.enemies=Array.from({length:64},(_,i)=>({alive:true,x:25+i%20,y:20+Math.floor(i/20)}));
 }
 for(const [label,change,zero] of [
  ['distant',()=>{},true],
  ['follower enters',c=>{c.host.enemies.push({alive:true,follower:{},x:29,y:22});c.host.doors[0].open=true;c.host.doors[0].locked=false;c.host.blockingDecor=[]},false],
  ['follower dies and torch expires',c=>{c.host.enemies.at(-1).alive=false;c.focus.torchMs=0},true],
  ['near light and follower return',c=>{c.world.wallLights=[{x:30,y:30,roomId:1,radius:5}];c.host.enemies.at(-1).alive=true;c.focus.torchMs=5000},false]
 ]){
  change(distant.c);change(direct.c);
  const a=direct.frame(),b=distant.frame();
  assert.deepEqual(b.draws,a.draws,label+' exact fog');
  if(zero){assert.equal(b.counts.room,0,label+' indexed room scan budget');assert.equal(a.counts.room,0,label+' direct room scan budget')}
  else assert.ok(b.counts.room>0,label+' actually checks relevant rooms');
 }
