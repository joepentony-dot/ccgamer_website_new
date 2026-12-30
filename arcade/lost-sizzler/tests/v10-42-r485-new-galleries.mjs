import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console,performance,localStorage:{getItem(){return null},setItem(){}}};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","v10-42-r7-room-objective-director.js","v10-42-r8-breakable-interaction-director.js","v10-42-r10-breakable-objective-runtime.js","systems.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGSystems:SYS,CCGProgression:PGR}=box.window;
const newTypes=["crusher","gasVent","arcRune"],advanced=[...newTypes,"counterweight","runeMine","siphonGrate","echoSeal","flameJet","gloomPrism","aegisLattice"],counts=Object.fromEntries(advanced.map(t=>[t,0])),key=(x,y)=>x+","+y,dirs=[[1,0],[-1,0],[0,1],[0,-1]],dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const source=read("systems.js"),a=source.indexOf("  function r298ArrowCells("),b=source.indexOf("  function r347HazardGroup(",a),c=source.indexOf("  function r297BladeBankCell("),d=source.indexOf("  function installDedicatedHazardRooms(",c);
const isolated=vm.createContext({});vm.runInContext(source.slice(a,b)+source.slice(c,d),isolated);
const plan=(floor,count)=>Array.from(isolated.r492GalleryTypes(floor,count));
function entrances(room,map){
 const list=[];for(let y=room.y;y<=room.y+room.h;y++)for(let x=room.x;x<=room.x+room.w;x++)if(map[y]?.[x]===0&&((x===room.x&&map[y]?.[x-1]===0)||(x===room.x+room.w&&map[y]?.[x+1]===0)||(y===room.y&&map[y-1]?.[x]===0)||(y===room.y+room.h&&map[y+1]?.[x]===0)))list.push({x,y});return list;
}
function checkRoute(room,map,cells,solid=[]){
 const danger=new Set([...cells,...solid].map(q=>key(q.x,q.y))),inside=(x,y)=>x>=room.x&&x<=room.x+room.w&&y>=room.y&&y<=room.y+room.h;
 const entry=entrances(room,map),safe=(x,y)=>inside(x,y)&&map[y]?.[x]===0&&!danger.has(key(x,y)),first=entry[0]||{x:room.x,y:room.y};
 assert(safe(first.x,first.y));const queue=[first],seen=new Set([key(first.x,first.y)]);
 for(let i=0;i<queue.length;i++)for(const [dx,dy] of dirs){const x=queue[i].x+dx,y=queue[i].y+dy;if(safe(x,y)&&!seen.has(key(x,y))){seen.add(key(x,y));queue.push({x,y})}}
 for(const p of entry)assert(seen.has(key(p.x,p.y)),"safe permanent route disconnects entrance");
 for(const q of cells)assert(queue.some(p=>dist(p,q)<=2),"escape route no more than 2 steps away");
 return seen;
}
function checkUnit(type,unit){
 const length=(type==="crusher"||type==="gloomPrism"||type==="aegisLattice")?2:type==="gasVent"?5:(type==="runeMine"||type==="echoSeal"||type==="gravewheel")?4:3;
 assert.equal(unit.length,length);assert.equal(new Set(unit.map(q=>q.r485Segment)).size,length);
 const ordered=unit.slice().sort((a,b)=>a.r485Segment-b.r485Segment),first=ordered[0];
 for(let i=0;i<length;i++){const q=ordered[i];assert.equal(q.r485Segment,i);assert.equal(q.r485Length,length);assert.equal(q.group,first.group);assert.equal(q.r485Unit,first.r485Unit)}
 if(type==="gasVent")for(const q of ordered.slice(1))assert.equal(dist(q,first),1);
 else if(type==="runeMine"||type==="echoSeal"||type==="gravewheel"){assert.deepEqual(ordered.map(q=>[q.x-first.x,q.y-first.y]),[[0,0],[1,0],[0,1],[1,1]])}
 else if(type==="siphonGrate"){assert.equal(dist(ordered[1],first),1);assert.equal(dist(ordered[2],first),1);assert.equal(dist(ordered[1],ordered[2]),2);assert.equal((ordered[1].x-first.x)*(ordered[2].x-first.x)+(ordered[1].y-first.y)*(ordered[2].y-first.y),0)}
 else{const dx=ordered[1].x-first.x,dy=ordered[1].y-first.y;assert.equal(Math.abs(dx)+Math.abs(dy),1);for(let i=0;i<length;i++)assert.deepEqual([ordered[i].x,ordered[i].y],[first.x+dx*i,first.y+dy*i])}
}
function checkLayout(room,map,type,cells,blocked=new Set(),solid=[]){
 assert(cells.length);assert.equal(new Set(cells.map(q=>key(q.x,q.y))).size,cells.length);
 const units=new Map();for(const q of cells){
  assert.equal(map[q.y][q.x],0);assert(!blocked.has(key(q.x,q.y)));assert(entrances(room,map).every(e=>dist(q,e)>2));assert(q.x>=room.x+2&&q.x<=room.x+room.w-2&&q.y>=room.y+2&&q.y<=room.y+room.h-2);
  if(!units.has(q.r485Unit))units.set(q.r485Unit,[]);units.get(q.r485Unit).push(q);
 }
 for(const unit of units.values())checkUnit(type,unit);
 for(const q of cells)assert(cells.every(p=>p.r485Unit===q.r485Unit||dist(p,q)>1));
 checkRoute(room,map,cells,solid);return units.size;
}
let layoutCases=0;
for(const type of advanced)for(let v=0;v<3;v++)for(const [w,h] of [[6,6],[8,7],[12,9],[16,13]]){
 const room={x:3,y:3,w,h},map=Array.from({length:25},()=>Array(25).fill(1));
 for(let y=room.y;y<=room.y+h;y++)for(let x=room.x;x<=room.x+w;x++)map[y][x]=0;
 map[room.y+2][room.x-1]=0;map[room.y+h-2][room.x+w+1]=0;
 const blocked=new Set([key(room.x+2,room.y+2)]),cells=Array.from(isolated.r462SafeGallery(room,map,type,v,blocked));
 if(!cells.length){assert(w===6||h===6);continue}
 checkLayout(room,map,type,cells,blocked);
 assert.equal(JSON.stringify(cells),JSON.stringify(isolated.r462SafeGallery(room,map,type,v,blocked)));
 layoutCases++;
}
{
 const room={x:3,y:3,w:8,h:7},map=Array.from({length:20},()=>Array(20).fill(1));
 for(let x=3;x<=11;x++)map[6][x]=0;map[6][2]=0;map[6][12]=0;
 for(const type of advanced)assert.equal(isolated.r462SafeGallery(room,map,type,0).length,0,"reject a mechanism that severs the only corridor");
}
// Golden fourth gallery for R485-galleries-0/1/2, independent of the
// production scheduler. Keep the previous fourth slot on existing saves. Test new floor 15
// worlds separately so both sides of the Iron Maw rollout are pinned.
const fourth={
 12:["counterweight","siphonGrate","runeMine"],
 13:["counterweight","counterweight","runeMine"],
 14:["siphonGrate","siphonGrate","counterweight"],
 15:["aegisLattice","flameJet","runeMine"]
};
let generated=0,units=0;
for(let floor=1;floor<=15;floor++)for(let seed=0;seed<(floor>=8?3:1);seed++)for(const generation of (floor===15?['legacy','r510','new']:floor>=12?['legacy','new']:['new'])){
 const run=PGR.makeRun({seed:"R485-galleries-"+seed,difficulty:"ARCADE"});run.floor=floor;box.run=run;
 delete run.r517GravewheelMix; // golden matrix predates the new rollout
 if(generation==='legacy')delete run.r505GalleryMix;
 if(generation!=='new')delete run.r511MawMix;
 const w=W.generate(PGR.floorSeed(run));w.floor=floor;const h=W.createHostState(w);SYS.decorate(w,h,run);generated++;
 const target=floor>=12?4:floor>=8?3:floor>=3?2:1,actual=h.hazardRooms;
 const expected=plan(floor,target);
 if(floor>=12&&generation!=='legacy')expected[3]=fourth[floor][seed];
 if(floor===15&&generation==='new'&&seed===2)expected[3]='ironMaw';
 assert.equal(actual.length,target, "hazard budget F"+floor);assert.deepEqual(Array.from(actual,q=>q.type).sort(),expected.sort(),"F"+floor+" seed"+seed+" generation="+generation+" intended gallery roster");
 const protectedIds=new Set([w.startRoomId,w.exitRoomId,h.sigilRoomId,h.rescue?.roomId,h.memoryPuzzle?.roomId,h.sequenceTorchPuzzle?.roomId,h.weightBridge?.roomId,h.bloodClue?.roomId]);
 for(const hz of actual.filter(q=>advanced.includes(q.type))){
  counts[hz.type]++;const room=w.rooms.find(r=>r.id===hz.roomId);assert(!protectedIds.has(hz.roomId));assert(!room.sanctuary&&!room.sigilRoom);
  const loot=[...(h.items||[]),...(h.chests||[]),...(h.doors||[]),...(h.switches||[]),...(h.shrines||[])].filter(q=>q.active!==false),blocked=new Set(loot.map(q=>key(q.x,q.y)));
  const solid=(h.blockingDecor||[]).filter(q=>q.destroyed!==true&&Number(q.hp??1)>0&&q.x>=room.x&&q.x<=room.x+room.w&&q.y>=room.y&&q.y<=room.y+room.h);
  units+=checkLayout(room,w.map,hz.type,hz.cells,blocked,solid);
  assert(hz.cells.every(q=>SYS.lootForbiddenCells(h).has(key(q.x,q.y))));
  assert.equal(hz.groups,new Set(hz.cells.map(q=>q.group)).size);
  for(const q of hz.cells)assert(!SYS.inSanctuary(w,q.x,q.y));
 }
 if(floor>=8)assert(actual.some(q=>q.type==="arrows"&&q.r298ArrowMechanism),"crossbow brake owner retained");
}
for(const type of advanced)assert(counts[type]>0,type+" was actually generated");
const settings={crusher:{period:2950,warningMs:1100,activeMs:610,length:2},gasVent:{period:3150,warningMs:1050,activeMs:630,length:5},arcRune:{period:3000,warningMs:1000,activeMs:390,length:3}};
const make=type=>{const {period,warningMs,activeMs,length}=settings[type];return {id:type,roomId:0,type,period,warningMs,activeMs,phase:0,groups:2,title:type,cells:Array.from({length:2*length},(_,i)=>({x:3+i%length,y:3+Math.floor(i/length),group:Math.floor(i/length),r485Unit:Math.floor(i/length),r485Segment:i%length,r485Length:length,r485Axis:"h"}))}};
let stateCases=0;
for(const type of newTypes){
 const hz=make(type),{period,warningMs,activeMs,length}=settings[type];
 for(let cycle=0;cycle<4;cycle++)for(let i=0;i<hz.cells.length;i++){
  const q=hz.cells[i],selected=q.group===cycle%2,reverse=cycle>=2,offset=type==="gasVent"&&q.r485Segment?320:type==="arcRune"?(reverse?2-q.r485Segment:q.r485Segment)*270:0,extra=type==="gasVent"&&q.r485Segment?100:0,start=warningMs+offset,end=start+activeMs+extra;
  const at=t=>SYS.hazardCellState(hz,q.x,q.y,cycle*period+t);
  assert.equal(at(start-1).warning,selected);assert.equal(at(start-1).active,false);
  assert.equal(at(start).active,selected);assert.equal(at(start).warning,false);
  assert.equal(at(end-1).active,selected);assert.equal(at(end).active,false);assert.equal(at(end).warning,false);
  assert.equal(at(start).reverse,reverse);stateCases+=7;
 }
 assert.equal(SYS.hazardCellState(hz,100,100,1000).active,false);
 assert.equal(SYS.hazardCellState({...hz,period:0},3,3,1100).active,false);
 assert.equal(SYS.hazardCellState({...hz,cells:[{x:3,y:3,group:0,r485Length:99,r485Segment:0}]},3,3,1100).active,false);
}
const play=read("game-play.js"),a1=play.indexOf("const canonicalPlayerDamage=hurtPlayer;"),b1=play.indexOf("const runtimeDeathRecovery=",a1),a2=play.indexOf("const r298HazardSamples="),b2=play.indexOf("function surroundingsTick(",a2);
const native=new Function("SYS","hazard","p",`
 let authoritativeTrapDamageDepth=0;const damage=[],events=[],noise=[],host={floorElapsed:0,hazardRooms:[hazard]},run={elapsed:1250},world={},W={roomAt:()=>0},localPlayers=()=>[p],P={orange:"orange",red:"red",green:"green",cyan:"cyan"},S={sfx:n=>noise.push(n)},window={},burst=()=>{},floatText=()=>{},CustomEvent=function(n,options){return {name:n,detail:options.detail}},dispatchEvent=e=>events.push(e);
 const hurtPlayer=(p,n,friendly,source)=>{if(authoritativeTrapDamageDepth!==1)throw new Error("noncanonical hazard damage");p.health-=n;p.__ccgLastDamageAt=(p.__ccgLastDamageAt||0)+1;damage.push([n,source])};
 `+play.slice(a1,b1)+play.slice(a2,b2)+`
 return {tick(t,dt=16){host.floorElapsed=t;updateDedicatedHazards(dt)},damage,events,noise,depth:()=>authoritativeTrapDamageDepth};`);
