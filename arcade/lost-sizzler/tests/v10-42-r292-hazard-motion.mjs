import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");

const names=["r292SpikeAssembly","r292CrossbowCycle","r292CrossbowMount","r292HazardMotion","r292DrawBladeMechanism","r292DrawEmberAtmosphere","r292DrawBoulderDust"];
const code=names.map(name=>{
  const start=source.indexOf("function "+name+"(");
  const end=source.indexOf("\nfunction ",start+1);
  assert.ok(start>=0&&end>start,name+" missing");
  return source.slice(start,end);
}).join("\n");
const C={tile:42},calls=[],stack=[];
let failDraw=false;
const ctx={globalAlpha:.73,shadowBlur:7,fillStyle:"#abc",strokeStyle:"#def",lineWidth:3,
  save(){stack.push([this.globalAlpha,this.shadowBlur,this.fillStyle,this.strokeStyle,this.lineWidth]);},
  restore(){assert.ok(stack.length,"unbalanced restore");[this.globalAlpha,this.shadowBlur,this.fillStyle,this.strokeStyle,this.lineWidth]=stack.pop();},
  createRadialGradient(...args){record("gradient",args);return {addColorStop(...a){record("stop",a)}}}
};
function record(kind,args){for(const a of args)if(typeof a==="number")assert.ok(Number.isFinite(a),kind+" nonfinite coordinate");calls.push([kind,...args]);if(failDraw&&kind==="fillRect")throw Error("injected canvas fault");}
for(const name of ["beginPath","rect","clip","stroke","arc","moveTo","lineTo","fill","ellipse","fillRect","translate","scale"])ctx[name]=(...args)=>record(name,args);
const api=new Function("C","ctx",code+"\nreturn {"+names.join(",")+"};")(C,ctx);
const state=()=>[ctx.globalAlpha,ctx.shadowBlur,ctx.fillStyle,ctx.strokeStyle,ctx.lineWidth];
const before=state();
const tile=Object.freeze({x:90,y:80});
function draw(name,args,expectedClip=false){
  calls.length=0;api[name](...args);
  assert.equal(stack.length,0,name+" save/restore");assert.deepEqual(state(),before,name+" Canvas state");
  assert.ok(calls.length<120,name+" draw budget");
  if(expectedClip){assert.ok(calls.some(a=>a[0]==="clip"));const rect=calls.find(a=>a[0]==="rect");assert.deepEqual(rect,["rect",tile.x,tile.y,C.tile,C.tile]);}
  return calls.slice();
}
for(const size of [24,42,64]){
 C.tile=size;
 for(const now of [0,17,105,170,339,340,630,1447,13000])for(const still of [false,true])for(const [active,warning] of [[false,false],[false,true],[true,false]]){
   const m=api.r292HazardMotion(now,4,active,warning,still);
   assert.ok(m.phase>=0&&m.phase<1);assert.ok(m.glow>=.59&&m.glow<=1);
   assert.equal(m.sparks,active&&!still);if(still||(!active&&!warning))assert.equal(m.spin,0);
   const blade=draw("r292DrawBladeMechanism",[tile,active,warning,still,now,4],true);
   assert.equal(blade.filter(a=>a[0]==="arc").length,active&&!still?6:3);
   const ember=draw("r292DrawEmberAtmosphere",[tile,active,warning,now,still],active||warning);
   assert.equal(ember.filter(a=>a[0]==="fillRect").length,active&&!still?6:active||warning?1:0);
   for(const dir of [-1,1]){
     const cycle=api.r292CrossbowCycle(now,dir,active,warning,still,size);
     assert.ok(cycle.phase>=0&&cycle.phase<1);assert.ok(cycle.recoil>=0&&cycle.recoil<=size*.055);assert.ok(cycle.tension>=0&&cycle.tension<=1);
     if(still||!active){assert.equal(cycle.recoil,0);assert.equal(cycle.flash,0);}
     const mount=draw("r292CrossbowMount",[tile,dir,cycle,active,warning]);
     assert.ok(mount.some(a=>a[0]==="scale"&&a[1]===dir));
   }
   for(let frame=0;frame<4;frame++){
     const spike=draw("r292SpikeAssembly",[tile,active,still,frame],true);
     assert.equal(spike.filter(a=>a[0]==="stroke").length,active&&frame>0?6:4);
   }
 }
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])for(const progress of [0,.1,.5,.9,1]){
   const dust=draw("r292DrawBoulderDust",[120,130,size,dx,dy,progress]);
   assert.equal(dust.filter(a=>a[0]==="ellipse").length,5);
   for(const a of dust.filter(a=>a[0]==="ellipse")){assert.ok(a[3]>0&&a[4]>0);assert.ok(Math.abs(a[1]-120)<size&&Math.abs(a[2]-130)<size);}
 }
}
failDraw=true;assert.throws(()=>api.r292SpikeAssembly(tile,true,false,2),/injected canvas fault/);assert.deepEqual(state(),before);assert.equal(stack.length,0);
assert.throws(()=>api.r292DrawEmberAtmosphere(tile,true,false,100,false),/injected canvas fault/);assert.deepEqual(state(),before);assert.equal(stack.length,0);
failDraw=false;
for(const name of names.filter(n=>!["r292HazardMotion","r292CrossbowCycle"].includes(n)))assert.ok(source.split(name+"(").length>=3,name+" must have a real render caller");
console.log("R292 hazard geometry, timing, reduced motion and Canvas restoration contracts passed.");
