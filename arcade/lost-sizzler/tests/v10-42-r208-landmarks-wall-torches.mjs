import assert from "node:assert/strict";
import fs from "node:fs";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const source=read("js/game-render.js"),asset="assets/pixel/visual-overhaul/r208/dungeon-landmarks.svg",svg=read(asset);
assert.match(svg,/width="336" height="42"/);assert.equal((svg.match(/<g id=/g)||[]).length,8);assert.doesNotMatch(svg,/<script|<foreignObject|\bhref\s*=/i);
assert.equal(JSON.parse(read("assets/asset-manifest.json")).images.visualOverhaul.r208LandmarkAtlas.asset,asset);
const take=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i);return source.slice(i,j)};
const actual=take("function dungeonAssetFitRect(","// R204 original transparent")+take("function drawDungeonWallTorchR208(","function drawWallLights()")+take("const dungeonLandmarkCellsR208=","function drawFurniture()");
const frames=Array.from({length:4},(_,i)=>({complete:true,naturalWidth:16,naturalHeight:24,i})),art={complete:true,naturalWidth:336,naturalHeight:42},assets={torchSconceFrames:frames,premiumLandmarksR208:art},C={tile:42},world={rooms:[{}]},W={roomAt:()=>0},draws=[],ctx={drawImage(...a){draws.push(a)}};let severe=false;
const api=new Function("C","world","W","ctx","lostSizzlerPixelAssets","dungeonRenderSevere",actual+"\nreturn {drawDungeonWallTorchR208,drawDungeonLandmarkR208}")(C,world,W,ctx,assets,()=>severe);
const types=["obelisk","statue","pedestal","reactor","coil","arch","shield","pool"];
for(const size of [28,42,64]){C.tile=size;for(const [i,type] of types.entries()){const d={type,x:3,y:4};assert.equal(api.drawDungeonLandmarkR208(d,{x:10.4,y:20.6}),true);assert.deepEqual(draws.at(-1).slice(1),[i*42,0,42,42,10,21,size,size]);assert.deepEqual(d,{type,x:3,y:4});for(const key of ["sanctuary","traderRoom","sigilRoom","voidRoom","grandHall"]){world.rooms[0]={[key]:true};assert.equal(api.drawDungeonLandmarkR208(d,{x:0,y:0}),false)}world.rooms[0]={}}for(let h=0;h<8;h++)for(const now of [0,120,360,1200]){assert.equal(api.drawDungeonWallTorchR208({x:10,y:20},h,now,true,false),true);assert.equal(draws.at(-1)[0],frames[(h+Math.floor(now/120))%4]);assert.equal(api.drawDungeonWallTorchR208({x:10,y:20},h,now,false,false),true);assert.equal(draws.at(-1)[0],frames[h%4])}}
assert.equal(api.drawDungeonLandmarkR208({type:"constructor"},{x:0,y:0}),false);severe=true;assert.equal(api.drawDungeonLandmarkR208({type:"pool"},{x:0,y:0}),false);severe=false;assert.equal(api.drawDungeonWallTorchR208({x:0,y:0},0,0,true,true),false);frames[2].complete=false;assert.equal(api.drawDungeonWallTorchR208({x:0,y:0},0,0,true,false),false);frames[2].complete=true;art.complete=false;assert.equal(api.drawDungeonLandmarkR208({type:"pool"},{x:0,y:0}),false);art.complete=true;ctx.drawImage=()=>{throw Error("decode")};assert.equal(api.drawDungeonLandmarkR208({type:"pool"},{x:0,y:0}),false);assert.equal(api.drawDungeonWallTorchR208({x:0,y:0},0,0,true,false),false);
assert.ok(source.includes("drawDungeonPremiumFurniture(d,q,h)||drawDungeonLandmarkR208(d,q)"));assert.ok(source.includes("if(!drawDungeonWallTorchR208(s,tileHash(l.x,l.y,0),now,animateFx,severe))"));assert.ok(source.includes("if(animateFire)for(let n=0;n<5;n++)"));

const quality=read("js/v10-35-quality.js"),hotfix=read("js/v10-41-environment-transparency-hotfix.js");
assert.ok(source.includes("function drawWallLights(){return drawDungeonWallLightsR208()}"));
for(const [owner,wrapper,legacy] of [[quality,"drawWallLightsV135AtlasOnly","overlayAtlasTorches"],[hotfix,"drawWallLightsV141TransparentEnvironment","drawTorchesFresh"]]){
  const start=owner.indexOf("function "+wrapper+"(){"),end=owner.indexOf("};",start);
  assert.ok(start>=0&&end>start);
  const body=owner.slice(start,end+1);
  let canonical=0,fallback=0;
  const make=new Function("drawDungeonWallLightsR208",legacy,"return ("+body+")");
  const preferred=make(()=>{canonical++;return "r208"},()=>fallback++);
  assert.equal(preferred(),"r208");assert.equal(canonical,1);assert.equal(fallback,0);
  const old=make(undefined,()=>fallback++);
  old();assert.equal(canonical,1);assert.equal(fallback,1);
}

console.log("R208 existing landmark geometry, wall torch phase, protected rooms, reduced motion and fallback PASS");