for(const type of newTypes){
 const hz=make(type),p={id:"P1",x:3,y:3,health:8},api=native(SYS,hz,p),start=settings[type].warningMs;
 api.tick(0);assert.equal(p.health,8,"fresh floor clock must not inherit cumulative elapsed");
 api.tick(start-1);assert.equal(p.health,8);assert(api.noise.includes("hazardwarn"));
 api.tick(start);assert.equal(p.health,7);assert.equal(api.damage.length,1);assert.equal(api.events[0].detail.type,type);assert.equal(api.depth(),0);
 api.tick(start+10);assert.equal(p.health,7);p.x=30;api.tick(start+30);assert.equal(p.health,7);
}
const render=read("game-render.js"),ra=render.indexOf("function r485DrawGalleryCell("),rb=render.indexOf("function drawDedicatedHazards(",ra);
let calls=[],depth=0;
const ctx={save(){depth++},restore(){depth--},beginPath(){},rect(){},clip(){},fillRect(...v){calls.push(["fill",this.fillStyle,...v])},strokeRect(...v){calls.push(["border",this.strokeStyle,...v])},moveTo(){},lineTo(){},arc(){},fill(){calls.push(["path",this.fillStyle])},stroke(){calls.push(["line",this.strokeStyle])},closePath(){}};
const draw=new Function("C","ctx",render.slice(ra,rb)+"return r485DrawGalleryCell")({tile:42},ctx);
let frames=0;for(const type of newTypes)for(const phase of ["idle","warning","active","recover"])for(const reduced of [true,false]){
 const hz=make(type);calls=[];draw({x:0,y:0},hz,hz.cells[0],{warning:phase==="warning",active:phase==="active",stage:phase,progress:.5},reduced);
 assert.equal(depth,0);assert(calls.length>6);assert.equal(calls.some(v=>v[0]==="border"),phase==="warning"||phase==="active");frames++;
}
assert(render.includes('r485DrawGalleryCell(s,hazard,cell,state,reduced);continue'));
console.log("R485/R486/R492 ten advanced gallery types: full units, permanent safe paths, exact timed states, damage route and renderer PASS",{counts,generated,units,layoutCases,stateCases,frames});

