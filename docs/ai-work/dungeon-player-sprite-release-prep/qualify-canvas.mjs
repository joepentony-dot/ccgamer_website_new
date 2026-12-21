import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import vm from "node:vm";
import {createHash} from "node:crypto";
import {createPlayerFrameRuntime,actorBounds} from "./player-frame-runtime.mjs";
import {patchGameRenderer,blobSha} from "./patch-game-renderer.mjs";
const require=createRequire(import.meta.url);
const {createCanvas}=require("@napi-rs/canvas");
const exact=readFileSync(process.argv[2],"utf8"),patched=patchGameRenderer(exact);
assert.throws(()=>patchGameRenderer(exact+"\n"),/not the reviewed/);
const cut=(s,a,b)=>{const first=s.indexOf(a),last=s.indexOf(b,first+1);assert.ok(first>=0&&last>first,"missing "+a);return s.slice(first,last)};
let canvas=createCanvas(672,384),ctx=canvas.getContext("2d"),now=10000,quality="rich",reduce=false;
let nImages=0,lastImage=null;const nativeDraw=ctx.drawImage.bind(ctx);ctx.drawImage=(...args)=>{nImages++;lastImage=args;return nativeDraw(...args)};
const oldSheet=createCanvas(192,128);oldSheet.complete=true;oldSheet.naturalWidth=192;oldSheet.naturalHeight=128;
oldSheet.getContext("2d").fillRect(0,0,192,128);
const art=createPlayerFrameRuntime({createCanvas:()=>createCanvas(64,64),schedule:null,limit:160,onError:e=>{throw e}});
const lights=[],counts={weapon:0,overlay:0,torch:0,sweep:0,muzzle:0,contact:0,hp:0,resources:0,labels:0},body={dataset:{}};
const context=vm.createContext({window:{CCGDungeonPlayerFrameArt:art},document:{body},performance:{now:()=>now},
  ctx,C:{tile:42,player:{torchRadius:8}},P:{green:"#7bed97",cyan:"#6cecff",gold:"#ffd85a",white:"#fff",red:"#ff5555",blue:"#3b70c0"},
  lostSizzlerPixelAssets:{playerReplacement:null,explorer:oldSheet},r286MobileLabels:null,
  ws:(x,y)=>({x:x*42+25,y:y*42+25}),dungeonReducedMotion:()=>reduce,dungeonRenderQuality:()=>quality,
  r248WebHazardFrame:()=>0,r248WebDrawHazardArt:()=>false,lightPool:(...args)=>lights.push(args),focus:null,console});
const source=[
  cut(patched,"function label(text,s,col=P.white)","function enemyScreen("),
  cut(patched,"function px(cx,cy,x,y,w,h,col)","function enemySpriteSeed("),
  cut(patched,"function r291ActorContact(","function enemyAnimationPose("),
  cut(patched,"function r291FlamePulse(","function r291WallEmber("),
  cut(patched,"function drawPlayerResources(","// R208: reuse the existing licensed"),
  cut(patched,"function drawDynamicLighting(){","  for(const fire of world.fireplaces||[])")+"ctx.restore();}",
].join("\n");
vm.runInContext(source,context);
for(const [fn,key] of Object.entries({drawPlayerWeapon:"weapon",drawPlayerEquipmentOverlay:"overlay",r286DrawCarriedTorch:"torch",r291DrawAuthoredMeleeSweep:"sweep",r291MuzzleFx:"muzzle",r291ActorContact:"contact",drawTransientHealth:"hp",drawPlayerResources:"resources",label:"labels"})){
  const orig=context[fn];assert.equal(typeof orig,"function");context[fn]=(...args)=>{counts[key]++;return orig(...args)}
}
const fresh=()=>({id:"P1",name:"CCG",x:2,y:2,rx:2,ry:2,dir:{x:1,y:0},mana:5,firearmUnlocked:false,health:10,maxHealth:12,armor:8,maxArmor:12,wearables:{},
  meleeWeapon:{id:"archive-sword",colour:"#ffd85a"},torchMs:1000});
