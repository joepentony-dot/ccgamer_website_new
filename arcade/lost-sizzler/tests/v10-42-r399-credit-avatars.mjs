import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const start=source.indexOf("function enemyCreditPreviewEntity("),a=source.indexOf("function r399CreditCombatCell("),end=source.indexOf("window.CCGRenderEnemyCreditAvatar=",a);
assert.ok(start>=0&&a>start&&end>a);
const preview=source.slice(start,source.indexOf("function drawCountLoadulaCreditSprite(",start));
const own=source.slice(a,end);
const canvas={},events=[],image={width:28,height:30},prior={data:"original"};
function painter(label){return {imageSmoothingEnabled:true,createRadialGradient(){return {addColorStop(){}}},fillRect(){},beginPath(){},ellipse(){},fill(){},drawImage(...v){events.push([label,"draw",...v])}}}
const ctx={...painter("main"),save(){events.push(["save"])},restore(){events.push(["restore"])},getImageData(){events.push(["snapshot"]);return prior},putImageData(v,x,y){events.push(["restore-pixels",v,x,y])},setTransform(){},rect(){},clip(){events.push(["clip"])},clearRect(){events.push(["clear"])}};
const out=painter("credit"),target={getContext(){return out}};
const kinds=["hexMage","berserker","bombardier","wraith","shieldKnight","shieldKnightBroken","spider","skeleton","root","firebreather"];
const pals=Object.fromEntries(kinds.map(k=>[k,["colour"]]));
const api=new Function("canvas","ctx","r322EnemyPalettes","r329EnemyArtKind","punyEnemyDirectionRow","r322EnemyCanvas","drawCountLoadulaCreditSprite","drawPunyEnemySprite","drawAuthoredDungeonEnemySprite","drawPixelEnemySprite",preview+own+"return {renderEnemyCreditAvatar,r399CreditCombatCell}")(canvas,ctx,pals,p=>p.kind,()=>0,(...v)=>{events.push(["cell",...v]);return image},()=>events.push(["count"]),()=>{events.push(["legacy"]);return true},()=>false,()=>{throw Error("unexpected fallback")});
for(const kind of kinds){
 events.length=0;assert.equal(api.renderEnemyCreditAvatar(target,{key:kind,kind}),true);
 assert.deepEqual(events[0],["cell",kind,0,"idle",0]);
 assert.equal(events[1][0],"credit");assert.equal(events[1][2],image);
 assert.equal(events.some(e=>e[0]==="snapshot"||e[0]==="clear"),false);
 assert.equal(target.width,64);assert.equal(target.height,64);
}
for(const row of [{key:"count-loadula",kind:"guardian",named:true},{key:"citadel-guardian",kind:"guardian"},{key:"champion:spider",kind:"spider"},{key:"named",kind:"skeleton",named:true}]){
 events.length=0;assert.equal(api.renderEnemyCreditAvatar(target,row),true);
 assert.equal(events[0][0],"snapshot");assert.ok(events.some(e=>e[0]==="clip"));
 assert.deepEqual(events.at(-1),["restore-pixels",prior,0,0]);
 assert.equal(events.at(-2)[0],"restore");
 assert.ok(events.some(e=>e[0]===(row.key==="count-loadula"?"count":"legacy")));
}
events.length=0;assert.equal(api.renderEnemyCreditAvatar(canvas,{kind:"spider"}),false);assert.equal(events.length,0);
ctx.getImageData=()=>{throw Error("tainted")};events.length=0;
assert.equal(api.renderEnemyCreditAvatar(target,{key:"count-loadula"}),false);assert.equal(events.length,0);
console.log("R399 credit avatars reuse combat art and preserve the gameplay canvas PASS");
