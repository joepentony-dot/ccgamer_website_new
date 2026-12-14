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
assert.equal(api.drawDungeonLandmarkR208({type:"constructor"},{x:0,y:0}),false);severe=true;assert.equal(api.drawDungeonLandmarkR208({type:"pool"},{x:0,y:0}),false);severe=false;assert.equal(api.drawDungeonWallTorchR208({x:0,y:0},0,360,true,true),true);assert.equal(draws.at(-1)[0],frames[0]);frames[2].complete=false;assert.equal(api.drawDungeonWallTorchR208({x:0,y:0},0,0,true,false),false);frames[2].complete=true;art.complete=false;assert.equal(api.drawDungeonLandmarkR208({type:"pool"},{x:0,y:0}),false);art.complete=true;ctx.drawImage=()=>{throw Error("decode")};assert.equal(api.drawDungeonLandmarkR208({type:"pool"},{x:0,y:0}),false);assert.equal(api.drawDungeonWallTorchR208({x:0,y:0},0,0,true,false),false);
assert.ok(source.includes("drawDungeonPremiumFurniture(d,q,h)||drawDungeonLandmarkR208(d,q)"));assert.ok(source.includes("const torchDrawn=!lanternDrawn&&drawDungeonWallTorchR208(s,lightHash,now,animateFx,severe)"));assert.ok(source.includes("if(!lanternDrawn&&!torchDrawn&&!candleDrawn)"));assert.ok(source.includes("if(animateFire)for(let n=0;n<5;n++)"));


 // R286: execute the canonical owner with actual artist lantern and torch helpers.
 // Canvas is recorded, not a substitute for browser visual acceptance.
 const lightSource=take("function r269FixtureReady(","function drawTilePerformance(")+take("function drawDungeonWallTorchR208(","// R204 original transparent");
 const fixture={complete:true,naturalWidth:128,naturalHeight:16},torchFrames=frames.map(f=>({...f}));
 let lightOps=[],depth=0,qualityMode="rich",reduced=false,inView=true,seen=true,distance=1,hash=3,theme="IRON_KEEP",clock=360,failFixture=false;
 const lightCtx={save(){depth++},restore(){depth--;assert.ok(depth>=0)},fillRect(){lightOps.push(["rect",this.fillStyle])},beginPath(){},moveTo(){},quadraticCurveTo(){},fill(){},drawImage(image,...args){if(image===fixture&&failFixture)throw Error("decode");lightOps.push(["image",image,...args])}};
 const lightWorld={wallLights:[{x:3,y:4}],rooms:[{theme}]};
 const drawLights=new Function("C","world","W","ctx","lostSizzlerPixelAssets","dungeonRenderQuality","dungeonReducedMotion","performance","tileInRenderView","visibleTo","md","focus","ws","tileHash","P",lightSource+"\nreturn drawWallLights")(C,lightWorld,W,lightCtx,{fixturesR269:fixture,torchSconceFrames:torchFrames},()=>qualityMode,()=>reduced,{now:()=>clock},()=>inView,()=>seen,()=>distance,{},()=>({x:10,y:20}),()=>hash,{orange:"orange",gold:"gold"});
 function lightCase(expected){lightOps=[];lightWorld.rooms[0].theme=theme;drawLights();assert.equal(depth,0);const images=lightOps.filter(op=>op[0]==="image");assert.equal(images.length,expected==="none"||expected==="fallback"?0:1);assert.equal(lightOps.some(op=>op[0]==="rect"&&op[1]==="#241712"),expected==="fallback");if(expected==="lantern"){assert.equal(images[0][1],fixture);assert.equal(images[0][2],112)}if(expected==="candle"){assert.equal(images[0][1],fixture);assert.equal(images[0][2],16*(5+((qualityMode==="rich"&&!reduced?Math.floor(clock/240):0)+(hash>>>0))%2));}if(expected==="torch")assert.equal(images[0][1],torchFrames[((hash>>>0)+(qualityMode==="rich"&&!reduced?Math.floor(clock/120):0))%4]);if(expected==="none")assert.equal(lightOps.length,0);return lightOps;}
 for(const size of [28,42,64]){C.tile=size;for(const q of ["rich","balanced","severe"]){qualityMode=q;for(const rm of [false,true]){reduced=rm;hash=3;theme="IRON_KEEP";lightCase("lantern");hash=4;lightCase("torch");hash=3;theme="THRESHOLD";lightCase("torch");theme="IRON_KEEP";fixture.complete=false;lightCase("torch");fixture.complete=true;failFixture=true;lightCase("torch");failFixture=false;}}}
 for(const q of ["rich","balanced","severe"]){qualityMode=q;for(const rm of [false,true]){reduced=rm;hash=4;theme="IRON_KEEP";torchFrames[0].complete=false;clock=0;const first=lightCase("candle").filter(op=>op[0]==="image");clock=240;const second=lightCase("candle").filter(op=>op[0]==="image");assert.equal(first[0][2]!==second[0][2],q==="rich"&&!rm);fixture.complete=false;lightCase("fallback");fixture.complete=true;torchFrames[0].complete=true;}}
 qualityMode="rich";reduced=false;hash=3;theme="IRON_KEEP";clock=360;fixture.complete=false;torchFrames[0].complete=false;lightCase("fallback");fixture.complete=true;torchFrames[0].complete=true;
 inView=false;lightCase("none");inView=true;seen=false;distance=13;lightCase("none");distance=12;lightCase("lantern");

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
