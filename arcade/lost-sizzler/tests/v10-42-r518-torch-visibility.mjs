import assert from 'node:assert/strict';
import fs from 'node:fs';

const read=name=>fs.readFileSync(new URL('../js/'+name+'.js',import.meta.url),'utf8');
const core=read('game-core');
const start=core.indexOf('function effectiveSight(p)'),end=core.indexOf('function reveal(p)',start);
assert.ok(start>=0&&end>start);
const install=new Function('world','host',[
  'const window={},run={};',
  ...['config','world','progression','ai'].map(read),
  'const C=window.CCG_CONFIG,W=window.CCGWorld,PGR=window.CCGProgression,A=window.CCGAI;',
  core.slice(start,end),
  'return {visibleTo,fogSight};'
].join('\n'));
const door={x:8,y:12,open:false,locked:false};
const crate={x:12,y:12};
const follower={alive:true,follower:true,x:19,y:12};
const host={doors:[door],blockingDecor:[crate],enemies:[follower]};
const world={
  map:Array.from({length:25},()=>Array(33).fill(0)),
  rooms:[{id:0,x:0,y:0,w:7,h:24},{id:1,x:9,y:0,w:23,h:24}],
  wallLights:[{x:24,y:4,radius:3,roomId:1}]
};
const {visibleTo,fogSight}=install(world,host);
const left={x:4,y:12,torchMs:56000},right={x:30,y:4,torchMs:0};
const corridor=[];
let compared=0;
for(const change of [
  ()=>{},()=>{door.open=true},()=>{host.blockingDecor=[]},
  ()=>{door.locked=true},()=>{door.locked=false;follower.alive=false},
  ()=>{left.torchMs=0;right.torchMs=56000}
]){
  change();
  for(const p of [left,right]){
    const pass=fogSight(p);
    for(let y=0;y<25;y++)for(let x=0;x<33;x++){
      assert.equal(visibleTo(p,x,y,pass),visibleTo(p,x,y),'fog mismatch at '+[x,y]);
      compared++;
    }
    if(p===left)corridor.push(visibleTo(p,15,12,pass));
    // A wall fixture illuminates its room even outside ordinary player sight.
    if(p===right)assert.equal(visibleTo(p,22,4,pass),true);
  }
}
assert.deepEqual(corridor,[false,false,true,false,true,false]);
// Light from a living follower can reach a tile beyond the player's own radius.
left.x=10;
follower.x=16;
follower.alive=true;
assert.equal(visibleTo(left,19,12,fogSight(left)),true);
follower.alive=false;
assert.equal(visibleTo(left,19,12,fogSight(left)),false);
assert.match(read('game-render'),/function drawFog\(\)\{\s*const sight=fogSight\(focus\);[\s\S]*?visibleTo\(focus,x,y,sight\)/);
console.log('Fog visibility agrees for',compared,'tiles across players, lights and blocker changes.');
