import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const render=readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const start=render.indexOf("const R380_BOSS_PALETTES="),end=render.indexOf("function drawGrotesqueBossSprite(",start);
assert.ok(start>=0&&end>start);
const images=[],ops=[],stack=[];
const ctx={save(){stack.push(1)},restore(){stack.pop()},scale(){},drawImage(image){ops.push(image)}};
const document={createElement(){const image={getContext(){return {fillRect(){}}}};images.push(image);return image}};
const api=new Function("ctx","document",render.slice(start,end)+"return {cell:r380BossCell,band:r398BossDamageBand,draw:r380DrawBossArt,cache:r380BossCells}")(ctx,document);
for(const [hp,maxHp,band] of [[100,100,0],[67,100,0],[66,100,1],[34,100,1],[33,100,2],[0,100,2],[1,0,0],[undefined,100,0],[Infinity,100,0]])assert.equal(api.band({hp,maxHp}),band);
const diff=(a,b)=>a.pixels.reduce((n,p,i)=>n+(p!==b.pixels[i]),0);
for(const floor of [5,10,15]){
 for(const state of ["idle","move","attack","hurt"])for(let frame=0;frame<4;frame++){
  const a=api.cell(floor,state,frame,0),b=api.cell(floor,state,frame,1),c=api.cell(floor,state,frame,2);
  assert.ok(diff(a,b)>0,"visible first damage stage");
  assert.ok(diff(a,c)>diff(a,b),"additional severe damage");
  assert.ok(diff(a,c)<=40,"bounded local markings");
  assert.ok(a.pixels.every((v,i)=>Boolean(v)===Boolean(b.pixels[i])&&Boolean(v)===Boolean(c.pixels[i])),"preserve silhouette");
  assert.equal(diff(c,api.cell(floor,state,frame,2)),0,"deterministic cells");
  assert.equal(diff(a,api.cell(floor,state,frame,999)),0,"invalid stage defaults to base");
 }
 const pose=Object.freeze({state:"attack",progress:.6});
 for(const still of [false,true]){
  const intact=Object.freeze({hp:100,maxHp:100,facing:{x:1}}),hurt=Object.freeze({hp:20,maxHp:100,facing:{x:1}});
  assert.equal(api.draw(intact,floor,pose,1000,still),true);const first=ops.at(-1);
  assert.equal(api.draw(hurt,floor,pose,1000,still),true);const damaged=ops.at(-1);
  assert.notEqual(first,damaged);
  const n=images.length;api.draw(hurt,floor,pose,1000,still);assert.equal(ops.at(-1),damaged);assert.equal(images.length,n);
  assert.equal(stack.length,0);
 }
}
assert.ok(api.cache.size<=144,"finite three-band cache");
console.log("R398 original boss damage-stage artwork and cache PASS");