{
 const type="gravewheel",floor=13,seeds=[];
 for(let i=0;i<128&&seeds.length<3;i++){const s="R517-gravewheel-"+i;if((W.hashString(s+"-R517-GRAVEWHEEL-F13")>>>12)%4===0)seeds.push(s)}
 assert.equal(seeds.length,3);
 for(const seed of seeds){
  const run=PGR.makeRun({seed,difficulty:"ARCADE"});run.floor=floor;box.run=run;
  const w=W.generate(PGR.floorSeed(run));w.floor=floor;const h=W.createHostState(w);SYS.decorate(w,h,run);
  assert.equal(h.hazardRooms.length,4);assert.equal(h.hazardRooms.filter(q=>q.type===type).length,1);
  const hz=h.hazardRooms.find(q=>q.type===type),room=w.rooms.find(r=>r.id===hz.roomId);
  const blocked=new Set([...(h.items||[]),...(h.chests||[]),...(h.doors||[]),...(h.switches||[]),...(h.shrines||[])].filter(q=>q.active!==false).map(q=>key(q.x,q.y)));
  const solid=(h.blockingDecor||[]).filter(q=>q.destroyed!==true&&Number(q.hp??1)>0&&q.x>=room.x&&q.x<=room.x+room.w&&q.y>=room.y&&q.y<=room.y+room.h);
  assert(!room.sanctuary&&!room.sigilRoom);checkLayout(room,w.map,type,hz.cells,blocked,solid);
  assert(hz.cells.every(q=>SYS.lootForbiddenCells(h).has(key(q.x,q.y))));
  for(let cycle=0;cycle<hz.groups*2;cycle++)for(let pulse=0;pulse<4;pulse++){
   const safeSegment=[0,1,3,2][cycle>=hz.groups?3-pulse:pulse],base=cycle*hz.period+pulse*1450-hz.phase;
   if(base<0)continue;
   for(const q of hz.cells){
    const safe=q.group===cycle%hz.groups&&q.r485Segment===safeSegment,danger=q.group===cycle%hz.groups&&!safe;
    const before=SYS.hazardCellState(hz,q.x,q.y,base+949),after=SYS.hazardCellState(hz,q.x,q.y,base+950);
    assert.equal(before.warning,danger);assert.equal(before.active,false);assert.equal(after.active,danger);
    assert.equal(after.warning,false);assert.equal(after.stage==="safe",safe);assert.equal(after.cycle,cycle*4+pulse);
   }
  }
  for(const legacy of ["old","daily"]){
   const r=PGR.makeRun({seed,difficulty:"ARCADE",daily:legacy==="daily"});r.floor=floor;box.run=r;
   if(legacy==="old")delete r.r517GravewheelMix;
   const w=W.generate(PGR.floorSeed(r));w.floor=floor;const h=W.createHostState(w);SYS.decorate(w,h,r);
   assert(!h.hazardRooms.some(q=>q.type===type),legacy+" roster preserved");
  }
  for(const stage of ["idle","safe","warning","active"])for(const reduced of [true,false]){
   calls=[];draw({x:0,y:0},hz,hz.cells[0],{stage,warning:stage==="warning",active:stage==="active",progress:.5},reduced);
   assert.equal(depth,0);assert(calls.length>8);assert.equal(calls.some(v=>v[0]==="border"),stage==="warning"||stage==="active");
  }
 }
 console.log("R517 Gravewheel generated worlds, safe routes, timed quadrants and static art PASS");
}

