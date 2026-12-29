import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";
import vm from "node:vm";

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,"..");
const read=relative=>fs.readFileSync(path.join(root,relative),"utf8");

const render=read("js/game-render.js");
const play=read("js/game-play.js");
const audio=read("js/audio.js");
const melee=read("js/v10-25-melee-ammo-balance.js");

assert.match(render,/bladeHazard:make\(selected\("bladeHazard","assets\/pixel\/visual-overhaul\/0x72\/blade-saw\.png"\)\)/,
  "dedicated blade traps must use the imported CC0 blade asset");
assert.match(render,/hazardHole:make\(selected\("hazardHole","assets\/pixel\/visual-overhaul\/0x72\/hole\.png"\)\)/,
  "dedicated blade traps must retain visible floor housing");
// R346 replaced the imported saw with one original steel rotor; R446 ties
// its size and motion to the authoritative simulation phase. Keep the
// imported housing when available, and a readable fallback without it.
assert.match(render,/r346DrawSteelRotor\(C\.tile\*bladePose\.size,active,warning\)/,
  "blade hazard must use the single original steel rotor");
const bladeStart=render.indexOf("function r248WebHazardFrame("),bladeEnd=render.indexOf("// Wind presentation",bladeStart);
assert.ok(bladeStart>=0&&bladeEnd>bladeStart);
let depth=0,clock=0,quality="rich",motionEnabled=true,phase="idle",ops=[],stateCalls=0;
const art={complete:true,naturalWidth:16,naturalHeight:16},missing={complete:false,naturalWidth:0,naturalHeight:0};
const bladeCtx=new Proxy({save(){depth++},restore(){depth--}},{get(t,k){return t[k]??((...args)=>ops.push([k,...args]))},set(t,k,v){ops.push([k,v]);t[k]=v;return true}});
const hazard={type:"blade",period:2300,warningMs:700,phase:0,cells:[{x:3,y:4,group:2}]};
const host={floorElapsed:0,hazardRooms:[hazard]};
const assets={bladeHazard:art,hazardHole:art};
const scope={host,run:{elapsed:1},ctx:bladeCtx,C:{tile:42},P:{red:"#f00",gold:"#fc0"},focus:{},performance:{now:()=>clock},dungeonReducedMotion:()=>!motionEnabled,dungeonRenderQuality:()=>quality,tileInRenderView:()=>true,visibleTo:()=>true,ws:(x,y)=>({x:x*42,y:y*42}),lostSizzlerPixelAssets:assets,SYS:{hazardCellState(h,x,y,elapsed){stateCalls++;assert.equal(h,hazard);assert.deepEqual([x,y,elapsed],[3,4,host.floorElapsed]);return {active:phase==="active",warning:phase==="warning"}}}};
const {paint,pose}=new Function(...Object.keys(scope),render.slice(bladeStart,bladeEnd)+"\nreturn {paint:drawDedicatedHazards,pose:r446BladePose};")(...Object.values(scope));
function sample(time,elapsed){clock=time;host.floorElapsed=elapsed;ops=[];const before=stateCalls,original=JSON.stringify(host);paint();assert.equal(depth,0);assert.equal(stateCalls,before+1);assert.equal(JSON.stringify(host),original);return ops.slice()}
for(const q of ["rich","reduced","severe"])for(const motion of [false,true])for(const state of ["idle","warning","active"])for(const loaded of [false,true]){
  quality=q;motionEnabled=motion;phase=state;assets.bladeHazard=loaded?art:missing;assets.hazardHole=loaded?art:missing;
  const times=state==="warning"?[140,560]:state==="active"?[800,1200]:[1800,2100],animated=q==="rich"&&motion;
  const a=sample(100,times[0]),b=sample(625,times[1]),sameSimulation=sample(625,times[0]);
  const expected=pose(hazard,{active:state==="active",warning:state==="warning"},times[0],!animated);
  assert.equal(a.filter(v=>v[0]==="drawImage").length,loaded?1:0,"only the optional floor housing may use an image; the rotor must always be native");
  if(loaded)assert.equal(a.find(v=>v[0]==="drawImage")[1],art);
  assert.equal(a.filter(v=>v[0]==="globalCompositeOperation"&&v[1]==="lighter").length,animated&&state==="active"?1:0);
  const rotations=a.filter(v=>v[0]==="rotate");assert.equal(rotations.length,5,"one rotor plus four steel blades");
  assert.deepEqual(rotations.slice(1).map(v=>v[1]),[0,Math.PI/2,Math.PI,Math.PI*1.5]);
  assert.equal(rotations[0][1],expected.spin);
  assert.equal(sameSimulation.find(v=>v[0]==="rotate")[1],expected.spin,"wall time alone must never rotate the gameplay warning");
  const p2=pose(hazard,{active:state==="active",warning:state==="warning"},times[1],!animated);
  assert.equal(expected.size,state==="active"?.94:state==="warning"?(animated?.64+.16*times[0]/700:.80):.64);
  if(!animated||state==="idle")assert.equal(expected.spin,0);
  if(!animated)assert.deepEqual(a,b,"reduced graphics and accessibility motion must remain steady");
  if(animated&&state!=="idle")assert.notEqual(expected.spin,p2.spin);
  if(animated&&state==="warning")assert.ok(p2.size>expected.size,"warning rotor must extend progressively");
  if(state==="warning")assert.ok(a.some(v=>v[0]==="setLineDash"&&v[1].length===2),"warning is visible with or without artwork");
}

