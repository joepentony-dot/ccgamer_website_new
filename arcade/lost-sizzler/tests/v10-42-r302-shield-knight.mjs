import fs from "node:fs";
import assert from "node:assert/strict";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const src=read("game-local-runtime.js"),i=src.indexOf("const r302ImpactOrigins="),j=src.indexOf("function damageEnemy(",i);
assert.ok(i>=0&&j>i);
const block=new Function(src.slice(i,j)+"return r302ShieldBlock")();
const e={id:"e1",alive:true,kind:"knight",r299Role:"shield",r302ShieldCharges:3,x:5,y:5,facing:{x:1,y:0}};
for(const f of [[1,0],[-1,0],[0,1],[0,-1]])for(let x=-4;x<=4;x++)for(let y=-4;y<=4;y++){
 const dot=x*f[0]+y*f[1],expected=dot>0&&dot/Math.hypot(x,y)>=.7071067;
 assert.equal(block({...e,facing:{x:f[0],y:f[1]}},2,"physical",{x,y}),expected);
}
for(const flag of ["follower","guardian","keyGuardian","champion","championName","ccgBoss","exitWarden","sigilDefender","r115TrialTarget","deathStalker","voidStalker","bridgeThief","timedHunter","arenaId","treasureGoblin"])assert.equal(block({...e,[flag]:true},2,"physical",{x:1,y:0}),false);
assert.equal(block({...e,r302ShieldCharges:0},2,"energy",{x:1,y:0}),false);
assert.equal(block({...e,hitStunMs:100},2,"energy",{x:1,y:0}),false);
assert.equal(block(e,2,"trap",{x:1,y:0}),false);
assert.equal(block(e,0,"physical",{x:1,y:0}),false);
assert.equal(block(e,2,"energy",null),false);
assert.equal(block(e,2,"energy",{x:NaN,y:0}),false);
const scoped=new Function(src.slice(i,j)+`
 let seen=[],nested=true;
 function damageEnemy(e,p,el,a){
   const v=r302ImpactOrigins.get(e);r302ImpactOrigins.delete(e);
   seen.push(r302ShieldBlock(e,p,el,v));
   if(nested){nested=false;damageEnemy(e,p,el,a)}
 }
 return {impact:r302PlayerImpact,damage:damageEnemy,seen};
`)();
scoped.impact(e,2,"energy",{x:0,y:0},{x:1,y:0});
scoped.damage(e,2,"energy",{x:6,y:5});
scoped.impact(e,2,"energy",{x:6,y:5},{x:-1,y:0});
assert.deepEqual(scoped.seen,[true,false,false,false],"only explicit impact vector is used and consumed exactly once");
assert.match(read("game-play.js"),/r302PlayerImpact\(e,b\.power,b\.element,owner,\{x:-b\.dx,y:-b\.dy,weapon:"gun"\}\)/);
assert.match(read("v10-25-melee-ammo-balance.js"),/r302PlayerImpact\(enemy,damage,"physical",p,\{x:-dir\.x,y:-dir\.y,weapon:"melee"\}\)/);
assert.match(read("game-play.js"),/r302PlayerImpact\(collision,p\.dashDamage,"physical",p,\{x:-dx,y:-dy\}\)/);
assert.match(src,/if\(r302ShieldBlock\(e,power,element,impactOrigin\)\)\{\s*e\.r302ShieldCharges--/);
const renderer=read("game-render.js"),drawStart=renderer.indexOf("function drawEnemy(e){"),drawEnd=renderer.indexOf("\nfunction ",drawStart+1);
assert.ok(drawStart>=0&&drawEnd>drawStart);
const enemyDraw=renderer.slice(drawStart,drawEnd);
for(const call of ["r302DrawShield","r303DrawMageWarning","r306DrawBerserkerWarning","drawEnemyChargeTelegraph"])assert.ok(enemyDraw.includes(call+"(e,cx,cy)"),call+" must remain wired to the enemy renderer");
assert.match(read("world.js"),/profile\.role==="shield"\?\{r302ShieldCharges:3\}/);
console.log("R302 finite frontal shield, flank bypass, protected actors and rendering PASS");

/* R345 review: execute the real sword and damage owners together. */
const swordSource=read("v10-25-melee-ammo-balance.js");
const swordStart=swordSource.indexOf("  function meleeAttack("),swordEnd=swordSource.indexOf("  function installCombat(",swordStart);
const damageEnd=src.indexOf("function r290FurnitureBurst(",j);
assert.ok(swordStart>=0&&swordEnd>swordStart&&damageEnd>j);
const duel=new Function(src.slice(i,damageEnd)+swordSource.slice(swordStart,swordEnd)+`
  let mode="playing",fire1=0,fire2=0,shake=0;
  const p1={x:6,y:5},p2={},run={alert:0},host={enemies:[],generators:[],revision:0};
  const PGR={breakSmoke(){}},S={sfx(){}},P={gold:"gold",blue:"blue",cyan:"cyan",orange:"orange",white:"white",purple:"purple"};
  const C={enemy:{hitStunMs:1000}},performance={now:()=>1000};
  const meleeFor=()=>({power:1,cooldown:390}),meleeDamageFor=()=>2,slashFx=()=>{},tutorialState=()=>null,sync=()=>{};
  const elementalDamage=(e,p)=>p,isDeathStalkerEnemy=()=>false,ring=()=>{},floatText=()=>{},burst=()=>{};
  let knockbacks=0;const knockEnemyAway=()=>{knockbacks++};
  return {swing:(target,x,y,dx,dy)=>{host.enemies=[target];p1.x=x;p1.y=y;fire1=0;return meleeAttack(p1,{x:dx,y:dy})},hazard:target=>damageEnemy(target,2,"trap",p1),knockbacks:()=>knockbacks};
`)();
const knight={...e,hp:20,maxHp:20,armor:0};
assert.equal(duel.swing(knight,6,5,-1,0),true);
assert.equal(knight.r302ShieldCharges,2);assert.equal(knight.hp,20);assert.equal(knight.hitStunMs,undefined);assert.equal(duel.knockbacks(),0);
assert.equal(duel.swing(knight,6,5,-1,0),true);
assert.equal(duel.swing(knight,6,5,-1,0),true);
assert.equal(knight.r302ShieldCharges,0);assert.equal(knight.hp,20);
assert.equal(duel.swing(knight,6,5,-1,0),true);assert.equal(knight.hp,18);
for(const [x,y,dx,dy] of [[4,5,1,0],[5,4,0,1],[5,6,0,-1]]){
  const flank={...e,hp:20,maxHp:20,armor:0};assert.equal(duel.swing(flank,x,y,dx,dy),true);
  assert.equal(flank.hp,18);assert.equal(flank.r302ShieldCharges,3);
}
const hazard={...e,hp:20,maxHp:20,armor:0};duel.hazard(hazard);
assert.equal(hazard.hp,18);assert.equal(hazard.r302ShieldCharges,3);
console.log("R345 actual sword shield routing: frontal depletion, flank and hazard bypass PASS");