// R515. An enemy immediately below the Gravewheel used to obscure the lower
// two plates. Exercise the real label solver for desktop and compact views.
{
 const helpers=render.slice(render.indexOf("let r286MobileLabels="),render.indexOf("function r286FlushMobileLabels("));
 const reserve=render.slice(render.indexOf("function reserveGravewheelPlate("),rb);
 assert(render.includes('if(hazard.type==="gravewheel")reserveGravewheelPlate(s,state);'));
 for(const compact of [false,true]){
  const bounds={x:0,y:0,w:600,h:250};
  const labels=new Function("view","C","focus","ws","compact",helpers+reserve+`
    if(compact)r286MobileLabels={bounds:view,rows:[],occupied:[]};
    const original=r286MobileLabels;
    reserveGravewheelPlate({x:120,y:100},{stage:"idle"});
    if(r286MobileLabels!==original||original?.occupied.length)throw Error("idle reservation");
    for(const [x,y,stage] of [[320,80,"safe"],[362,80,"warning"],[320,122,"active"],[362,122,"active"]])
      reserveGravewheelPlate({x,y},{stage});
    const row={cx:341,y:164,w:108};
    return {before:r286MobileLabelRect(row,view,[]),after:r286MobileLabelRect(row,view,r286MobileLabels.occupied)};
  `)(bounds,{tile:42},{rx:278,ry:80},(x,y)=>({x,y}),compact);
  const overlaps=r=>r.x<404&&r.x+r.w>320&&r.y<164&&r.y+r.h>80;
  assert(overlaps(labels.before));assert(labels.after);assert(!overlaps(labels.after));
 }
 console.log("R515 Gravewheel warning and strike label clearance PASS");
}
