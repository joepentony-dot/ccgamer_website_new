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
assert.match(read("game-play.js"),/r302PlayerImpact\(e,b\.power,b\.element,owner,\{x:-b\.dx,y:-b\.dy\}\)/);
assert.match(read("game-play.js"),/r302PlayerImpact\(collision,p\.dashDamage,"physical",p,\{x:-dx,y:-dy\}\)/);
assert.match(src,/if\(r302ShieldBlock\(e,power,element,impactOrigin\)\)\{\s*e\.r302ShieldCharges--/);
const renderer=read("game-render.js"),drawStart=renderer.indexOf("function drawEnemy(e){"),drawEnd=renderer.indexOf("\nfunction ",drawStart+1);
assert.ok(drawStart>=0&&drawEnd>drawStart);
const enemyDraw=renderer.slice(drawStart,drawEnd);
for(const call of ["r302DrawShield","r303DrawMageWarning","r306DrawBerserkerWarning","drawEnemyChargeTelegraph"])assert.ok(enemyDraw.includes(call+"(e,cx,cy)"),call+" must remain wired to the enemy renderer");
assert.match(read("world.js"),/profile\.role==="shield"\?\{r302ShieldCharges:3\}/);
console.log("R302 finite frontal shield, flank bypass, protected actors and rendering PASS");
