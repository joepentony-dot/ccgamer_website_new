import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const s=fs.readFileSync(new URL('../js/systems.js',import.meta.url),'utf8');
const ctx=vm.createContext({});for(const [a,b] of [['r298ArrowCells','r347HazardGroup'],['r297BladeBankCell','installDedicatedHazardRooms']])vm.runInContext(s.slice(s.indexOf('  function '+a+'('),s.indexOf('  function '+b+'(')),ctx);
let count=0;
for(const type of ['blade','embers','arrows'])for(let v=0;v<3;v++)for(const [w,h] of [[2,2],[6,5],[12,9],[16,13]]){
 const room={x:3,y:3,w,h},map=Array.from({length:25},()=>Array(25).fill(1));
 for(let y=3;y<=3+h;y++)for(let x=3;x<=3+w;x++)map[y][x]=0;
 const entrance={x:3,y:3+Math.floor(h/2)};map[entrance.y][2]=0;
 const cells=ctx.r462SafeGallery(room,map,type,v);
 for(const c of cells){assert.equal(map[c.y][c.x],0);assert(Math.abs(c.x-entrance.x)+Math.abs(c.y-entrance.y)>2);if(type==='arrows')for(let x=c.laneStart;x<=c.laneEnd;x++)assert(cells.some(q=>q.x===x&&q.y===c.y));}count++;
}console.log('R462 PASS',count,'entrance cases');

let blockedCount=0;
for(const type of ['blade','embers','arrows'])for(let v=0;v<3;v++){
 const room={x:3,y:3,w:16,h:13},map=Array.from({length:25},()=>Array(25).fill(1));
 for(let y=3;y<=16;y++)for(let x=3;x<=19;x++)map[y][x]=0;
 const base=ctx.r462SafeGallery(room,map,type,v);
 if(!base.length)throw Error('Expected legacy gallery fixture');
 const target=base[Math.floor(base.length/2)],blocked=new Set([target.x+','+target.y]);
 const cells=ctx.r462SafeGallery(room,map,type,v,blocked);
 if(cells.some(c=>blocked.has(c.x+','+c.y)))throw Error('Blocked gallery cell survived');
 if(type==='arrows'&&cells.some(c=>c.y===target.y&&c.laneStart===target.laneStart&&c.laneEnd===target.laneEnd))throw Error('Obstructed crossbow lane survived');
 if(!cells.length)throw Error('Unobstructed alternatives lost');
 blockedCount++;
}
console.log('R489 PASS',blockedCount,'legacy obstruction cases');
