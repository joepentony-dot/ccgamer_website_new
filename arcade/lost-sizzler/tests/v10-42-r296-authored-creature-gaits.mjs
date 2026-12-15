import fs from "node:fs";
import assert from "node:assert/strict";
const source=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const cut=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+1);assert.ok(i>=0&&j>i);return source.slice(i,j)};
const visuals=new Map();
const api=new Function("enemyVisuals",cut("function enemySpriteSeed(","function enemyPalette(")+cut("function r291EnemyAttackMotion(","function r291ActorContact(")+cut("function r286AuthoredEnemyPose(","function drawAuthoredDungeonEnemySprite(")+"return r286AuthoredEnemyPose")(visuals);
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++};
const species=["spider","ghost","skeleton","root","knight","ambusher","hunter","ranger","firebreather"];
for(const kind of species)for(const still of [false,true]){
 const e=Object.freeze({id:"same",kind,x:8,y:9,aiState:"chase"});
 for(const moving of [false,true]){
  visuals.set(e.id,{rx:moving?7.7:8,ry:9});
  for(let now=0;now<2000;now+=37){
   const p=api(e,now,still);
   ok(p.state===(moving?"move":"idle"),"interpolation owns gait");
   ok(moving?p.column>=2&&p.column<=3:p.column>=0&&p.column<=1,"original art cells");
   ok(p.x===0&&p.y>=-3.5&&p.y<=0,"bounded visual offset");
   ok(p.scaleX>=.94&&p.scaleX<=1.06&&p.scaleY>=.94&&p.scaleY<=1.06,"bounded shape");
   ok(!still||(p.y===0&&p.lean===0&&p.scaleX===1&&p.scaleY===1),"reduced motion");
   if(!moving&&!still&&kind==="ghost")ok(p.y<0,"hover at rest");
  }
 }
}
visuals.set("same",{rx:7.7,ry:9});
const signature=kind=>JSON.stringify(Array.from({length:20},(_,i)=>api({id:"same",kind,x:8,y:9},i*73,false)));
ok(new Set(["spider","ghost","skeleton","root","knight","hunter"].map(signature)).size===6,"distinct gaits");
for(const kind of species){
 const e={kind,x:8,y:9,id:"same",_attackAnimAt:100,_attackAnimMs:360};
 ok(api(e,280,false).state==="attack","attack priority");
 ok(api({...e,hitStunMs:90},280,false).state==="hurt","hurt priority");
 ok(api({...e,__defeatProgress:.5},280,false).state==="death","defeat priority");
}
console.log("R296 creature-specific authored gait PASS",checks);
