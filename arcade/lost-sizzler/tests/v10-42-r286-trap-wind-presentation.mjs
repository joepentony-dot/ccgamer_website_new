import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const src=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const segment=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert.ok(i>=0&&j>i);return src.slice(i,j)};
let q="rich",reduced=false,now=0,ops=[],depth=0,visible=true,distance=1,inView=true;
const art={complete:true,naturalWidth:16,naturalHeight:16};
const canvasStack=[];
const ctx=new Proxy({globalAlpha:1,createRadialGradient(...v){ops.push(["radial",...v]);return {addColorStop(...a){ops.push(["stop",...a])}}},save(){depth++;canvasStack.push(this.globalAlpha)},restore(){depth--;this.globalAlpha=canvasStack.pop()}}, {get(t,k){return t[k]??((...v)=>ops.push([k,...v]))},set(t,k,v){t[k]=v;ops.push([k,v&&typeof v.addColorStop==="function"?"radial-gradient":v]);return true}});
const world={map:Array.from({length:9},()=>Array(9).fill(1))},host={spiderNest:{corridorCells:[{x:4,y:4}]}},C={tile:42},focus={};
world.map[4][3]=world.map[4][4]=world.map[4][5]=0;
const scope={ctx,C,world,host,focus,lostSizzlerPixelAssets:{hazardHole:art},P:{green:"#0f0"},dungeonRenderQuality:()=>q,dungeonReducedMotion:()=>reduced,performance:{now:()=>now},visibleTo:()=>visible,md:()=>distance,tileInRenderView:()=>inView,ws:(x,y)=>({x:x*C.tile,y:y*C.tile}),r248WebHazardFrame:()=>1,r248WebDrawHazardArt:(...v)=>{ops.push(["flame",...v]);return true}};
vm.createContext(scope);vm.runInContext(segment("function r286SpikeFrame(","function drawTraps(")+segment("function r286WindLane(","function lightPool(")+segment("function r292HazardMotion(","function r292DrawBoulderDust("),scope);
for(const period of [400,1200,3000])for(const phase of [0,37,311])for(let t=0;t<period*2;t+=7){const trap={period,phase},active=(t+phase)%period<period*.46,before=JSON.stringify(trap),frame=scope.r286SpikeFrame(trap,t,active,false);assert.ok(active?frame>=1&&frame<=3:frame===0);assert.equal(scope.r286SpikeFrame(trap,t,active,true),active?3:0);assert.equal(JSON.stringify(trap),before)}
for(const kind of ["fire","shock","spike"])for(const active of [false,true])for(const still of [false,true]){
 ops=[];const ok=scope.r286DrawElementTrap({kind,phase:0},{x:0,y:0},active,still,300,"#f00");assert.equal(ok,kind!=="spike");assert.equal(depth,0);assert.equal(ops.filter(v=>v[0]==="flame").length,kind==="fire"&&active?1:0);assert.equal(ops.filter(v=>v[0]==="drawImage").length,kind==="spike"?0:1);
}
art.complete=false;assert.equal(scope.r286DrawElementTrap({kind:"fire"},{x:0,y:0},true,false,0,"#f00"),false);art.complete=true;
const spikes={...art,id:"raised-spikes"};scope.lostSizzlerPixelAssets.hazardSpikesR286=spikes;
for(const active of [false,true])for(const still of [false,true]){
 ops=[];assert.equal(scope.r286DrawSpikeBackup({x:10,y:20},active,still),true);
 assert.equal(depth,0);assert.ok(ops.some(v=>v[0]==="clip"));
 const draws=ops.filter(v=>v[0]==="drawImage");
 assert.equal(draws.length,1);assert.equal(draws[0][1],active?spikes:art);
 assert.ok(draws[0][2]>=10&&draws[0][3]>=20&&draws[0][2]+draws[0][4]<=52&&draws[0][3]+draws[0][5]<=62);
}
spikes.complete=false;assert.equal(scope.r286DrawSpikeBackup({x:0,y:0},true,false),false);
assert.equal(scope.r286DrawSpikeBackup({x:0,y:0},false,false),true);spikes.complete=true;
art.complete=false;assert.equal(scope.r286DrawSpikeBackup({x:0,y:0},false,false),false);
assert.equal(scope.r286DrawSpikeBackup({x:0,y:0},true,false),true);art.complete=true;
assert.ok(src.includes('t.kind==="spike"&&r286DrawSpikeBackup(s,active,still)'));
assert.ok(src.includes('hazardSpikesR286:make("assets/pixel/visual-overhaul/dawnlike/hardware-r286/spikes.png")'));


