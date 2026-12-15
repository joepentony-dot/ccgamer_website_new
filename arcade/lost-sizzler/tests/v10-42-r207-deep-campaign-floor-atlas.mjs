import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const source=read("js/game-render.js"),asset="assets/pixel/visual-overhaul/r207/deep-campaign-floors.svg",svg=read(asset);
assert.match(svg,/width="168" height="420"/);assert.match(svg,/shape-rendering="crispEdges"/);
assert.doesNotMatch(svg,/<script|<foreignObject|\bhref\s*=/i);assert.equal((svg.match(/<g id=/g)||[]).length,40);
assert.equal(JSON.parse(read("assets/asset-manifest.json")).images.visualOverhaul.r207DeepCampaignFloorAtlas.asset,asset);
const i=source.indexOf("let r207BiomeRasterSource="),j=source.indexOf("function drawTile(x,y)",i);
assert.ok(i>=0&&j>i);
const art={complete:true,naturalWidth:168,naturalHeight:420},calls=[],rasterCalls=[],canvases=[];
let rasterFailure=false;
const document={createElement(tag){assert.equal(tag,"canvas");const canvas={width:0,height:0,getContext(kind){assert.equal(kind,"2d");return {drawImage(...args){rasterCalls.push(args);if(rasterFailure)throw Error("decode")}}}};canvases.push(canvas);return canvas}};
const ctx={globalAlpha:.62,drawImage(...args){calls.push({args,alpha:this.globalAlpha})}},run={floor:6},box={run,C:{tile:42},lostSizzlerPixelAssets:{premiumBiomeFloorsR207:art},ctx,document};
vm.createContext(box);vm.runInContext(source.slice(i,j),box);
assert.equal(box.drawDungeonBiomeFloorR207({x:0,y:0},0,{sanctuary:true}),false);assert.equal(canvases.length,0);
for(let floor=6;floor<=15;floor++){run.floor=floor;for(let h=0;h<32;h++){const before=calls.length;assert.equal(box.drawDungeonBiomeFloorR207({x:10.4,y:21.6},h,null),true);assert.equal(calls.length,before+1);assert.deepEqual(calls.at(-1).args.slice(1),[(h%4)*42,(floor-6)*42,42,42,10,22,42,42]);assert.equal(calls.at(-1).alpha,.9);assert.equal(ctx.globalAlpha,.62)}for(const key of ["sanctuary","traderRoom","sigilRoom","voidRoom","grandHall"])assert.equal(box.drawDungeonBiomeFloorR207({x:0,y:0},0,{[key]:true}),false)}
assert.equal(canvases.length,1);assert.equal(rasterCalls.length,1);assert.deepEqual(rasterCalls[0],[art,0,0,168,420]);assert.equal(canvases[0].width,168);assert.equal(canvases[0].height,420);assert.ok(calls.every(call=>call.args[0]===canvases[0]));
for(const floor of [1,2,3,4,5,16,6.5,NaN]){run.floor=floor;assert.equal(box.drawDungeonBiomeFloorR207({x:0,y:0},0,null),false)}
run.floor=6;art.complete=false;assert.equal(box.drawDungeonBiomeFloorR207({x:0,y:0},0,null),false);art.complete=true;art.naturalHeight=42;assert.equal(box.drawDungeonBiomeFloorR207({x:0,y:0},0,null),false);art.naturalHeight=420;ctx.drawImage=()=>{throw Error("decode")};assert.equal(box.drawDungeonBiomeFloorR207({x:0,y:0},0,null),false);assert.equal(ctx.globalAlpha,.62);
const nextArt={complete:true,naturalWidth:168,naturalHeight:420};box.lostSizzlerPixelAssets.premiumBiomeFloorsR207=nextArt;
rasterFailure=true;assert.equal(box.drawDungeonBiomeFloorR207({x:0,y:0},0,null),false);assert.equal(canvases[0].width,0);assert.equal(canvases[0].height,0);assert.equal(canvases.length,2);assert.equal(box.drawDungeonBiomeFloorR207({x:0,y:0},0,null),false);assert.equal(canvases.length,2);assert.equal(ctx.globalAlpha,.62);
assert.match(source,/const premiumBiomeFloor=artistStone\|\|r286DrawQuietTechFloor\(s,h,room\)\|\|drawDungeonBiomeFloorR205\(s,h,room\)\|\|drawDungeonBiomeFloorR207\(s,h,room\)/);assert.match(source,/floorArt\.naturalWidth>=16&&!premiumBiomeFloor/);
assert.doesNotMatch(source.slice(source.indexOf("function drawTilePerformance"),source.indexOf("// R201: original")),/drawDungeonBiomeFloorR207/);
assert.match(source,/get premiumBiomeFloorsR207\(\)\{return deepFloorAtlas\|\|\(deepFloorAtlas=make\(/);
console.log("R207 ten original deep campaign floor sets, cached raster, variant selection, protected rooms and fallback PASS");


{
 const start=source.indexOf("function r286QuietTechFloorIndex("),end=source.indexOf("function drawTilePerformance(",start);
 assert.ok(start>=0&&end>start);
 const tiles=Array.from({length:8},(_,i)=>({i,complete:true,naturalWidth:16,naturalHeight:16})),run={floor:10},draws=[];
 let fail=false;
 const ctx={globalAlpha:.62,imageSmoothingEnabled:true,drawImage(...v){if(fail)throw Error("decode");draws.push(v)}};
 const api=new Function("run","C","ctx","lostSizzlerPixelAssets",source.slice(start,end)+"\nreturn {r286QuietTechFloorIndex,r286DrawQuietTechFloor}")(run,{tile:42},ctx,{floorTiles:tiles});
 for(const floor of [2,4,10,14]){
  run.floor=floor;let stone=0,plain=0,inlay=0;
  for(let h=0;h<1024;h++){const index=api.r286QuietTechFloorIndex(floor,h,null);draws.length=0;
   assert.equal(api.r286DrawQuietTechFloor({x:10.4,y:20.6},h,null),index>=0);
   assert.equal(ctx.globalAlpha,.62);assert.equal(ctx.imageSmoothingEnabled,true);
   if(index<0){inlay++;assert.equal(draws.length,0)}else{stone++;if(index===0||index===4)plain++;assert.equal(draws.length,1);assert.equal(draws[0][0],tiles[index]);assert.deepEqual(draws[0].slice(1),[10,21,42,42])}
  }
  assert.ok(stone>950&&plain>850&&inlay>30&&inlay<60);
  for(const key of ["sanctuary","traderRoom","sigilRoom","voidRoom","grandHall"]){draws.length=0;assert.equal(api.r286DrawQuietTechFloor({x:0,y:0},2,{[key]:true}),false);assert.equal(draws.length,0)}
 }
 for(const floor of [1,3,5,6,7,8,9,11,12,13,15,16]){run.floor=floor;assert.equal(api.r286QuietTechFloorIndex(floor,2,null),-1)}
 run.floor=10;tiles[4].complete=false;let h=2;while(api.r286QuietTechFloorIndex(10,h,null)!==4)h++;draws.length=0;
 assert.equal(api.r286DrawQuietTechFloor({x:0,y:0},h,null),true);assert.equal(draws[0][0],tiles[0]);tiles[0].complete=false;
 assert.equal(api.r286DrawQuietTechFloor({x:0,y:0},h,null),false);tiles[0].complete=true;fail=true;
 assert.equal(api.r286DrawQuietTechFloor({x:0,y:0},h,null),false);assert.equal(ctx.imageSmoothingEnabled,true);assert.equal(ctx.globalAlpha,.62);
 assert.match(source.slice(source.indexOf("function drawTilePerformance"),source.indexOf("// R201: original")),/r286DrawQuietTechFloor/);
}
