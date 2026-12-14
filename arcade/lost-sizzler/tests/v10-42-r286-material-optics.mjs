import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../js/"+p,import.meta.url),"utf8");
const source=read("game-render.js"),local=read("game-local-runtime.js");
const start=source.indexOf("const r286MaterialFragments="),end=source.indexOf("function drawEffects()",start),ls=source.indexOf("function r286DrawWallLightSpill("),le=source.indexOf("function drawDynamicLighting()",ls);
assert.ok(start>=0&&end>start&&ls>=0&&le>ls);
let ops=[],depth=0,failed=false,hidden=new Set();
const ctx={globalCompositeOperation:"lighter",globalAlpha:.7,shadowBlur:5,imageSmoothingEnabled:true,save(){depth++},restore(){depth--},beginPath(){ops.push(["begin"])},rect(...v){ops.push(["rect",...v])},clip(){ops.push(["clip"])},moveTo(...v){ops.push(["move",...v])},lineTo(...v){ops.push(["line",...v])},closePath(){},fill(){ops.push(["fill"])},drawImage(...v){if(failed)throw Error("decode");ops.push(["image",...v])},createLinearGradient(...v){ops.push(["gradient",...v]);return{addColorStop(...v){ops.push(["stop",...v])}}}};
const art=Object.fromEntries(["shards-a","shards-b","broken-barrel"].map(k=>[k,{id:k,complete:true,naturalWidth:16,naturalHeight:16}]));
const world={map:Array.from({length:9},()=>Array(9).fill(1))},C={tile:42},focus={x:4,y:4},scope={ctx,C,world,focus,visibleTo:(_p,x,y)=>!hidden.has(x+","+y),ws:(x,y)=>({x:x*C.tile,y:y*C.tile}),lostSizzlerPixelAssets:{sceneryR286:art}};
vm.createContext(scope);vm.runInContext(source.slice(start,end)+source.slice(ls,le),scope);
for(const shape of ["ceramic","splinter"])for(const quality of ["rich","reduced","severe"])for(const size of [2,4,7])for(let fragment=0;fragment<18;fragment++){
  ops=[];const q={shape,size,fragment},before=JSON.stringify(q),ok=scope.r286DrawMaterialFragment(q,quality);assert.equal(ok,quality!=="severe");assert.equal(depth,0);assert.equal(JSON.stringify(q),before);
  if(ok){const images=ops.filter(v=>v[0]==="image");assert.equal(images.length,1);const [_,image,x,y,w,h,dx,dy,dw,dh]=images[0];assert.ok(shape==="ceramic"?image.id.startsWith("shards"):image.id==="broken-barrel");assert.ok(x>=0&&y>=0&&x+w<=16&&y+h<=16&&dw>0&&dh>0);assert.ok(Math.abs(dx)<=dw&&Math.abs(dy)<=dh)}
}
ops=[];failed=true;assert.equal(scope.r286DrawMaterialFragment({shape:"ceramic",size:4},"rich"),false);assert.equal(depth,0);failed=false;
art["broken-barrel"].complete=false;assert.equal(scope.r286DrawMaterialFragment({shape:"splinter",size:4},"rich"),false);art["broken-barrel"].complete=true;
assert.equal(scope.r286DrawMaterialFragment({shape:"bone",size:4},"rich"),false);
const fixture={x:4,y:3};for(let y=4;y<=6;y++)for(let x=3;x<=5;x++)world.map[y][x]=0;
const before=JSON.stringify(world);
function spill(now,animate){ops=[];const ok=scope.r286DrawWallLightSpill(fixture,now,animate);assert.equal(depth,0);assert.equal(JSON.stringify(world),before);return {ok,ops:ops.slice()}}
const stable=spill(0,false);assert.equal(stable.ok,true);assert.deepEqual(spill(1500,false),stable);
assert.notDeepEqual(spill(1500,true),spill(0,true));
const cells=stable.ops.filter(o=>o[0]==="rect");assert.equal(cells.length,7);assert.ok(cells.every(([,x,y])=>world.map[y/42][x/42]===0));
hidden.add("4,5");const limited=spill(0,false);assert.equal(limited.ops.filter(o=>o[0]==="rect").length,1);
hidden.add("4,4");assert.equal(spill(0,false).ok,false);hidden.clear();
world.map[3][3]=0;ops=[];assert.equal(scope.r286DrawWallLightSpill(fixture,0,false),false);assert.equal(ops.length,0);
assert.ok(source.includes("richFx&&directionalSpills<6&&r286DrawWallLightSpill"));
assert.ok(source.includes("r286DrawMaterialFragment(q,quality)"));
assert.ok(local.includes('shape:"ceramic",fragment:i%6'));assert.ok(local.includes('shape:"splinter",fragment:i%6'));
console.log("R286 actual material fragments, bounded directional spill and fog safety PASS");
