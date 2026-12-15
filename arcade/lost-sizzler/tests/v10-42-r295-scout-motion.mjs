import fs from "node:fs";
import assert from "node:assert/strict";
const read=name=>fs.readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
const render=read("game-render.js"),play=read("game-play.js");
const start=render.indexOf("const r295ScoutMotion="),end=render.indexOf("function drawR286NpcArtist(",start);
assert.ok(start>=0&&end>start);
const window={},pose=new Function("window",render.slice(start,end)+"return r295NpcPose")(window);
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++};
for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1]])for(const still of [false,true]){
 const scout=Object.freeze({id:"scout",x:5,y:6,following:true}),target={x:dx<0?9:1};
 ok(!pose(scout,"scout",true,1000,still,target).moving,"stationary follower");
 ok(window.CCGRecordScoutMotion(scout,5-dx,6-dy,5,6,1000),"actual movement recorded");
 for(const age of [-1,0,59,60,119,120,179,180,239,240,1000]){
  const p=pose(scout,"scout",true,1000+age,still,target),active=age>=0&&age<240;
  ok(p.moving===active,"actual gait interval");
  ok(p.frame>=0&&p.frame<=3,"sheet frame bounds");
  ok(!still||p.frame===0&&p.bob===0,"reduced motion");
  if(active&&dx)ok(p.flip===(dx<0),"actual horizontal facing");
  if(!active)ok(p.bob===0,"stationary feet");
  ok(!pose(scout,"merchant",true,1000+age,still,target).moving,"merchant remains idle");
  ok(!pose(scout,"scout",false,1000+age,still,target).moving,"unrescued scout remains idle");
 }
 ok(!window.CCGRecordScoutMotion(scout,5,6,5,6,2200),"no false movement");
 ok(!pose(scout,"scout",true,2200,still,target).moving,"stopped scout");
 ok(Object.keys(scout).length===4,"no mutation");
}
// A new movement event extends the active window without restarting gait.
for(const cadence of [16,33,60,138,144,239,240,300])for(const still of [false,true]){
 const scout=Object.freeze({id:"continuous",x:5,y:6}),frames=new Set(),start=3000;
 let last=-Infinity,gait=start;
 for(let elapsed=0;elapsed<2400;elapsed++){
  const now=start+elapsed;
  if(elapsed%cadence===0){
   if(now-last>=240)gait=now;
   last=now;ok(window.CCGRecordScoutMotion(scout,4,6,5,6,now),"continuous step");
  }
  const p=pose(scout,"scout",true,now,still,{x:0}),active=now-last<240;
  ok(p.moving===active,"moving window extends");
  if(active){ok(p.frame===(still?0:Math.floor((now-gait)/60)%4),"independent gait clock");frames.add(p.frame);}
 }
 ok(frames.size===(still?1:4),"all authored walk frames appear");
 const stop=last+240;
 ok(!pose(scout,"scout",true,stop,still,null).moving,"idle after last step");
 ok(window.CCGRecordScoutMotion(scout,6,6,5,6,stop+30),"resume after rest");
 const resumed=pose(scout,"scout",true,stop+30,still,null);
 ok(resumed.moving&&resumed.frame===0&&resumed.flip,"new gait cycle after rest");
}
ok(!window.CCGRecordScoutMotion(null,1,2,2,2,0),"missing scout");
ok(!window.CCGRecordScoutMotion({},1,2,NaN,2,0),"invalid coordinate");
ok(play.includes("window.CCGRecordScoutMotion?.(r,fromX,fromY,r.x,r.y,now)"),"canonical movement owner");
ok(render.includes("const sx=(pose.moving?192:128)+16*pose.frame"),"actual atlas frame selection");
console.log("R295 scout motion actual-source checks PASS",checks);