assert.match(render,/drawAmbientMotes\(\)[\s\S]*!dungeonRenderRichFx\(\)/,
  "ambient decoration must shed itself outside the hysteretic R70 rich-quality state");
// Execute the actual renderer. Accessibility motion and graphics quality are
// independent; a declaration-order snapshot cannot protect either behaviour.
let now=1000;
const motion={matches:false},calls=[];
const ctx=new Proxy({}, {
  get(target,key){return target[key]??((...args)=>{
    calls.push([key,...args]);
    if(key==="createRadialGradient")return{addColorStop(){}};
  })},
  set(target,key,value){target[key]=value;calls.push([key,value]);return true}
});
const sandbox={window:{matchMedia:()=>motion},document:{querySelector:()=>null,getElementById:()=>null},
  performance:{now:()=>now},ctx,C:{tile:32,player:{torchRadius:7},enemy:{followerLightRadius:10}},
  P:{orange:"#ff9933",gold:"#ffcc66"},focus:{x:2,y:2,rx:2,ry:2,torchMs:1000},
  world:{wallLights:[{x:3,y:2,radius:5}],fireplaces:[{x:4,y:2}],exit:{x:5,y:2}},
  host:{exitOpen:true,enemies:[{id:"follower",x:6,y:2,alive:true,follower:{}}],generators:[],shrines:[]},
  enemyVisuals:new Map(),bullets:[],enemyBullets:[],hazards:[],view:{x:0,y:0,w:320,h:240}};
vm.createContext(sandbox);
vm.runInContext(render,sandbox,{timeout:1000});
// Record pool submissions rather than emulating Canvas gradient rasterisation.
Object.assign(sandbox,{tileInRenderView:()=>true,visibleTo:()=>true,md:()=>0,
  ws:(x,y)=>({x:x*32,y:y*32}),enemySpriteSeed:()=>1,lightPool:(...args)=>calls.push(["pool",...args])});
const performanceOwner=sandbox.window.CCGLostSizzlerV142R70RenderPerformance;
function lightingAt(quality,reducedMotion,timestamp){
  performanceOwner.state.quality=quality;motion.matches=reducedMotion;now=timestamp;calls.length=0;
  vm.runInContext("drawWallLights();drawDynamicLighting();",sandbox,{timeout:1000});
  return JSON.parse(JSON.stringify(calls));
}
for(const quality of ["rich","reduced","severe"]){
  const first=lightingAt(quality,true,1000),later=lightingAt(quality,true,1700);
  assert.deepEqual(first,later,`${quality}: reduced-motion fire and halos must stay steady as time advances`);
  assert.ok(first.some(row=>row[0]==="fill"),`${quality}: physical wall flames must remain visible`);
  const pools=first.filter(row=>row[0]==="pool");
  for(const rgb of ["255,177,67","255,125,42","255,157,54","164,94,255"])
    assert.ok(pools.some(row=>row[4]===rgb),`${quality}: essential player/fireplace/wall/exit illumination ${rgb} must remain`);
  assert.equal(first.some(row=>row[0]==="createRadialGradient"),quality==="rich","only rich quality may draw the optional vignette");
  assert.equal(pools.some(row=>row[4]==="255,142,48"),quality!=="severe","severe must shed optional follower halos");
  const normal=lightingAt(quality,false,1000),normalLater=lightingAt(quality,false,1700);
  if(quality==="rich")assert.notDeepEqual(normal,normalLater,"normal rich fire must animate");
  else assert.deepEqual(normal,normalLater,`${quality}: slowdown fallback must shed decorative motion`);
}
assert.equal(performanceOwner.reducedMotion(),false,"live media preference changes must apply without reloading");
assert.match(render,/if\(!richFx\)return;[\s\S]*createRadialGradient/,
  "the vignette pass must be limited to stable rich-quality rendering");

assert.match(render,/function tileInRenderView\(x,y,pad=2\)/,
  "renderer must expose a cheap camera-bound culling predicate");
assert.match(render,/function drawEnemy\(e\)[\s\S]*!tileInRenderView\(e\.x,e\.y,3\)[\s\S]*!visibleTo/,
  "enemy rendering must cull offscreen entities before expensive visibility checks");
