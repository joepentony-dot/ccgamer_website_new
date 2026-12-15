import fs from "node:fs";
import assert from "node:assert/strict";
const s=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const start=s.indexOf("function drawDungeonPremiumFlagstone("),end=s.indexOf("// R205: rasterise",start);
assert.ok(start>=0&&end>start);
let checks=0,alloc=0,bakes=0,fail=false,ops=[],canvases=[];
const ok=(v,m)=>{assert.ok(v,m);checks++};
const document={createElement(){alloc++;const c={width:0,height:0,getContext(){return fail?null:{drawImage(){bakes++}}}};canvases.push(c);return c}};
const ctx={globalAlpha:.6,drawImage(...args){ops.push(args)}},C={tile:42},run={floor:1};
const assets={premiumThresholdFlagstones:{complete:true,naturalWidth:168,naturalHeight:42},premiumThresholdMasonry:{complete:true,naturalWidth:252,naturalHeight:42}};
const api=new Function("document","ctx","C","run","lostSizzlerPixelAssets",s.slice(start,end)+"return {drawDungeonPremiumFlagstone,drawDungeonPremiumMasonry,r296ThresholdRasterCache}")(document,ctx,C,run,assets);
for(const tile of [24,42,64])for(let i=0;i<128;i++){
 C.tile=tile;
 ok(api.drawDungeonPremiumFlagstone({x:0,y:0},i,null),"floor art");
 ok(api.drawDungeonPremiumMasonry({x:0,y:0},i,null),"wall art");
 ok(alloc===2&&bakes===2,"only two raster builds");
 ok(ops.at(-2)[0]===canvases[0]&&ops.at(-1)[0]===canvases[1],"raster used");
 ok(ops.at(-2).slice(1).join(",")===[i%4*42,0,42,42,0,0,tile,tile].join(","),"floor geometry");
 ok(ctx.globalAlpha===.6,"alpha restored");
}
ok(canvases[0].width*canvases[0].height*4+canvases[1].width*canvases[1].height*4===70560,"bounded memory");
assets.premiumThresholdFlagstones={...assets.premiumThresholdFlagstones};api.drawDungeonPremiumFlagstone({x:0,y:0},0,null);
ok(alloc===3&&bakes===3&&canvases[0].width===0&&canvases[0].height===0,"source retirement");
fail=true;assets.premiumThresholdMasonry={...assets.premiumThresholdMasonry};
for(let i=0;i<5;i++)ok(api.drawDungeonPremiumMasonry({x:0,y:0},i,null)&&ops.at(-1)[0]===assets.premiumThresholdMasonry,"original SVG fallback");
ok(alloc===4&&bakes===3&&api.r296ThresholdRasterCache.size===2,"failed raster not retried each tile");
console.log("R296 threshold SVG raster budget PASS",checks);
