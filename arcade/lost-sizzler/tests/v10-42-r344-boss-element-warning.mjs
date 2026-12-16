import assert from "node:assert/strict";
import fs from "node:fs";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const play=read("game-play.js"),render=read("game-render.js");
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const shots=[],colours=[],labels=[];
const ctx={save(){},restore(){},beginPath(){},arc(){},stroke(){colours.push(this.strokeStyle)},moveTo(){},lineTo(){}};
const boss={id:"boss",alive:true,hp:30,maxHp:100,x:10,y:10,moveCooldown:200,attackCooldown:500};
const fight={bossId:"boss",floor:15,roomId:2,name:"Final keeper",style:"shock",phase:3,triggered:true,cleared:false,attackMs:600};
const host={r114BossFight:fight,enemies:[boss],doors:[]};
const api=new Function("host","ctx","C","label","spawnEnemyShot","S","performance",`
let shake=0;const bossFightState=()=>host.r114BossFight,bossEnemyForFight=()=>host.enemies[0];
${cut(play,"function bossBurst(","function bossRewardCell(")}
${cut(play,"function updateBossFight(","function triggerBoulder(")}
${cut(render,"function drawGuardianBurstWarning(","// Large bosses have")}
return {updateBossFight,drawGuardianBurstWarning,bossBurst};
`)(host,ctx,{tile:32},(...a)=>labels.push(a),s=>shots.push(s),{sfx(){}},{now:()=>123456});
for(let i=0;i<6;i++){
 const expected=i%2?"fire":"shock";fight.attackMs=600;shots.length=0;labels.length=0;colours.length=0;
 const before=JSON.stringify(fight);assert.equal(api.drawGuardianBurstWarning(boss,100,100),true);assert.equal(JSON.stringify(fight),before);
 assert.equal(labels[0][0],expected.toUpperCase()+" BURST — MOVE");assert.equal(colours.at(-1),expected==="fire"?"#ff795d":"#b5d9ff");
 api.updateBossFight(600);assert.equal(shots.length,8);assert.ok(shots.every(s=>s.style===expected&&s.power===3&&Number.isInteger(s.dx)&&Number.isInteger(s.dy)));assert.equal(fight.r344BurstIndex,(i+1)%2);assert.equal(fight.attackMs,1850);
}
fight.floor=10;fight.attackMs=600;shots.length=0;labels.length=0;assert.equal(api.drawGuardianBurstWarning(boss,100,100),true);assert.equal(labels.length,0);api.updateBossFight(600);assert.ok(shots.every(s=>s.style==="shock"));assert.equal(fight.r344BurstIndex,0);
assert.match(play,/fight\.triggered=true;fight\.phase=1;fight\.attackMs=2200;fight\.lastPhase=1;fight\.r344BurstIndex=0;/);
console.log("R344 final boss warning / authoritative element alternation PASS");
