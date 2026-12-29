import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console,performance,localStorage:{getItem(){return null},setItem(){}}};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGSystems:SYS}=box.window;
const world={rooms:[{id:0,x:0,y:0,w:12,h:12},{id:1,x:20,y:20,w:6,h:6}],sanctuaryRooms:[1]};
const types=["counterweight","runeMine","siphonGrate"];
const make=type=>{
 const shape=type==="runeMine"?[[0,0],[1,0],[0,1],[1,1]]:type==="siphonGrate"?[[0,0],[1,0],[0,1]]:[[0,0],[1,0],[2,0]];
 return {id:type,roomId:0,type,title:type,period:type==="siphonGrate"?2950:3500,warningMs:1250,activeMs:700,phase:0,groups:2,
 cells:[0,1].flatMap(unit=>shape.map(([x,y],segment)=>({x:x+3,y:y+3+4*unit,group:unit,r485Unit:unit,r485Segment:segment,r485Length:shape.length,r485Axis:"h"})))};
};
const at=(hz,i,t)=>SYS.hazardCellState(hz,hz.cells[i].x,hz.cells[i].y,t);
const player=(x,y,mana=10)=>({id:"p",x,y,health:8,mana});
let cases=0;
{
 const h=make("counterweight"),host={hazardRooms:[h]},p=player(4,3),step=t=>SYS.r486AdvanceGalleryTriggers(world,host,[p],t);
 step(9000);assert.equal(h.r486Activations,undefined);assert.equal(at(h,1,9000).active,false);
 p.x=3;step(9010);assert(at(h,0,9010).warning);assert(at(h,1,10109).warning);assert(!at(h,1,10109).active);
 assert(at(h,1,10110).active);assert(at(h,2,10110).active);assert(!at(h,0,10110).active);assert.equal(at(h,0,10110).stage,"pressed");
 assert(!at(h,4,10110).active);assert(at(h,1,10709).active);assert(!at(h,1,10710).active);assert.equal(at(h,1,10710).stage,"recover");
 step(13000);assert.equal(at(h,1,13000).stage,"idle");step(15000);assert(!at(h,1,15000).warning,"holding plate cannot rearm");
 p.x=2;step(15010);p.x=3;step(15020);assert(at(h,1,15020).warning);assert.equal(at(h,1,15020).cycle,2);
 p.x=2;step(16400);p.x=3;step(16410);step(19000);assert(!at(h,1,19000).warning,"entering during recovery cannot queue a surprise strike");
 p.x=2;step(19010);p.x=3;step(19020);assert(at(h,1,19020).warning);assert.equal(at(h,1,19020).cycle,3);
 step(0);assert(!at(h,1,1100).active,"rewound clock cancels hammer");cases+=22;
}
{
 const h=make("runeMine"),host={hazardRooms:[h]},p=player(4,4),step=t=>SYS.r486AdvanceGalleryTriggers(world,host,[p],t);
 step(100);for(let i=0;i<4;i++){assert(at(h,i,1299).warning);assert(!at(h,i,1299).active);assert(at(h,i,1300).active);assert(at(h,i,1949).active);assert.equal(at(h,i,1950).stage,"spent");assert(!at(h,i,1950).active);cases+=6}
 p.x=2;step(1000);step(1950);assert.equal(h.r486Activations[0].spent,true);p.x=3;step(5000);assert.equal(at(h,0,6200).stage,"spent");
 const restored=JSON.parse(JSON.stringify(h));SYS.r486AdvanceGalleryTriggers(world,{hazardRooms:[restored]},[p],0);assert.equal(at(restored,0,8000).stage,"spent","spent preserved by JSON save");
 p.y=7;step(5100);assert(at(h,4,5100).warning);step(10);assert.equal(at(h,4,2000).stage,"spent","clock rewind cannot replay armed mine");cases+=5;
}
for(const type of ["counterweight","runeMine"]){
 const h=make(type),host={hazardRooms:[h]},p=player(3,3);
 p.health=0;SYS.r486AdvanceGalleryTriggers(world,host,[p],100);assert.equal(h.r486Activations,undefined);
 p.health=8;SYS.r486AdvanceGalleryTriggers({...world,sanctuaryRooms:[0]},host,[p],110);assert.equal(h.r486Activations,undefined);
 h.roomId=1;SYS.r486AdvanceGalleryTriggers(world,host,[p],120);assert.equal(h.r486Activations,undefined);
 h.roomId=0;h.cells.splice(1,1);SYS.r486AdvanceGalleryTriggers(world,host,[p],130);assert.equal(h.r486Activations,undefined,"incomplete unit cannot arm");
 assert(!SYS.hazardCellState(h,100,100,0).active);cases+=5;
}
{
 const h=make("siphonGrate");
 for(let c=0;c<4;c++)for(let i=0;i<6;i++){
  const selected=h.cells[i].group===c%2,t=c*h.period;assert.equal(at(h,i,t+1249).warning,selected);assert(!at(h,i,t+1249).active);
  assert.equal(at(h,i,t+1250).active,selected);assert.equal(at(h,i,t+1949).active,selected);assert(!at(h,i,t+1950).active);cases+=5;
 }
}
// Execute the production damage and resource delivery path, not a mock of it.
const play=read("game-play.js"),a1=play.indexOf("const canonicalPlayerDamage=hurtPlayer;"),b1=play.indexOf("const runtimeDeathRecovery=",a1),a2=play.indexOf("const r298HazardSamples="),b2=play.indexOf("function surroundingsTick(",a2);
const native=new Function("SYS","W","world","hazard","players",`
 let authoritativeTrapDamageDepth=0,mode="playing",briefing=false;const r491InBriefing=()=>briefing;const damage=[],events=[],noise=[],floats=[],host={floorElapsed:0,hazardRooms:[hazard]},run={elapsed:100000,alert:40},localPlayers=()=>players,P={orange:"orange",red:"red",green:"green",cyan:"cyan"},C={player:{ammoFlashMs:120}},S={sfx:n=>noise.push(n)},window={},burst=()=>{},floatText=(x,y,msg)=>floats.push(msg),CustomEvent=function(n,options){return {name:n,detail:options.detail}},dispatchEvent=e=>events.push(e);
 let syncs=0;const sync=()=>syncs++;
 const hurtPlayer=(p,n,friendly,source)=>{if(authoritativeTrapDamageDepth!==1)throw new Error("noncanonical hazard damage");p.health-=n;p.__ccgLastDamageAt=(p.__ccgLastDamageAt||0)+1;damage.push([n,source])};
 `+play.slice(a1,b1)+play.slice(a2,b2)+`
 return {tick(t,dt=16){host.floorElapsed=t;updateDedicatedHazards(dt)},damage,events,noise,floats,syncs:()=>syncs,mode:v=>mode=v,briefing:v=>briefing=v,alert:()=>run.alert,setAlert:v=>run.alert=v,host,run};`);
{
 const h=make("counterweight"),p=player(3,3),q=player(4,3),api=native(SYS,W,world,h,[p,q]);
 api.tick(0);api.tick(1099);assert.equal(q.health,8);api.tick(1100);assert.equal(p.health,8);assert.equal(q.health,7);assert.equal(api.events[0].detail.type,"counterweight");
 api.tick(1150);assert.equal(q.health,7);api.tick(3500,2400);assert.equal(q.health,7);cases+=6;
}
{
 const h=make("runeMine"),p=player(3,3),api=native(SYS,W,world,h,[p]);
 api.tick(0);p.x=2;api.tick(1199);api.tick(1200);assert.equal(p.health,8);p.x=3;api.tick(1250);assert.equal(p.health,7);api.tick(1850,600);api.tick(12000,10150);assert.equal(p.health,7);assert.equal(api.damage.length,1);cases+=4;
}
{
 const h=make("siphonGrate"),p=player(3,3,12),q={...player(4,3,5),id:"p2"},api=native(SYS,W,world,h,[p,q]);
 api.tick(1249);assert.equal(p.mana,12);api.tick(1250);assert.equal(p.mana,9);assert.equal(q.mana,4);assert.equal(p.health,8);assert.equal(q.health,8);
 p.x=2;api.tick(1300);p.x=4;api.tick(1400);assert.equal(p.mana,9);assert.equal(api.damage.length,0);assert.equal(api.events.length,0);assert.equal(api.syncs(),2);
 const resumed={...p},resumedAPI=native(SYS,W,world,JSON.parse(JSON.stringify(h)),[resumed]);resumedAPI.tick(1450);assert.equal(resumed.mana,9);cases++;
 p.x=3;p.y=7;q.x=4;q.y=7;api.tick(4200,2800);assert.equal(p.mana,6);assert.equal(q.mana,4);
 p.x=3;p.y=3;api.tick(7150,2950);assert.equal(p.mana,4);
 assert(api.floats.includes("AMMO -3"));assert(api.floats.includes("AMMO -1"));
 const safe=player(3,3,10),safeAPI=native(SYS,W,{...world,sanctuaryRooms:[0]},make("siphonGrate"),[safe]);safeAPI.tick(1250);assert.equal(safe.mana,10);cases+=14;
}
const src=read("systems.js"),a=src.indexOf("  function r485GalleryTypes("),b=src.indexOf("  // Keep two tiles",a);
const plan=new Function(src.slice(a,b)+"return r486GalleryTypes")();
const roster=[["arrows","counterweight"],["blade","runeMine"],["arrows","siphonGrate"],["blade","arrows","crusher"],["embers","arrows","gasVent"],["blade","arrows","arcRune"],["arrows","counterweight","siphonGrate"],["arrows","crusher","gasVent","runeMine"],["arrows","blade","arcRune","counterweight"],["arrows","embers","gasVent","siphonGrate"],["arrows","crusher","arcRune","runeMine"]];
for(let i=0;i<roster.length;i++)assert.deepEqual(plan(i+5,roster[i].length),roster[i]);
const render=read("game-render.js"),ra=render.indexOf("function r486DrawGalleryCell("),rb=render.indexOf("function r485DrawGalleryCell(",ra);
let calls=[],depth=0;
const ctx={save(){depth++},restore(){depth--},beginPath(){},rect(){},clip(){},fillRect(...v){calls.push(["fill",this.fillStyle,...v])},strokeRect(...v){calls.push(["border",this.strokeStyle,...v])},moveTo(){},lineTo(){},arc(){},fill(){calls.push(["path",this.fillStyle])},stroke(){calls.push(["line",this.strokeStyle])},closePath(){}};
const draw=new Function("C","ctx",render.slice(ra,rb)+"return r486DrawGalleryCell")({tile:42},ctx);
let frames=0;for(const type of types)for(const phase of ["idle","warning","active",type==="runeMine"?"spent":"recover"])for(const q of make(type).cells)for(const reduced of [true,false]){
 calls=[];draw({x:0,y:0},{type},q,{warning:phase==="warning",active:phase==="active"&&(type!=="counterweight"||q.r485Segment!==0),stage:phase==="active"&&type==="counterweight"&&q.r485Segment===0?"pressed":phase,progress:.5},reduced);
 assert.equal(depth,0);assert(calls.length>=6);assert.equal(calls.some(v=>v[0]==="border"),phase==="warning"||phase==="active"&&(type!=="counterweight"||q.r485Segment!==0));frames++;
}
assert(render.includes('r486DrawGalleryCell(s,hazard,cell,state,reduced);continue'));
console.log("R486 trigger hammers, expendable mines and resource-only grates: native runtime, persisted state, schedule and renderer PASS",{cases,roster:roster.length,frames});

 for(const condition of ["paused","briefing","dead","invalid health"]){
  const h=make("siphonGrate"),p=player(3,3,12),api=native(SYS,W,world,h,[p]);
  if(condition==="paused")api.mode("paused");
  if(condition==="briefing")api.briefing(true);
  if(condition==="dead")p.health=0;
  if(condition==="invalid health")p.health=NaN;
  api.tick(1250);assert.equal(p.mana,12);assert.equal(h.r486SiphonContacts,undefined);assert.equal(api.syncs(),0);
  api.mode("playing");api.briefing(false);p.health=8;
  api.tick(1300);assert.equal(p.mana,9);assert.equal(api.syncs(),1);
  api.tick(1400);assert.equal(p.mana,9);assert.equal(api.syncs(),1);
 }
 console.log("R507 siphon protection and same-charge recovery PASS");

 // R507 alarm conduit: a floor-wide consequence, not a health/resource drain.
 const alarm=()=>({...make("counterweight"),id:"alarm",type:"alarmConduit",period:3700,warningMs:1500,activeMs:600});
 {
  const h=alarm(),p=player(3,3),q={...player(4,3),id:"q"},api=native(SYS,W,world,h,[p,q]);
  api.tick(1499);assert.equal(api.alert(),40);
  api.tick(1500);assert.equal(api.alert(),52);assert.equal(api.host.alertLevel,52);
  api.tick(1850);assert.equal(api.alert(),52);assert.equal(api.syncs(),1);
  p.x=5;api.tick(2200);assert.equal(api.alert(),52);
  assert.equal(p.health,8);assert.equal(q.health,8);assert.equal(p.mana,10);assert.equal(api.damage.length,0);
  const restored=native(SYS,W,world,JSON.parse(JSON.stringify(h)),[p]);restored.setAlert(52);restored.tick(2200);assert.equal(restored.alert(),52);
  restored.tick(1500);assert.equal(restored.alert(),52);
  p.x=3;p.y=7;api.tick(5200);assert.equal(api.alert(),64);
  p.y=3;api.setAlert(97);api.tick(9600);assert.equal(api.alert(),100);assert.equal(api.host.alertLevel,100);
  api.tick(9700);assert.equal(api.alert(),100);
 }
 for(const protect of ["paused","briefing","dead","sanctuary","trainingRun","trainingWorld","trainingHost","invalidAlert"]){
  const h=alarm(),p=player(3,3),w={...world},api=native(SYS,W,w,h,[p]);
  if(protect==="paused")api.mode("paused");
  if(protect==="briefing")api.briefing(true);
  if(protect==="dead")p.health=0;
  if(protect==="sanctuary")w.sanctuaryRooms=[0];
  if(protect==="trainingRun")api.run.tutorialSandbox=true;
  if(protect==="trainingWorld")w.r413Training=true;
  if(protect==="trainingHost")api.host.trainingFixture={};
  if(protect==="invalidAlert")api.setAlert(NaN);
  api.tick(1500);assert.equal(h.r507AlarmCycle,undefined);assert.equal(api.syncs(),0);
 }
 {
  const h=alarm();
  for(let i=0;i<3;i++){assert(at(h,i,1500+350*i-1).warning);assert(at(h,i,1500+350*i).active);assert(!at(h,i,2100+350*i).active);}
  for(let i=0;i<3;i++)assert(at(h,i,7400+1500+350*(2-i)).active);
  const plans=new Function("W",src.slice(a,b)+"return r492GalleryTypes")(W);
  for(let floor=12;floor<=15;floor++){
   const oldRun={seed:"R505-VARIETY-0",r505GalleryMix:1},newRun={...oldRun,r507AlarmMix:1};
   const previous=plans(floor,4,oldRun),next=plans(floor,4,newRun);
   assert(!previous.includes("alarmConduit"));assert(!plans(floor,4,{...newRun,daily:true}).includes("alarmConduit"));
   assert(!plans(floor,4,{...newRun,tutorialSandbox:true}).includes("alarmConduit"));
   if(floor===14){assert.equal(next[3],"alarmConduit");assert.deepEqual(next.slice(0,3),previous.slice(0,3));}
   else assert.deepEqual(next,previous);
  }
  const first=src.indexOf("  function r485GalleryLayout("),last=src.indexOf("  function r485GalleryTypes(",first);
  const layout=new Function(src.slice(first,last)+"return r485GalleryLayout")();
  const map=Array.from({length:18},()=>Array(18).fill(0)),room={x:2,y:2,w:12,h:12},blocked=new Set(["6,6"]);
  for(let variant=0;variant<10;variant++){
   const cells=layout(room,map,"alarmConduit",variant,[{x:2,y:8},{x:14,y:8}],blocked);
   assert(cells.length>=3&&cells.length%3===0);assert(cells.every(q=>q.r485Length===3&&!blocked.has(q.x+","+q.y)&&Math.abs(q.x-2)+Math.abs(q.y-8)>2&&Math.abs(q.x-14)+Math.abs(q.y-8)>2));
  }
  const renderEnd=render.indexOf("function drawDedicatedHazards()",rb);
  const alarmDraw=new Function("C","ctx",render.slice(rb,renderEnd)+"return r485DrawGalleryCell")({tile:42},ctx);
  for(const phase of ["idle","warning","active","recover"])for(const cell of h.cells)for(const reduced of [true,false]){
   calls=[];alarmDraw({x:0,y:0},h,cell,{warning:phase==="warning",active:phase==="active",stage:phase,progress:.5},reduced);
   assert.equal(depth,0);assert(calls.length>=8);assert.equal(calls.some(v=>v[0]==="border"),phase==="warning"||phase==="active");
  }
  assert(render.includes('"aegisLattice","alarmConduit"].includes(hazard.type)'));
 }
 console.log("R507 alarm conduit timing, shared alert, protected contacts, reload ledger, layout and render path PASS");

