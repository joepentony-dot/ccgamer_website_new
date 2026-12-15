import fs from "node:fs";
import assert from "node:assert/strict";
const s=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const cut=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i);return s.slice(i,j)};
let now=0,still=false,ops=[],depth=0,checks=0;
const ctx={save(){depth++},restore(){depth--},drawImage(...v){ops.push(v)}},window={},C={tile:42},P={red:"red",cyan:"cyan"},performance={now:()=>now},enemyVisuals=new Map();
const assets=Object.fromEntries(["enemyArcher","enemySoldier","enemyOrcGrunt","enemyOrcPeon"].map(id=>[id,{id,complete:true,naturalWidth:768,naturalHeight:256}]));
const api=new Function("ctx","window","C","P","performance","enemyVisuals","lostSizzlerPixelAssets","dungeonReducedMotion",cut("function enemySpriteSeed(","function enemyPalette(")+cut("function r291EnemyAttackMotion(","function r291ActorContact(")+cut("const PUNY_ENEMY_CELL=","// R97 semantic")+"return {r286PunyPresentation,drawPunyEnemySprite}")(ctx,window,C,P,performance,enemyVisuals,assets,()=>still);
const ok=(v,m)=>{assert.ok(v,m);checks++},signatures=[];
for(const kind of ["scout","guard","charger","cook"]){
 const signature=[];const e=Object.freeze({id:"enemy",kind,x:4,y:5,facing:{x:1,y:0},aiState:"chase"});
 enemyVisuals.set("enemy",{rx:3.7,ry:5});
 for(const tile of [24,42,64])for(still of [false,true]){
  C.tile=tile;
  for(now=0;now<1000;now+=29){
   const pose=api.r286PunyPresentation(e,now,still);ops=[];
   ok(pose.state==="move"&&[2,3].includes(pose.column),"original movement cells");
   ok(api.drawPunyEnemySprite(e,100,100)&&ops.length===1&&depth===0,"one original draw");
   const size=Math.round(tile/42*64*(kind==="charger"?1.08:1)),v=ops[0];
   ok(v[1]===pose.column*32&&v[2]===64,"source cell and facing");
   ok(v[6]+v[8]===Math.round(100-size*.61+pose.y*tile/42)+size,"ground pivot");
   ok(Math.abs(v[7]-size)<=Math.ceil(size*.05)&&Math.abs(v[8]-size)<=Math.ceil(size*.05),"bounded proportions");
   ok(!still||(v[7]===size&&v[8]===size&&pose.y===0&&pose.column===2),"static motion");
   if(tile===42&&!still)signature.push([pose.column,pose.y,v[7],v[8]]);
  }
 }
 signatures.push(JSON.stringify(signature));
 enemyVisuals.set("enemy",{rx:4,ry:5});ok(api.r286PunyPresentation(e,2000,false).state==="idle","stationary actor idles");
}
ok(new Set(signatures).size===4,"four distinct primary gaits");
console.log("R296 primary Puny creature gait PASS",checks);
