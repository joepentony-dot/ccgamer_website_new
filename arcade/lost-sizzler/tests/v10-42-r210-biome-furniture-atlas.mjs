import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const source=read("js/game-render.js"),asset="assets/pixel/visual-overhaul/r210/campaign-furniture.svg",svg=read(asset);
assert.match(svg,/width="420" height="588"/);
assert.equal((svg.match(/<g id=/g)||[]).length,140);
assert.equal(new Set([...svg.matchAll(/<g id="([^"]+)"/g)].map(m=>m[1])).size,140);
assert.doesNotMatch(svg,/<script|<foreignObject|\bhref\s*=/i);
assert.equal(JSON.parse(read("assets/asset-manifest.json")).images.visualOverhaul.r210BiomeFurnitureAtlas.asset,asset);
const i=source.indexOf("let r210FurnitureRasterSource="),j=source.indexOf("function drawFurniture(){",i);
assert.ok(i>=0&&j>i);
const install=box=>{vm.createContext(box);vm.runInContext(source.slice(i,j),box);return box.drawDungeonBiomeFurnitureR210};
let severe=false,access=0,rasters=0,fail=false,failRaster=false,art={complete:true,naturalWidth:420,naturalHeight:588};
const draws=[],canvases=[],run={floor:2},world={rooms:[{}]};
const ctx={drawImage(...args){if(fail)throw Error("draw");draws.push(args)}};
const document={createElement(tag){assert.equal(tag,"canvas");const c={width:0,height:0,getContext(){return {drawImage(){if(failRaster)throw Error("raster");rasters++}}}};canvases.push(c);return c}};
const lostSizzlerPixelAssets={get premiumBiomeFurnitureR210(){access++;return art}};
const box={run,world,W:{roomAt:()=>0},C:{tile:42},ctx,document,lostSizzlerPixelAssets,dungeonRenderSevere:()=>severe};
const draw=install(box);
const choices=[["crate",0],["barrel",2],["bookcase",4],["shelf",5],["table",6],["desk",7],["readingDesk",7],["bench",8],["roundChair",9]];
for(let floor=2;floor<=15;floor++){run.floor=floor;for(const [type,cell] of choices)for(let h=0;h<4;h++){const before=draws.length;assert.equal(draw({type,x:1,y:1},{x:9.6,y:16.2},h),true);assert.equal(draws.length,before+1);assert.deepEqual(draws.at(-1).slice(1),[(cell+(cell===0||cell===2?h%2:0))*42,(floor-2)*42,42,42,10,16,42,42]);}}
assert.equal(rasters,1);assert.equal(draws[0][0].width*draws[0][0].height*4,987840);
for(const floor of [1,16,2.5,NaN]){run.floor=floor;assert.equal(draw({type:"crate"},{x:0,y:0},0),false)}
run.floor=2;
for(const key of ["sanctuary","traderRoom","sigilRoom","voidRoom","grandHall"]){world.rooms[0][key]=true;const before=access;assert.equal(draw({type:"crate"},{x:0,y:0},0),false);assert.equal(access,before);delete world.rooms[0][key]}
severe=true;assert.equal(draw({type:"crate"},{x:0,y:0},0),false);severe=false;
for(const type of ["terminal","console","pillar","fireplace","reactor","pool","shield","counter","tapeStack"]){const before=access;assert.equal(draw({type},{x:0,y:0},0),false);assert.equal(access,before)}
art.complete=false;assert.equal(draw({type:"crate"},{x:0,y:0},0),false);art.complete=true;art.naturalHeight=42;assert.equal(draw({type:"crate"},{x:0,y:0},0),false);art.naturalHeight=588;fail=true;assert.equal(draw({type:"crate"},{x:0,y:0},0),false);fail=false;
art={complete:true,naturalWidth:420,naturalHeight:588};failRaster=true;assert.equal(draw({type:"crate"},{x:0,y:0},0),false);assert.equal(canvases[0].width,0);assert.equal(canvases[0].height,0);assert.equal(canvases.length,2);assert.equal(draw({type:"crate"},{x:0,y:0},0),false);assert.equal(canvases.length,2);

assert.ok(source.includes("drawDungeonPremiumFurniture(d,q,h)||drawDungeonLandmarkR208(d,q)||drawDungeonBiomeFurnitureR210(d,q,h)"));
console.log("R210 fourteen campaign material sets, one bitmap, protected rooms, lazy raster and fallback PASS");
