import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const source=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const start=source.indexOf("function r286SceneryArtKey("),end=source.indexOf("function drawFurniture()",start);
assert.ok(start>=0&&end>start);
let depth=0,ops=[],fail=false;
const stack=[],ctx={globalAlpha:1,shadowBlur:5,imageSmoothingEnabled:true,save(){depth++;stack.push([this.globalAlpha,this.shadowBlur,this.imageSmoothingEnabled])},restore(){depth--;[this.globalAlpha,this.shadowBlur,this.imageSmoothingEnabled]=stack.pop()},drawImage(...v){if(fail)throw Error("decode");ops.push(["image",...v,this.globalAlpha])},fillRect(...v){ops.push(["rect",...v])},beginPath(){},ellipse(){},fill(){}};
const art=Object.fromEntries(["pot","ornate-pot","shards-a","shards-b","closed-barrel","broken-barrel"].map(k=>[k,{id:k,complete:true,naturalWidth:16,naturalHeight:16}]));
const atlas={id:"original",complete:true,naturalWidth:512,naturalHeight:512};
const scope={ctx,C:{tile:42},lostSizzlerPixelAssets:{sceneryR286:art,npcArtistR286:atlas}};
vm.createContext(scope);vm.runInContext(source.slice(start,end),scope);
for(const type of ["crate","pot","barrel"])for(const destroyed of [false,true])for(const tile of [28,42,64])for(const hash of [0,1,2,3]){
 scope.C.tile=tile;ops=[];const d={type,destroyed,v286SceneryOnly:true},before=JSON.stringify(d);
 assert.equal(scope.drawR286SceneryArt(d,{x:30,y:40},hash),true);
 assert.equal(JSON.stringify(d),before);assert.equal(depth,0);assert.equal(ctx.globalAlpha,1);assert.equal(ctx.shadowBlur,5);
 const imgs=ops.filter(o=>o[0]==="image");
 assert.equal(imgs.length,type==="crate"&&destroyed?3:1);
 if(type==="crate"&&!destroyed){assert.equal(imgs[0][1].id,"original");assert.deepEqual(imgs[0].slice(2,6),[288,408,16,24]);assert.equal(imgs[0][7]+imgs[0][9],40+tile-2)}
 if(type==="crate"&&destroyed)for(const img of imgs){assert.equal(img[1].id,"broken-barrel");assert.ok(img[2]+img[4]<=16&&img[3]+img[5]<=16);assert.ok(img[6]>=30&&img[7]>=40&&img[6]+img[8]<=30+tile&&img[7]+img[9]<=40+tile-2);assert.equal(img[10],.98);assert.ok(img[8]>=Math.round(tile*.30))}
}
for(const type of ["crate","pot","barrel"]){fail=true;ops=[];assert.equal(scope.drawR286SceneryArt({type,destroyed:true,v286SceneryOnly:true},{x:0,y:0},0),true);assert.equal(ops.filter(o=>o[0]==="rect").length,3);assert.equal(depth,0);fail=false;}
assert.equal(scope.drawR286SceneryArt({type:"crate",destroyed:true},{x:0,y:0},0),false);
assert.ok(source.includes("d.destroyed&&d.v286SceneryOnly&&tileInRenderView"));
console.log("R286 original crate art, material wreckage, non-solid fallback and Canvas restoration PASS");
