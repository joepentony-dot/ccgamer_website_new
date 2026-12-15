import fs from "node:fs";
import assert from "node:assert/strict";
const read=name=>fs.readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
const render=read("game-render.js"),play=read("game-play.js");
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i);return s.slice(i,j)};
let now=1000,shots=[],sound=[],checks=0;
const window={},ok=(v,m)=>{assert.ok(v,m);checks++};
const api=new Function("window","performance","spawnEnemyShot","S",cut(render,"const r295BossBurstMotion=","// Original 0x72 v1.7 monster rectangles")+cut(play,"function bossBurst(","function bossRewardCell(")+"let shake=0;return {bossBurst,r295BossBurstPose,r286BossPresentation}")(window,{now:()=>now},s=>shots.push(s),{sfx:s=>sound.push(s)});
for(const floor of [5,10,15])for(const phase of [1,2,3])for(const still of [false,true]){
 const boss=Object.freeze({id:"boss",x:10,y:12,r114BossFloor:floor,facing:{x:1,y:0}}),fight=Object.freeze({name:"keeper",floor,style:"shock"});
 now=1000;shots=[];sound=[];ok(api.r295BossBurstPose(boss,now,still)===null,"no invented attack");
 api.bossBurst(fight,boss,phase);
 ok(shots.length===(phase===1?4:8)&&shots.every(s=>s.x===10&&s.y===12&&s.power===(phase===3?3:2)&&Number.isInteger(s.dx)&&Number.isInteger(s.dy)),"unchanged projectiles");
 ok(sound.length===1,"unchanged audio");
 const duration=360+phase*60;
 for(const age of [0,60,100,180,duration-1]){
  const pose=api.r286BossPresentation(boss,now+age,still);
  ok(pose.state==="attack"&&pose.x===0&&pose.lean===0,"radial attack pose");
  ok(pose.scaleX>=1&&pose.scaleX<=1.11&&pose.scaleY>=.91,"bounded recoil");
  ok(!still||pose.scaleX===1&&pose.scaleY===1&&pose.y===0,"reduced motion");
 }
 ok(api.r295BossBurstPose(boss,now+duration,still)===null,"expiry");
 ok(api.r295BossBurstPose(boss,now-1,still)===null,"no future event");
 ok(api.r295BossBurstPose({...boss},now,still)===null,"encounter identity");
 ok(Object.keys(boss).length===5,"no persisted state");
}
ok(!window.CCGRecordBossBurst(null,1,0),"invalid boss");
ok(!window.CCGRecordBossBurst({},1,NaN),"invalid time");
console.log("R295 real boss burst animation contracts PASS",checks);