assert.match(render,/function drawItem\(i\)[\s\S]*!tileInRenderView\(i\.x,i\.y,2\)[\s\S]*!visibleTo/,
  "item rendering must cull offscreen pickups before expensive visibility checks");
assert.match(render,/for\(const d of world\.decor\|\|\[\]\)[\s\S]*!tileInRenderView\(d\.x,d\.y,2\)[\s\S]*!visibleTo/,
  "furniture rendering must cull offscreen decor before line-of-sight work");
assert.match(render,/function drawFog\(\)[\s\S]*quality=dungeonRenderQuality\(\),severe=quality==="severe"[\s\S]*torchEnemies=\(host\.enemies\|\|\[\]\)\.filter\(e=>e\.alive&&e\.follower\)\.filter\(e=>!severe/,
  "fog lighting must preserve follower discovery while shedding follower-light comparisons only in the stable severe tier");

assert.match(audio,/melee:\(\)=>\{noise\(/,
  "R69 must provide a dedicated procedural melee SFX fallback");
assert.match(melee,/S\.sfx\("melee"\)/,
  "sword attacks must use the dedicated melee SFX instead of the dash cue");
assert.match(audio,/hazardwarn:\(\)=>/,
  "hazard warning must have a dedicated non-voice SFX cue");
assert.match(audio,/bladehit:\(\)=>/,
  "blade contact must have a dedicated impact SFX cue");
assert.match(play,/S\.sfx\("hazardwarn"\)[\s\S]*hazardWarning/,
  "hazard-cycle warning must pair its SFX with the recorded warning voice");
// R485/R486 crusher and counterweight mechanisms share the steel impact cue.
// Check the actual contact owner, including warning-only and duplicate-contact paths.
const contactStart=play.indexOf("const r298HazardSamples=new WeakMap();");
const contactEnd=play.indexOf("function surroundingsTick()",contactStart);
assert.ok(contactStart>=0&&contactEnd>contactStart);
for(const kind of ["blade","crusher","counterweight","arrows","embers","gasVent","arcRune","runeMine","siphonGrate"])for(const allowDamage of kind==="siphonGrate"?[true]:[true,false]){
  const player={id:"P1",x:3,y:4,health:10,mana:10},trap={id:"test",type:kind,roomId:2,period:2300,title:"test"};
  const state={warning:true,active:false,group:0,cycle:0},sounds=[],voices=[],damage=[],impacts=[],labels=[];
  const contactHost={floorElapsed:100,hazardRooms:[trap]};
  const contactScope={mode:"playing",r491InBriefing:()=>false,host:contactHost,run:{elapsed:0},world:{},localPlayers:()=>[player],W:{roomAt:()=>2},SYS:{hazardCellState:()=>state,inSanctuary:()=>false},S:{sfx:(name)=>sounds.push(name)},window:{CCGLostSizzlerVoice:{say:(name)=>voices.push(name)}},P:{red:"red",orange:"orange",green:"green",cyan:"cyan"},C:{player:{ammoFlashMs:250}},burst:(...args)=>impacts.push(args),floatText:(...args)=>labels.push(args),sync(){},authoritativeDamagePlayer:(...args)=>{damage.push(args);if(allowDamage)args[0].health-=args[1]}};
  const update=new Function(...Object.keys(contactScope),play.slice(contactStart,contactEnd)+"\nreturn updateDedicatedHazards;")(...Object.values(contactScope));
  update(16);update(16);
  assert.deepEqual(sounds,["hazardwarn"]);assert.deepEqual(voices,["hazardWarning"]);assert.equal(damage.length,0);
  state.warning=false;state.active=true;contactHost.floorElapsed=800;
  update(16);update(1100);
  const accepted=allowDamage||kind==="siphonGrate";
  assert.deepEqual(sounds,accepted?["hazardwarn",["blade","crusher","counterweight"].includes(kind)?"bladehit":"trap"]:["hazardwarn"]);
  assert.deepEqual(voices,["hazardWarning"]);
  assert.equal(impacts.length,accepted?1:0,"only actual resource loss may emit an impact");
  assert.equal(labels.length,accepted?1:0,"denied damage must not display an impact label");
  if(accepted){assert.deepEqual(impacts[0].slice(0,2),[3,4]);assert.deepEqual(labels[0].slice(0,2),[3,4]);}
  if(kind==="siphonGrate"){assert.equal(damage.length,0);assert.equal(player.mana,7);assert.equal(player.health,10)}
  else {assert.equal(damage.length,1);assert.deepEqual(damage[0],[player,1,false,"test trap"]);assert.equal(player.health,allowDamage?9:10);assert.equal(player.mana,10)}
}

// Phase-dependent rotor sizes are verified above in the actual renderer.
console.log("Dungeon R69 hazard presentation contract remains compatible with R70 hysteretic performance recovery.");