const beds=[{...art,id:"idle"},{...art,id:"active"}];scope.lostSizzlerPixelAssets.emberBedsR286=beds;
function element(kind,active,still,clock){
 ops=[];const trap={kind,phase:17},before=JSON.stringify(trap);
 assert.equal(scope.r286DrawElementTrap(trap,{x:10,y:20},active,still,clock,"#f00"),true);
 assert.equal(depth,0);assert.equal(JSON.stringify(trap),before);
 assert.ok(ops.some(v=>v[0]==="rect"&&v[1]===10&&v[2]===20&&v[3]===42&&v[4]===42));
 assert.ok(ops.some(v=>v[0]==="clip"));
 return ops.slice();
}
const picked=(active,still,clock)=>element("fire",active,still,clock).find(v=>v[0]==="drawImage")[1];
assert.equal(picked(false,false,300),beds[0]);assert.equal(picked(true,false,0),beds[0]);assert.equal(picked(true,false,190),beds[1]);assert.equal(picked(true,true,0),beds[1]);
beds[1].complete=false;assert.equal(picked(true,false,190),art);beds[1].complete=true;
const inactive=element("shock",false,false,0),live=element("shock",true,false,0),later=element("shock",true,false,120);
assert.equal(inactive.filter(v=>v[0]==="fillRect").length,25);
assert.equal(inactive.filter(v=>v[0]==="stroke").length,3);
assert.equal(live.filter(v=>v[0]==="stroke").length,19);
assert.equal(element("shock",true,true,0).filter(v=>v[0]==="stroke").length,15);
assert.equal(live.filter(v=>v[0]==="arc").length,5);
assert.equal(inactive.filter(v=>v[0]==="radial").length,0);assert.equal(live.filter(v=>v[0]==="radial").length,1);
assert.notDeepEqual(live,later);
assert.deepEqual(element("shock",true,true,0),element("shock",true,true,120));

function wind(t){now=t;ops=[];const before=JSON.stringify(world);scope.drawWindyCorridor();assert.equal(depth,0);assert.equal(JSON.stringify(world),before);return JSON.stringify(ops)}
for(const quality of ["rich","reduced","severe"])for(const rm of [false,true]){q=quality;reduced=rm;const a=wind(0),b=wind(120);if(!rm)assert.notEqual(a,b);else assert.equal(a,b);assert.ok(a.includes("clip"));const count=JSON.parse(a).filter(v=>v[0]==="bezierCurveTo").length,lanes=rm?2:quality==="severe"?1:quality==="reduced"?2:3;if(!rm)assert.ok(count>=lanes*3&&count<=lanes*6&&count%3===0);else assert.ok(count>=1&&count<=4)}
visible=false;distance=8;assert.equal(wind(0),"[]");visible=true;inView=false;assert.equal(wind(0),"[]");inView=true;world.map[4][4]=1;assert.equal(wind(0),"[]");world.map[4][4]=0;world.map[4][3]=world.map[4][5]=1;world.map[3][4]=world.map[5][4]=0;assert.ok(wind(0).includes("rotate"));

for(const tile of [32,42,64])for(const axis of [-5,0,1,7,80])for(const lane of [0,1,2])for(const clock of [0,120,750,1000000]){
 const p=scope.r286WindLane(axis,lane,tile,clock,false),next=scope.r286WindLane(axis+1,lane,tile,clock,false),still=scope.r286WindLane(axis,lane,tile,clock,true);
 assert.ok(Math.abs(p.x)<=tile*1.3+.001&&Math.abs(p.y)<=tile*.23+.001&&p.opacity>=.68&&p.opacity<=.77+.001&&still.opacity===.50);
 // Adjacent cells share the same world-space phase modulo one wavelength.
 const span=tile*2.6,delta=next.x-p.x+tile;
 assert.ok(Math.abs(delta)<.0001||Math.abs(Math.abs(delta)-span)<.0001);
 assert.deepEqual(still,scope.r286WindLane(axis,lane,tile,clock+5000,true));
}
assert.ok(src.includes("SYS.trapActive(t,now)"));assert.ok(src.includes("r286SpikeFrame(t,now,active,still)"));assert.ok(src.includes('TRAP — ${active?"ACTIVE":"SAFE CYCLE"}'));
console.log("R286 spike timing, element-specific traps, reduced motion, clipped wind and visibility PASS");
