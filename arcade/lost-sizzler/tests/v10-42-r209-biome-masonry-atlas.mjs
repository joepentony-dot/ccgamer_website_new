import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const source=read("js/game-render.js"),asset="assets/pixel/visual-overhaul/r209/campaign-masonry.svg",svg=read(asset);
assert.match(svg,/width="252" height="588"/);assert.equal((svg.match(/<g id=/g)||[]).length,84);
assert.doesNotMatch(svg,/<script|<foreignObject|\bhref\s*=/i);
assert.equal(JSON.parse(read("assets/asset-manifest.json")).images.visualOverhaul.r209BiomeMasonryAtlas.asset,asset);
const i=source.indexOf("let r209MasonryRasterSource="),j=source.indexOf("function drawTile(x,y)",i);assert.ok(i>=0&&j>i);
const art={complete:true,naturalWidth:252,naturalHeight:588},calls=[],rasterCalls=[],canvases=[];
let failRaster=false,access=0;
const document={createElement(tag){assert.equal(tag,"canvas");const c={width:0,height:0,getContext(){return {drawImage(...args){if(failRaster)throw Error("raster failure");rasterCalls.push(args)}}}};canvases.push(c);return c}};
const ctx={globalAlpha:.61,drawImage(...args){calls.push({args,alpha:this.globalAlpha})}},run={floor:1},C={tile:42};
let selected=art;const assets={get premiumBiomeMasonryR209(){access++;return selected}};
const box={run,C,ctx,document,lostSizzlerPixelAssets:assets};vm.createContext(box);vm.runInContext(source.slice(i,j),box);
assert.equal(box.drawDungeonBiomeMasonryR209({x:0,y:0},0,null),false);assert.equal(access,0);
for(let floor=2;floor<=15;floor++){run.floor=floor;for(let h=0;h<96;h++){const before=calls.length;assert.equal(box.drawDungeonBiomeMasonryR209({x:10.4,y:21.6},h,null),true);assert.equal(calls.length,before+1);const cell=h%31===0?5:h%23===0?4:h%4;assert.deepEqual(calls.at(-1).args.slice(1),[cell*42,(floor-2)*42,42,42,10,22,42,42]);assert.equal(calls.at(-1).alpha,.88);assert.equal(ctx.globalAlpha,.61)}for(const key of ["sanctuary","traderRoom","sigilRoom","voidRoom","grandHall"])assert.equal(box.drawDungeonBiomeMasonryR209({x:0,y:0},0,{[key]:true}),false)}
assert.equal(canvases.length,1);assert.deepEqual(rasterCalls,[[art,0,0,252,588]]);assert.ok(calls.every(c=>c.args[0]===canvases[0]));assert.equal(canvases[0].width*canvases[0].height*4,592704);
for(const floor of [1,16,2.5,NaN]){run.floor=floor;assert.equal(box.drawDungeonBiomeMasonryR209({x:0,y:0},0,null),false)}
run.floor=2;art.complete=false;assert.equal(box.drawDungeonBiomeMasonryR209({x:0,y:0},0,null),false);art.complete=true;art.naturalHeight=42;assert.equal(box.drawDungeonBiomeMasonryR209({x:0,y:0},0,null),false);art.naturalHeight=588;
ctx.drawImage=()=>{throw Error("decode")};assert.equal(box.drawDungeonBiomeMasonryR209({x:0,y:0},0,null),false);assert.equal(ctx.globalAlpha,.61);
selected={complete:true,naturalWidth:252,naturalHeight:588};failRaster=true;assert.equal(box.drawDungeonBiomeMasonryR209({x:0,y:0},0,null),false);assert.equal(canvases[0].width,0);assert.equal(canvases[0].height,0);assert.equal(canvases.length,2);assert.equal(box.drawDungeonBiomeMasonryR209({x:0,y:0},0,null),false);assert.equal(canvases.length,2);
assert.ok(source.includes("drawDungeonPremiumMasonry(s,h,room)||drawDungeonBiomeMasonryR209(s,h,room)"));assert.doesNotMatch(source.slice(source.indexOf("function drawTilePerformance"),source.indexOf("// R201: original")),/drawDungeonBiomeMasonryR209/);
assert.ok(source.includes("drawCampaignSurfaceWear(s,h,true,room,theme)"));assert.ok(source.includes("drawDungeonStoneRelief(s,x,y,h)"));
console.log("R209 fourteen distinct campaign masonry sets, rarity, protected rooms, cached raster and fallback PASS");
