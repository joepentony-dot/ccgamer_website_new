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


function verifyR380BossArtwork(render,assert){
 const start=render.indexOf("const R380_BOSS_PALETTES="),end=render.indexOf("function drawGrotesqueBossSprite(",start);assert.ok(start>=0&&end>start);
 const ops=[],images=[],stack=[];const ctx={imageSmoothingEnabled:true,shadowBlur:5,filter:"none",save(){stack.push([this.imageSmoothingEnabled,this.shadowBlur,this.filter])},restore(){[this.imageSmoothingEnabled,this.shadowBlur,this.filter]=stack.pop()},scale(...a){ops.push(a)},drawImage(...a){ops.push(a)}};
 const document={createElement(){const image={pixels:0,getContext(){return {fillRect(){image.pixels++}}}};images.push(image);return image}};
 const api=new Function("ctx","document",render.slice(start,end)+"return {cell:r380BossCell,frame:r380BossFrame,draw:r380DrawBossArt}")(ctx,document);
 const hash=c=>Array.from(c.pixels).join(","),silhouettes=new Set();
 for(const floor of [5,10,15]){
  const base=api.cell(floor,"idle",0);silhouettes.add(Array.from(base.pixels,v=>v>0?1:0).join(""));
  for(const state of ["idle","move","attack","hurt"])for(let f=0;f<4;f++){
   const c=api.cell(floor,state,f);assert.equal(c.width,48);assert.equal(c.height,54);assert.equal(c.pixels.length,2592);assert.ok(c.pixels.filter(v=>v>0).length>400);assert.ok(c.pixels.every(v=>v<c.colours.length));assert.equal(hash(c),hash(api.cell(floor,state,f)));
  }
  assert.notEqual(hash(api.cell(floor,"move",1)),hash(api.cell(floor,"move",3)));
  assert.notEqual(hash(api.cell(floor,"attack",0)),hash(api.cell(floor,"attack",2)));
  assert.notEqual(hash(api.cell(floor,"hurt",1)),hash(base));
  const actor=Object.freeze({facing:{x:-1},flash:1}),pose=Object.freeze({state:"attack",progress:.62});ops.length=0;
  assert.equal(api.draw(actor,floor,pose,1000,false),true);assert.equal(stack.length,0);assert.equal(ctx.filter,"none");assert.equal(ctx.shadowBlur,5);assert.equal(ctx.imageSmoothingEnabled,true);
  assert.equal(ops[0][0],-1);assert.equal(ops[1][1],-44);assert.equal(ops[1][2],-72);assert.equal(ops[1][3],88);assert.equal(ops[1][4],99);const first=ops[1][0],count=images.length;
  ops.length=0;assert.ok(api.draw(actor,floor,pose,2000,false));assert.equal(ops[1][0],first);assert.equal(images.length,count);
  assert.equal(api.frame({state:"attack",progress:.99},500,true).frame,2);assert.equal(api.frame({state:"move",progress:.99},500,true).frame,0);assert.equal(api.frame({state:"attack",progress:.99},500,false).frame,3);
 }
 assert.equal(silhouettes.size,3);
 assert.ok(render.includes("r380DrawBossArt(e,floor,pose,performance.now(),still)||r286DrawBossArtist"));
}
verifyR380BossArtwork(render,assert);
console.log("R380 original distinct boss silhouettes, attack frames and cache PASS");
