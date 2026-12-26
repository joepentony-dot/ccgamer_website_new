import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const source=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const start=source.indexOf("function r286SceneryArtKey("),end=source.indexOf("function drawFurniture()",start);
assert.ok(start>=0&&end>start);
let depth=0,ops=[],fail=false;
const stack=[],ctx={globalAlpha:1,shadowBlur:5,imageSmoothingEnabled:true,save(){depth++;stack.push([this.globalAlpha,this.shadowBlur,this.imageSmoothingEnabled])},restore(){depth--;[this.globalAlpha,this.shadowBlur,this.imageSmoothingEnabled]=stack.pop()},drawImage(...v){if(fail)throw Error("decode");ops.push(["image",...v,this.globalAlpha])},fillRect(...v){ops.push(["rect",...v])},beginPath(){},ellipse(){},fill(){},rect(){},clip(){},translate(...v){ops.push(["translate",...v])},rotate(...v){ops.push(["rotate",...v])}};
const art=Object.fromEntries(["pot","ornate-pot","shards-a","shards-b","closed-barrel","broken-barrel"].map(k=>[k,{id:k,complete:true,naturalWidth:16,naturalHeight:16}]));
const atlas={id:"original",complete:true,naturalWidth:512,naturalHeight:512};
const scope={ctx,C:{tile:42},lostSizzlerPixelAssets:{sceneryR286:art,npcArtistR286:atlas}};
vm.createContext(scope);vm.runInContext(source.slice(start,end),scope);
for(const type of ["crate","pot","barrel"])for(const destroyed of [false,true])for(const tile of [28,42,64])for(const hash of [0,1,2,3]){
 scope.C.tile=tile;ops=[];const d={type,destroyed,v286SceneryOnly:true},before=JSON.stringify(d);
 assert.equal(scope.drawR286SceneryArt(d,{x:30,y:40},hash),true);
 assert.equal(JSON.stringify(d),before);assert.equal(depth,0);assert.equal(ctx.globalAlpha,1);assert.equal(ctx.shadowBlur,5);
 const imgs=ops.filter(o=>o[0]==="image");
 assert.equal(imgs.length,type==="crate"&&destroyed?4:1);
 if(type==="crate"&&!destroyed){assert.equal(imgs[0][1].id,"original");assert.deepEqual(imgs[0].slice(2,6),[288,408,16,24]);assert.equal(imgs[0][7]+imgs[0][9],40+tile-2)}
 if(type==="crate"&&destroyed)for(const img of imgs){assert.equal(img[1].id,"original");assert.ok(img[2]>=288&&img[3]>=408&&img[2]+img[4]<=304&&img[3]+img[5]<=432);assert.ok(img[8]>0&&img[9]>0&&img[8]<=tile&&img[9]<=tile);assert.equal(img[10],.98)}
}
for(const type of ["crate","pot","barrel"]){fail=true;ops=[];assert.equal(scope.drawR286SceneryArt({type,destroyed:true,v286SceneryOnly:true},{x:0,y:0},0),true);assert.ok(ops.filter(o=>o[0]==="rect").length>=3);assert.equal(depth,0);fail=false;}
assert.equal(scope.drawR286SceneryArt({type:"crate",destroyed:true},{x:0,y:0},0),false);
// Native ceramic scenery now uses the same authored wreckage as adopted
// pots; real native wood uses the existing R294 material-specific owner.
assert.ok(source.includes("if(d.destroyed&&tileInRenderView")&&
  source.includes('(d.v286SceneryOnly||d.type==="pot")&&drawR286SceneryArt')&&
  source.includes("r294DrawNativeWoodWreckage(d,q,h)")&&source.includes("r290DrawFurnitureWreckage(d,q,h)"));
for(const type of ["pot","crate","barrel"]){
  const native={type,destroyed:true,blocking:true,structural:false},before=JSON.stringify(native);
  ops=[];assert.equal(type==="pot"?scope.drawR286SceneryArt(native,{x:30,y:40},3):scope.r294DrawNativeWoodWreckage(native,{x:30,y:40},3),true);
  const images=ops.filter(op=>op[0]==="image");
  assert.equal(images.length,type==="crate"?4:1);
  assert.ok(images.every(op=>type==="crate"?op[1]===atlas:type==="pot"?["shards-a","shards-b"].includes(op[1].id):op[1].id==="broken-barrel"));
  assert.equal(JSON.stringify(native),before);assert.equal(depth,0);
}
console.log("R286 original crate art, material wreckage, non-solid fallback and Canvas restoration PASS");

