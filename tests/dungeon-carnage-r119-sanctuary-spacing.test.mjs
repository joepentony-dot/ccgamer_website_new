import path from "node:path";
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

// Run the real procedural generator + decorated host without a browser.
// These deterministic seeds include historical direct-neighbour sanctuary
// failures. Validate progression protection on early and late floors.
const sources=["config.js","progression.js","world.js","systems.js"];
const context={window:{},console,Math,Date};
vm.createContext(context);
for(const file of sources){
  vm.runInContext(fs.readFileSync("arcade/lost-sizzler/js/"+file,"utf8"),context,{filename:file});
}
const W=context.window.CCGWorld,SYS=context.window.CCGSystems;
assert.ok(W?.generate&&W?.createHostState&&SYS?.decorate,
  "Must exercise the actual World and Systems generator, not mock placement");

function edgeGap(a,b){
  return Math.max(0,a.x-b.x-b.w,b.x-a.x-a.w)+
         Math.max(0,a.y-b.y-b.h,b.y-a.y-a.h);
}
function graphHops(world,start,end){
  const seen=new Set([start.id]),queue=[[start.id,0]];
  for(let index=0;index<queue.length;index++){
    const [id,dist]=queue[index];
    if(id===end.id)return dist;
    for(const next of world.graph[id]||[]){
      if(seen.has(next.to))continue;
      seen.add(next.to);queue.push([next.to,dist+1]);
    }
  }
  return -1;
}
let samples=0,minGap=Infinity,minHops=Infinity;
for(const floor of [1,3,9,15]){
  for(let index=0;index<7;index++){
    const seed="ccg-sanctuary-spacing-"+floor+"-"+index;
    const world=W.generate(seed);
    const host=W.createHostState(world);
    SYS.decorate(world,host,{floor,stats:{},seed});
    const sanctuaries=world.rooms.filter(r=>r.sanctuary);
    assert.equal(sanctuaries.length,2,
      "Normal seeded floors retain both refuges: "+seed);
    assert.deepEqual([...world.sanctuaryRooms].sort((a,b)=>a-b),
      Array.from(sanctuaries,r=>r.id).sort((a,b)=>a-b),
      "Room flags and sanctuary ID list must agree: "+seed);
    const [first,second]=sanctuaries;
    const gap=edgeGap(first,second),hops=graphHops(world,first,second);
    assert.ok(gap>=18,"Refuges too close in world tiles: "+seed+" gap="+gap);
    assert.ok(hops>=3,"Refuges directly or nearly adjacent in corridor graph: "+seed+" hops="+hops);
    for(const room of sanctuaries){
      assert.notEqual(room.id,world.startRoomId,"Start room cannot become a refuge");
      assert.notEqual(room.id,world.exitRoomId,"Exit room cannot become a refuge");
      assert.ok(!room.dedicatedHazardReserved,"Reserved hazard room must remain hazardous");
      assert.ok(!room.sigilRoom,"Required Sigil route cannot become a refuge");
    }
    minGap=Math.min(minGap,gap);minHops=Math.min(minHops,hops);samples++;
  }
}
// Extend the existing placement-owner contract across every campaign floor.
// This is geometric connectivity only: it deliberately does not bypass locked
// gates or assert that quest prerequisites are completed.
function geometryReachable(world){
  const key=(x,y)=>x+","+y;
  const seen=new Set([key(world.start.x,world.start.y)]),queue=[world.start];
  for(let at=0;at<queue.length;at++){
    const point=queue[at];
    if(point.x===world.exit.x&&point.y===world.exit.y)return true;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=point.x+dx,y=point.y+dy,id=key(x,y);
      if(world.map[y]?.[x]!==0||seen.has(id))continue;
      seen.add(id);queue.push({x,y});
    }
  }
  return false;
}
let fullCampaignSamples=0,smallestGap=Infinity,smallestHops=Infinity;
for(let floor=1;floor<=15;floor++){
  for(let trial=0;trial<2;trial++){
    const seed="ccg-engine-wide-floor-"+floor+"-"+trial;
    const world=W.generate(seed),host=W.createHostState(world);
    SYS.decorate(world,host,{floor,stats:{},seed});
    assert.equal(world.topology?.doorTopology?.valid,true,
      "No optional gate may be orphaned during generation: "+seed);
    assert.equal(geometryReachable(world),true,
      "Generated floor must retain a four-way geometric start-to-exit route: "+seed);
    const sanctuaries=world.rooms.filter(room=>room.sanctuary);
    assert.equal(sanctuaries.length,2,
      "Campaign floors must retain two spaced sanctuaries: "+seed);
    const [first,second]=sanctuaries,gap=edgeGap(first,second),hops=graphHops(world,first,second);
    assert.ok(gap>=18&&hops>=3,
      "Sanctuary spacing must survive every campaign floor: "+seed+" gap="+gap+" hops="+hops);
    smallestGap=Math.min(smallestGap,gap);
    smallestHops=Math.min(smallestHops,hops);
    fullCampaignSamples++;
  }
}
console.log("Engine-first all-floor geometry PASS: "+fullCampaignSamples+
  " generations across 15 floors; minimum gap="+smallestGap+
  " tiles and corridor distance="+smallestHops+" hops");

