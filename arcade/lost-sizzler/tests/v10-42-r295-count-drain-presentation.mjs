import fs from "node:fs";
import assert from "node:assert/strict";
const read=name=>fs.readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
const render=read("game-render.js"),play=read("game-play.js");
const start=render.indexOf("const r295CountDrainMotion="),end=render.indexOf("function r286CountArtistCell(",start);
assert.ok(start>=0&&end>start);
let checks=0,ops=[],stack=[];
const initial={globalAlpha:.8,shadowBlur:3,strokeStyle:"#aaa",fillStyle:"#bbb",lineWidth:2};
const ctx=new Proxy({...initial,save(){stack.push(Object.fromEntries(Object.keys(initial).map(k=>[k,this[k]])))},restore(){Object.assign(this,stack.pop())}},{get(t,k){return t[k]??((...args)=>ops.push([k,...args]))}});
const window={},api=new Function("window",render.slice(start,end)+"return {r295CountDrainPose,r295DrawCountDrain}")(window);
const ok=(v,m)=>{assert.ok(v,m);checks++};
for(const still of [false,true])for(const col of ["#ff314f","#af80ff"]){
 const count=Object.freeze({id:"count",x:4,y:6});
 ok(api.r295CountDrainPose(count,0,still)===null,"no invented event");
 ok(window.CCGRecordCountDrain(count,1000),"actual event");
 for(const age of [-1,0,40,83,180,300,459,460,1000]){
  const pose=api.r295CountDrainPose(count,1000+age,still),active=age>=0&&age<460;
  ok(Boolean(pose)===active,"bounded duration");ops=[];
  ok(api.r295DrawCountDrain(ctx,pose,col,still)===active,"draw guard");
  ok(ops.filter(x=>x[0]==="ellipse").length===(active?4:0),"four broken arcs");
  ok(ops.filter(x=>x[0]==="fillRect").length===(active&&!still?4:0),"motion budget");
  ok(stack.length===0&&Object.keys(initial).every(k=>ctx[k]===initial[k]),"canvas restoration");
  if(active){ok(pose.scale>=1&&pose.scale<=1.045,"bounded scale");ok(!still||pose.scale===1&&pose.radius===23,"reduced motion");}
 }
 ok(api.r295CountDrainPose({...count},1001,still)===null,"separate identity");
 ok(Object.keys(count).length===3,"no state mutation");
}
ok(!window.CCGRecordCountDrain(null,0),"invalid actor");
ok(!window.CCGRecordCountDrain({},NaN),"invalid time");
ok(play.includes("if(ticks>0)try{window.CCGRecordCountDrain?.(s,performance.now())}"),"real drain owner");
ok(render.includes("if(drain&&!severe)r295DrawCountDrain(ctx,drain,col,still)"),"active renderer route");
console.log("R295 Count Loadula drain presentation PASS",checks);