const gear={head:{kind:"wearable",name:"SUPERIOR TORCHFINDER HELM"},body:{kind:"wearable",name:"LEGENDARY LEGENDARY BREASTPLATE"},hands:{kind:"wearable",name:"ENCHANTED WARDEN GAUNTLETS"},feet:{kind:"wearable",name:"RARE RUNNER BOOTS"},trinket:{kind:"wearable",name:"SUPERIOR ARCHIVE TALISMAN"}};
const reset=()=>{ctx.clearRect(0,0,canvas.width,canvas.height);nImages=0;lastImage=null;for(const key in counts)counts[key]=0;lights.length=0;};
const checksum=()=>createHash("sha256").update(ctx.getImageData(0,0,canvas.width,canvas.height).data).digest("hex");
let normalDraws=0;
function normal(p,kind="p1"){
  reset();const before=JSON.stringify(p);ctx.imageSmoothingEnabled=true;
  context.drawPlayer(p,kind);
  assert.equal(nImages,1,"one complete actor image");assert.equal(lastImage[0].width,64);assert.equal(lastImage[0].height,64);
  assert.equal(lastImage[3],56);assert.equal(lastImage[4],56);assert.equal(ctx.imageSmoothingEnabled,true,"canvas state restored");
  assert.equal(counts.weapon,0);assert.equal(counts.overlay,0);assert.equal(counts.torch,0);
  assert.equal(counts.contact,1);assert.equal(counts.hp,1);assert.equal(counts.resources,1);assert.equal(counts.labels,kind==="remote"?1:0);
  assert.equal(JSON.stringify(p),before,"rendering never mutates player");
  const o=art.lastTorchOrigin(p,now,42);
  if(p.torchMs>0){
    assert.ok(o&&Number.isFinite(o.flameX)&&Number.isFinite(o.flameY),"torch anchor available");
    context.focus=p;context.drawDynamicLighting();
    assert.equal(lights.length,quality==="severe"?1:2);
    if(quality!=="severe"){assert.equal(lights[1][0],o.flameX);assert.equal(lights[1][1],o.flameY)}
  }else assert.equal(o,null);
  normalDraws++;
  return checksum();
}
const p=fresh(),unarmoured=normal(p);
p.wearables={...gear};const mixed=normal(p);assert.notEqual(mixed,unarmoured,"equipped outfit changes frame");
p.armor=0;assert.equal(normal(p),mixed,"losing armour points does not remove clothing");
p.torchMs=0;const dark=normal(p);assert.notEqual(dark,mixed);p.torchMs=1000;assert.equal(normal(p),mixed);
delete p.wearables.body;const removed=normal(p);assert.notEqual(removed,mixed);
p.wearables.body=gear.body;assert.equal(normal(p),mixed);
const saved=JSON.parse(JSON.stringify(p));assert.equal(normal(saved),mixed,"restored saved state renders same frame");
for(const dir of [{x:0,y:1},{x:1,y:0},{x:0,y:-1},{x:-1,y:0},{x:-1,y:1},{x:1,y:-1}]){
  const actor={...fresh(),wearables:gear,dir};normal(actor);normal(actor,"p2");normal(actor,"remote");
  for(let phase=0;phase<8;phase++){const age=(phase+.25)*260/8;const m={...actor,_meleeSwingAt:now-age,_meleeSwingMs:260,_meleeSwingDir:dir,meleeWeapon:{id:"gold-medal-greatsword",colour:"#ffd85a"}};normal(m);assert.equal(counts.sweep,1);}
  for(let phase=0;phase<5;phase++){const age=(phase+.25)*180/5;const firing={...actor,firearmUnlocked:true,mana:0,weapon:{id:"shock",evolutionTier:5,refinement:1},_fireAnimAt:now-age,_fireAnimMs:180};normal(firing);assert.equal(counts.muzzle,1,"canonical muzzle fx called once (early-frame logic unchanged)")}
}
reduce=true;const reduced={...fresh(),wearables:gear,_meleeSwingAt:now-60,_meleeSwingMs:260};normal(reduced);now+=40;normal(reduced);
reduce=false;quality="severe";normal(p);quality="rich";
p.rx+=1;assert.equal(art.lastTorchOrigin(p,now,42),null,"stale world position invalidates torch anchor");
p.rx-=1;
const legacy=()=>{
  reset();context.drawPlayer(p);assert.equal(counts.overlay,1);assert.equal(counts.weapon,1);assert.equal(counts.torch,1);assert.equal(art.lastTorchOrigin(p,now,42),null);
};
context.window.CCG_ASSET_OVERRIDES={images:{visuals:{playerSheet:"owner-selected.png"}}};legacy();delete context.window.CCG_ASSET_OVERRIDES;
body.dataset.specialMode="sizzler-saboteurs";legacy();delete body.dataset.specialMode;
context.window.CCGDungeonPlayerFrameArt=null;legacy();context.window.CCGDungeonPlayerFrameArt=art;
normal(p);assert.equal(art.diagnostics().failures,0);
const beforeWarm=art.diagnostics();for(let i=0;i<40;i++)normal(p);
const afterWarm=art.diagnostics();assert.equal(afterWarm.generated,beforeWarm.generated,"warm normal rendering does not regenerate frame");assert.ok(afterWarm.cacheSize<=afterWarm.cacheLimit);
assert.deepEqual(actorBounds(130,130,42),{x:102,y:100,side:56});
console.log(JSON.stringify({exactRendererBlob:blobSha(exact),actualCompletePlayerDraws:normalDraws,legacyFallbacks:3,localP2RemoteAndDiagonals:true,torchLightOriginMatches:true,normalPriorOverlayCalls:0,cache:afterWarm,engine:"native Skia Canvas2D via @napi-rs/canvas (not Chromium)"},null,2));
// Native-size proof from the actual patched drawPlayer with canonical timings.
// No game world/host or browser qualification is claimed.
const preview=createCanvas(8*68,4*82),out=preview.getContext("2d");context.ctx=out;
context.ws=(x,y)=>({x:x*68+13,y:y*82+17});now=20000;
for(let d=0;d<4;d++)for(let f=0;f<8;f++){
  out.fillStyle=d%2?"#373744":"#20202f";out.fillRect(f*68,d*82,68,82);
  const dir=[{x:0,y:1},{x:1,y:0},{x:0,y:-1},{x:-1,y:0}][d],actor={...fresh(),rx:f,ry:d,x:f,y:d,dir,wearables:gear,_meleeSwingAt:now-(f+.25)*260/8,_meleeSwingMs:260,_meleeSwingDir:dir,meleeWeapon:{id:"gold-medal-greatsword",colour:"#ffd85a"}};
  context.drawPlayer(actor);
}
writeFileSync(new URL("native-canvas-melee-proof.png",import.meta.url),preview.toBuffer("image/png"));
