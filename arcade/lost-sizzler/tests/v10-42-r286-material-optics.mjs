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


{
 const start=source.indexOf("function drawCorridorDetail("),end=source.indexOf("// R128:",start);
 assert.ok(start>=0&&end>start);
 const C={tile:42,maxFloors:15},run={floor:2},world={map:Array.from({length:5},()=>Array(5).fill(1))};
 const ops=[];let depth=0;
 const ctx={save(){depth++},restore(){depth--},fillRect(...a){ops.push(["rect",...a])},strokeRect(...a){ops.push(["strokeRect",...a])},beginPath(){},moveTo(){},lineTo(){},stroke(){},ellipse(){},fill(){}};
 const scope=new Function("C","run","world","ctx","P","currentFloorTilePalette","r286DungeonTint",source.slice(start,end)+"\nreturn drawCorridorDetail")(C,run,world,ctx,{cyan:"#00ffff"},()=>({accent:"#998877"}),()=>null);
 let cases=0;
 for(const tile of [32,42,64])for(let floor=2;floor<=15;floor++)for(let mask=0;mask<16;mask++)for(const hash of [0,1,17,19,57,323]){
   C.tile=tile;run.floor=floor;
   world.map[1][2]=mask&1?0:1;world.map[2][3]=mask&2?0:1;world.map[3][2]=mask&4?0:1;world.map[2][1]=mask&8?0:1;
   const before=JSON.stringify(world);ops.length=0;scope({x:5,y:7},2,2,hash,{accent:"#998877"});assert.equal(depth,0);
   assert.equal(JSON.stringify(world),before);
   assert.ok(ops.every(([op,x,y,w,h])=>op==="rect"&&x>=5&&y>=7&&w>0&&h>0&&x+w<=5+tile&&y+h<=7+tile));
   if(hash===1)assert.equal(ops.length,3*(4-[1,2,4,8].filter(bit=>mask&bit).length));
   cases++;
 }
 console.log("R286 natural corridor geometry and topology PASS",cases);
}

{
 const start=source.indexOf("function r286QuietTechFloorIndex("),end=source.indexOf("function drawTilePerformance(",start);
 assert.ok(start>=0&&end>start);
 const C={tile:42},run={floor:2},tiles=Array.from({length:8},(_,i)=>({id:i,complete:true,naturalWidth:16,naturalHeight:16}));
 const calls=[];let fail=false;
 const ctx={globalAlpha:.72,imageSmoothingEnabled:true,drawImage(...args){if(fail)throw Error("decode");calls.push(args)}};
 const {r286QuietTechFloorIndex:index,r286DrawQuietTechFloor:draw}=new Function("C","run","ctx","lostSizzlerPixelAssets",source.slice(start,end)+"\nreturn {r286QuietTechFloorIndex,r286DrawQuietTechFloor}")(C,run,ctx,{floorTiles:tiles});
 for(let floor=1;floor<=15;floor++){
   run.floor=floor;let count=0,plain=0;
   for(let h=0;h<1024;h++){
     const selected=index(floor,h,null),eligible=[2,4,10,14].includes(floor)&&h%23!==0;
     assert.equal(selected>=0,eligible);
     calls.length=0;
     assert.equal(draw({x:2.4,y:4.6},h,null),eligible);
     assert.equal(ctx.globalAlpha,.72);assert.equal(ctx.imageSmoothingEnabled,true);
     if(eligible){count++;if(selected===0||selected===4)plain++;assert.equal(calls.length,1);assert.equal(calls[0][0],tiles[selected]);assert.deepEqual(calls[0].slice(1),[2,5,42,42])}
     else assert.equal(calls.length,0);
   }
   if([2,4,10,14].includes(floor)){assert.ok(count>970);assert.ok(plain/count>.85)}
   for(const key of ["sanctuary","traderRoom","sigilRoom","voidRoom","grandHall"]){assert.equal(index(floor,1,{[key]:true}),-1);assert.equal(draw({x:0,y:0},1,{[key]:true}),false)}
 }
 run.floor=4;tiles[4].complete=false;const hash=Array.from({length:1024},(_,i)=>i).find(i=>index(4,i,null)===4);calls.length=0;assert.equal(draw({x:0,y:0},hash,null),true);assert.equal(calls[0][0],tiles[0]);tiles[0].complete=false;assert.equal(draw({x:0,y:0},hash,null),false);tiles[0].complete=true;fail=true;assert.equal(draw({x:0,y:0},hash,null),false);assert.equal(ctx.globalAlpha,.72);assert.equal(ctx.imageSmoothingEnabled,true);
 console.log("R287 floor 2/4 artist stone, sparse inlay, quality parity and protected rooms PASS");
}

{
 const start=source.indexOf("const r286DungeonTints="),end=source.indexOf("function drawCorridorDetail(",start);
 assert.ok(start>=0&&end>start);
 const run={floor:2},C={tile:42},ops=[],stack=[];
 const ctx={fillStyle:"#fff",save(){stack.push(this.fillStyle)},restore(){this.fillStyle=stack.pop()},fillRect(...a){ops.push({style:this.fillStyle,rect:a})}};
 const api=new Function("run","C","ctx","currentFloorTilePalette",source.slice(start,end)+"\nreturn {r286DungeonTint,applyFloorTilePalette}")(run,C,ctx,()=>({floor:"#123456",wall:"#654321"}));
 const rgba=value=>value.match(/rgba\((\d+),(\d+),(\d+),([.\d]+)\)/).slice(1).map(Number);
 for(let floor=1;floor<=15;floor++)for(const wall of [true,false]){
   run.floor=floor;ops.length=0;api.applyFloorTilePalette({x:12,y:9},wall);
   assert.equal(stack.length,0);assert.equal(ctx.fillStyle,"#fff");assert.equal(ops.length,1);assert.deepEqual(ops[0].rect,[12,9,42,42]);
   const tint=api.r286DungeonTint(floor);assert.equal(ops[0].style,tint?tint[wall?1:0]:wall?"#654321":"#123456");
 }
 const slate=rgba(api.r286DungeonTint(2)[0]),sand=rgba(api.r286DungeonTint(4)[0]);
 assert.ok(slate[2]>slate[0]+45&&sand[0]>sand[2]+45);
 assert.ok([slate,sand].every(c=>c[3]>=.20&&c[3]<=.25&&Math.max(...c.slice(0,3))<160));
 const composite=(v,c)=>v.map((x,i)=>x*(1-c[3])+c[i]*c[3]);
 for(let grey=32;grey<=128;grey+=8){const v=[grey,grey,grey],a=composite(v,slate),b=composite(v,sand);assert.ok(a[2]>a[0]+18);assert.ok(b[0]>b[2]+20);assert.ok(a[2]-b[2]>10);const contrast=(v,c)=>composite(v.map(x=>x+16),c)[0]-composite(v,c)[0];assert.ok(contrast(v,slate)>=12&&contrast(v,sand)>=12)}
 assert.equal(api.r286DungeonTint(2)[1],"rgba(64,70,72,.11)");assert.equal(api.r286DungeonTint(4)[1],"rgba(78,64,43,.11)");
 console.log("R287 muted slate/sandstone differentiation, one-pass palette and state restoration PASS");
}