// Iron Maw. The two outside plates and the centre use the same saved
// trigger, with independent warnings and no overlap between impacts.
{
 const maw=()=>({...make("ironMaw"),period:5000,warningMs:1250,activeMs:550});
 const plan=new Function("W",src.slice(a,b)+"return r492GalleryTypes")(W);
 const opts={seed:"R505-VARIETY-5",r505GalleryMix:1,r507AlarmMix:1,r511MawMix:1};
 assert.deepEqual(plan(15,4,opts),["arrows","gloomPrism","arcRune","ironMaw"]);
 for(const flag of ["daily","tutorial","tutorialSandbox","specialMode"])
   assert(!plan(15,4,{...opts,[flag]:true}).includes("ironMaw"));
 for(let segment=0;segment<3;segment++){
   const h=maw(),p=player(3+segment,3),advance=t=>SYS.r486AdvanceGalleryTriggers(world,{hazardRooms:[h]},[p],t);
   advance(100);
   const restored=JSON.parse(JSON.stringify(h));
   for(const [age,outer,inner] of [[0,"warning","armed"],[1249,"warning","armed"],[1250,"active","armed"],[1799,"active","armed"],[1800,"recover","warning"],[3049,"recover","warning"],[3050,"recover","active"],[3599,"recover","active"],[3600,"recover","recover"],[5000,"idle","idle"]]){
     for(const q of [h,restored])for(let i=0;i<6;i++){
       const state=at(q,i,age+100),expected=i>=3?"idle":i===1?inner:outer;
       assert.equal(state.stage,expected);
       assert.equal(state.active,expected==="active");
       assert.equal(state.warning,expected==="warning");
     }
   }
   advance(5100);advance(5400);assert.equal(at(h,0,5400).stage,"idle");
   p.x=2;advance(5500);p.x=4;advance(5600);assert.equal(at(h,0,5600).cycle,2);
   advance(100);assert(!at(h,0,6850).active,"rewound clock cannot replay a bite");
 }
 const h=maw(),left=player(3,3),centre={...player(4,3),id:"p2"},api=native(SYS,W,world,h,[left,centre]);
 api.tick(0);api.tick(1249,1249);assert.equal(api.damage.length,0);
 api.tick(1250,1);api.tick(1500,250);assert.deepEqual([left.health,centre.health],[7,8]);
 left.y=2;api.tick(1800,300);api.tick(3050,1250);api.tick(3500,450);
 assert.deepEqual([left.health,centre.health],[7,7]);assert.equal(api.events.length,2);
 for(const problem of ["missing","duplicate","dead","sanctuary","stepped clear"]){
   const hz=maw(),p=player(3,3);
   if(problem==="missing")hz.cells.splice(1,1);
   if(problem==="duplicate")hz.cells[1].r485Segment=0;
   if(problem==="dead")p.health=0;
   const w=problem==="sanctuary"?{...world,sanctuaryRooms:[0]}:world;
   const session=native(SYS,W,w,hz,[p]);session.tick(0);
   if(problem==="stepped clear")p.y--;
   session.tick(1250,1250);session.tick(3050,1800);
   assert.equal(session.damage.length,0,problem);
 }
 const paint=new Function("C","ctx",render.slice(rb,render.indexOf("function drawDedicatedHazards(",rb))+"return r485DrawGalleryCell")({tile:42},ctx);
 assert.match(render,/\["ironMaw",[^\]]+\]\.includes\(hazard.type\)\)\{r485DrawGalleryCell/);
 let samples=0;
 for(const axis of ["h","v"])for(const reduced of [false,true])for(const t of [0,1250,1800,3050,3600,5000])for(let i=0;i<3;i++){
   const state=at(h,i,t);calls=[];paint({x:0,y:0},h,{...h.cells[i],r485Axis:axis},state,reduced);
   assert.equal(depth,0);assert.equal(calls.filter(v=>v[0]==="path").length,10);
   assert.equal(calls.some(v=>v[0]==="border"),state.warning||state.active);samples++;
 }
 console.log("Iron Maw dual strike, escape, saved trigger, co-op and rendering PASS",samples,"frames");
}