/* R289: validate actual scenery variants and projected shadow owner. */
{
 const cut=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+1);assert.ok(i>=0&&j>i);return source.slice(i,j)};
 const C={tile:42},focus={},host={doors:[],blockingDecor:[]},world={wallLights:[{x:1,y:4}],decor:[{id:"pillar",x:4,y:4,type:"pillar",blocking:true,structural:true}],rooms:[{}],map:Array.from({length:9},(_,y)=>Array.from({length:9},(_,x)=>x>=2&&x<=7&&y>=1&&y<=7?0:1))};
 let hidden=new Set(),quality="rich",calls=[],saved=[],gradientFailure=false;
 const canvas={globalAlpha:.8,shadowBlur:3,globalCompositeOperation:"lighter",save(){saved.push([this.globalAlpha,this.shadowBlur,this.globalCompositeOperation])},restore(){[this.globalAlpha,this.shadowBlur,this.globalCompositeOperation]=saved.pop()},beginPath(){},rect(...v){calls.push(["rect",...v])},clip(){calls.push(["clip"])},createLinearGradient(...v){if(gradientFailure)throw Error("gradient");calls.push(["gradient",...v]);return{addColorStop(...v){calls.push(["stop",...v])}}},moveTo(){},lineTo(){},closePath(){},fill(){calls.push(["fill"])}};
 const api=new Function("ctx","C","world","host","focus","W","dungeonRenderQuality","visibleTo","tileInRenderView","ws",cut("function r289ShadowRay(","function drawFurniture()")+"\nreturn {r289ShadowPlan,drawR289SceneryShadows}")(canvas,C,world,host,focus,{roomAt:()=>0},()=>quality,(_p,x,y)=>!hidden.has(x+","+y),()=>true,(x,y)=>({x:x*C.tile,y:y*C.tile}));
 function draw(){calls=[];const before=JSON.stringify([world,host]);api.drawR289SceneryShadows();assert.equal(JSON.stringify([world,host]),before);assert.equal(saved.length,0);assert.equal(canvas.globalAlpha,.8);assert.equal(canvas.shadowBlur,3);assert.equal(canvas.globalCompositeOperation,"lighter");return calls.slice()}
 for(const tile of [16,24,42,64]){
   C.tile=tile;const initial=draw();assert.equal(initial.filter(x=>x[0]==="fill").length,2);
   assert.ok(initial.filter(x=>x[0]==="rect").every(x=>world.map[x[2]/tile]?.[x[1]/tile]===0));
   hidden.add("1,4");assert.equal(draw().length,0);hidden.clear();
   host.doors=[{x:2,y:4,open:false}];assert.equal(draw().length,0);host.doors=[];
   world.decor[0].destroyed=true;assert.equal(draw().length,0);world.decor[0].destroyed=false;
   world.rooms[0].sanctuary=true;assert.equal(draw().length,0);world.rooms[0]={};
   quality="reduced";assert.equal(draw().length,0);quality="rich";
   gradientFailure=true;draw();gradientFailure=false;
   hidden.add("5,4");assert.ok(!draw().some(x=>x[0]==="rect"&&x[1]===5*tile&&x[2]===4*tile));hidden.clear();
   scope.C.tile=tile;const variants=new Set();
   for(let h=0;h<12;h++){ops=[];assert.equal(scope.drawR286SceneryArt({type:"crate",destroyed:true,v286SceneryOnly:true},{x:30,y:40},h),true);variants.add(JSON.stringify(ops.filter(o=>["image","translate","rotate"].includes(o[0]))))}
   assert.ok(variants.size>=6);
   for(const type of ["barrel","pot"]){ops=[];assert.equal(scope.drawR286SceneryArt({type,destroyed:true,v286SceneryOnly:true},{x:30,y:40},0),true);const img=ops.find(o=>o[0]==="image");assert.ok(img.at(-1)>=.94);assert.ok(img[4]>=Math.round(tile*.80));}
 }
 assert.ok(source.includes("drawR289SceneryShadows();\n    // Render tall objective scenery"));
 console.log("R289 actual-source cast shadows, obstruction and debris variations PASS");
}

/* R290: original timber fragments remain visible after ordinary furniture breaks. */
for(const type of ["rack","display","bookcase","shelf","tapeStack","slotRack","cabinet","table","desk","readingDesk","driveBench","bench","counter","roundChair","crate","barrel","bin","chestPile"])for(const tile of [16,24,42,64]){
 scope.C.tile=tile;const d={type,destroyed:true,blocking:true,structural:false},before=JSON.stringify(d),variants=new Set();
 for(const h of [0,1,8,9,16,17]){ops=[];assert.equal(scope.r290DrawFurnitureWreckage(d,{x:30,y:40},h),true);assert.equal(JSON.stringify(d),before);assert.equal(depth,0);const imgs=ops.filter(o=>o[0]==="image");assert.ok(imgs.length>=6&&imgs.length<=7);for(const i of imgs){assert.ok(i[2]+i[4]<=16&&i[3]+i[5]<=16);assert.ok(i[6]>=30&&i[7]>=40&&i[6]+i[8]<=30+tile&&i[7]+i[9]<=40+tile)}variants.add(JSON.stringify(imgs))}
 assert.ok(variants.size>=2&&variants.size<=6);if(tile>=42)assert.equal(variants.size,6);fail=true;ops=[];assert.equal(scope.r290DrawFurnitureWreckage(d,{x:0,y:0},0),true);assert.ok(ops.filter(o=>o[0]==="rect").length>=6);assert.equal(depth,0);fail=false;
}
for(const d of [{type:"pillar",destroyed:true,blocking:true,structural:true},{type:"rack",destroyed:false,blocking:true},{type:"rack",destroyed:true,blocking:false}]){ops=[];assert.equal(scope.r290DrawFurnitureWreckage(d,{x:0,y:0},0),false);assert.equal(ops.length,0)}
console.log("R290 permanent original-art furniture wreckage contracts PASS");
