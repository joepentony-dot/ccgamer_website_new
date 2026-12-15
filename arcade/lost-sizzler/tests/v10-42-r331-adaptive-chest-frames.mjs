import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const a=source.indexOf("function r290DrawChestPresentation("),b=source.indexOf("// Per-view mobile placards",a);
assert(a>=0&&b>a);
let now=3000,reduced=false,rich=true,seen=[],depth=0;
const ctx=new Proxy({globalAlpha:1,save(){depth++},restore(){depth--},drawImage(image){seen.push(image.id)},createRadialGradient(){return {addColorStop(){}}}}, {get(o,k){return k in o?o[k]:()=>{}},set(o,k,v){o[k]=v;return true}});
const frame=(id)=>({id,complete:true,naturalWidth:32,naturalHeight:32});
const assets={chestFrames:[0,1,2].map(i=>frame("closed"+i)),chestEmptyFrames:[0,1,2].map(i=>frame("empty"+i))};
const chest={x:2,y:2,active:true,opened:false,openedAt:0,loot:{rarity:"COMMON"}},host={chests:[chest]};
const draw=new Function("ctx","C","P","PGR","performance","lostSizzlerPixelAssets","host","focus","dungeonReducedMotion","dungeonRenderRichFx","tileInRenderView","visibleTo","ws","md","label","chestRenderDiagnostics",source.slice(a,b)+"return drawChests")(ctx,{tile:32},{gold:"#ff0",pink:"#f0f",cyan:"#0ff"},{colourForRarity:()=>"#fff"},{now:()=>now},assets,host,{x:2,y:2},()=>reduced,()=>rich,()=>true,()=>true,()=>({x:0,y:0}),()=>0,()=>{},{assetFrames:0});
for(const q of [true,false])for(const rm of [true,false]){
 rich=q;reduced=rm;
 for(const [age,opened,active,expected] of [[0,false,true,"closed0"],[30,true,false,rm?"empty2":"closed0"],[150,true,false,rm?"empty2":"closed1"],[350,true,false,rm?"empty2":"empty1"],[1200,true,false,"empty2"],[0,true,false,"empty2"],[0,false,false,null]]){
  Object.assign(chest,{opened,active,openedAt:age?now-age:0});seen=[];draw();assert.equal(depth,0);assert.equal(seen.length,expected?1:0);if(expected)assert.equal(seen[0],expected);
 }
}
console.log("R331 exact chest frames preserved at adaptive quality and reduced-motion respected");