console.log("R119 sanctuary spacing PASS: "+samples+
  " real early/late floor generations; 2 refuges per floor, minimum gap="+minGap+
  " tiles, minimum corridor distance="+minHops+" hops; hazards/start/exit/sigil reserved");

// R282 bounded website sanctuary renderer regression (artist-created atlases).
{
  const root="arcade/lost-sizzler"; const text=fs.readFileSync(path.join(root,'js/v10-41-sanctuary-azalea.js'),'utf8');
  const start=text.indexOf('  // R237: authentic Pixel-boy art'),end=text.indexOf('  function drawDancer(q)',start);
  assert.ok(start>=0&&end>start,"Sanctuary render scope missing");
  const source=text.slice(start,end);
  let checks=0;function ok(v,msg){assert.ok(v,msg);checks++}function eq(a,b,msg){assert.equal(a,b,msg);checks++}
  const dims={'sanctuary-nature-r237.png':[80,96],'fish-r245.png':[32,48],'water-r262.png':[64,16],'tree-r247.png':[48,48]};const imgs=[];
  class Img{set src(p){this.url=p;const d=dims[p.split('/').at(-1)];[this.naturalWidth,this.naturalHeight]=d;this.complete=true;imgs.push(this)}}
  let depth=0,ops=[],hidden=new Set(),reduce=false,quality='rich';const canvas={globalAlpha:1,save(){depth++;ops.push(['save'])},restore(){depth--;ok(depth>=0,'balanced canvas state');ops.push(['restore'])}};
  for(const m of ['beginPath','rect','clip','drawImage','fillRect','translate','rotate','transform','ellipse','fill','moveTo','lineTo','stroke'])canvas[m]=(...a)=>{for(const v of a)if(typeof v==='number')assert.ok(Number.isFinite(v),m+' finite');ops.push([m,...a])};
  const w={rooms:[{id:7,sanctuary:true,x:0,y:0,w:8,h:8}]};const C={tile:40};const box={Image:Img,ctx:canvas,C,world:w,window:{matchMedia:()=>({matches:reduce})},dungeonRenderQuality:()=>quality,performance:{now:()=>1000},cellKey:(x,y)=>`${x},${y}`,ws:(x,y)=>({x:x*40,y:y*40}),visible:q=>!hidden.has(`${q.x},${q.y}`),floorCell:(r,x,y)=>x>=r.x+1&&y>=r.y+1&&x<=r.x+r.w-1&&y<=r.y+r.h-1};
  vm.createContext(box);vm.runInContext(source+'\nthis.api={r237Motion,r237Frame,r237CascadeCells,r245FishLanes,r245FishPose,r245DrawFish,r262WaterCells,r262SurfaceModel,r262DrawSurface,drawLake,r247TreeCells,r247TreePose,r247DrawTreeSprite,drawTree};',box);const a=box.api;
  const lake=[];for(let y=3;y<=5;y++)for(let x=3;x<=6;x++)lake.push({x,y});const scene={roomId:7,lake,trees:[{x:2,y:3}]};const orig=JSON.stringify(scene);
  for(const i of imgs){ok(fs.existsSync(path.join(root,i.url)),i.url);eq(i.complete,true)}
  eq(a.r237Motion(),false);reduce=true;eq(a.r237Motion(),true);reduce=false;
  for(const k of ['flower','plant','flag','start','middle','end']){const f=a.r237Frame(k,0,true);eq(f.sx,0);eq(a.r237Frame(k,12345,true).sx,0);ok(f.sy>=0&&f.sy+f.h<=96);for(let t=0;t<2000;t+=53){const f=a.r237Frame(k,t);ok(f.sx>=0&&f.sx+f.w<=80)}}
  const falls=a.r237CascadeCells(lake);eq(falls.length,3);const lanes=a.r245FishLanes(lake,falls);ok(lanes.length<=3);eq(a.r245FishLanes(lake,falls),lanes);const wet=new Set(lake.map(q=>`${q.x},${q.y}`));for(const [i,l] of lanes.entries())for(let t=0;t<=10000;t+=137){const p=a.r245FishPose(l,i,t,false);ok(wet.has(`${Math.floor(p.x)},${Math.floor(p.y)}`));ok(!falls.some(q=>q.x===Math.floor(p.x)&&q.y===Math.floor(p.y)));ok(p.frame===0||p.frame===1);ok(p.kind>=0&&p.kind<=2);const p0=a.r245FishPose(l,i,0,true),p1=a.r245FishPose(l,i,t,true);eq(JSON.stringify(p0),JSON.stringify(p1))}
  const cells=a.r262WaterCells(lake);eq(cells.length,lake.length);eq(a.r262WaterCells(lake),cells);eq(cells.find(c=>c.q.x===4&&c.q.y===4).edges.filter(Boolean).length,0);eq(cells.find(c=>c.q.x===3&&c.q.y===3).edges.filter(Boolean).length,2);
  for(const q of lake){eq(a.r262SurfaceModel(q,40,100,true,true).lines.length,3);eq(a.r262SurfaceModel(q,40,100,true,false).lines.length,1);eq(JSON.stringify(a.r262SurfaceModel(q,40,0,true,true)),JSON.stringify(a.r262SurfaceModel(q,40,10000,true,true)))}
  ops=[];a.drawLake(scene,1000);eq(depth,0);ok(ops.some(x=>x[0]==='drawImage'&&x[1].url.includes('water-r262')));ok(ops.some(x=>x[0]==='drawImage'&&x[1].url.includes('fish-r245')));ok(ops.some(x=>x[0]==='drawImage'&&x[1].url.includes('nature-r237')));
  const q=scene.trees[0];const dry=a.r247TreeCells(scene,q);ok(dry.every(p=>!wet.has(`${p.x},${p.y}`)));ok(dry.some(p=>p.x===q.x&&p.y===q.y));eq(a.r247TreePose(q,0,40,9999,true,dry).shear,0);ok(Math.abs(a.r247TreePose(q,0,40,9999,false,dry).shear)<=.04);
  ops=[];eq(a.r247DrawTreeSprite(scene,q,0,1000),true);eq(depth,0);ok(ops.some(x=>x[0]==='drawImage'&&x[1].url.includes('tree-r247')));ok(ops.some(x=>x[0]==='clip'));
  hidden.add('2,3');ops=[];eq(a.r247DrawTreeSprite(scene,q,0,1000),false);eq(ops.length,0);a.drawTree(q,0,scene);eq(ops.length,0);hidden.clear();
  imgs.find(i=>i.url.includes('tree-r247')).complete=false;ops=[];a.drawTree(q,0,scene);ok(ops.some(x=>x[0]==='fillRect'));eq(depth,0);
  imgs.find(i=>i.url.includes('water-r262')).complete=false;ops=[];a.drawLake(scene,0);ok(ops.some(x=>x[0]==='fillRect'));ok(!ops.some(x=>x[0]==='drawImage'&&x[1].url.includes('water-r262')));eq(depth,0);
  reduce=true;quality='severe';ops=[];a.drawLake(scene,3000);eq(depth,0);eq(JSON.stringify(scene),orig);ok(text.includes('scene.trees.forEach((q,i)=>drawTree(q,i,scene))'));
  console.log(`${checks} source-executed sanctuary assertions passed (simulated canvas, actual candidate code; not live browser).`);
}
