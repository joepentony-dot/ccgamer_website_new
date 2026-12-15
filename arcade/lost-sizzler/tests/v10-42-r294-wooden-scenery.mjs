import fs from "node:fs";
import assert from "node:assert/strict";
const read=name=>fs.readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const render=read("game-render.js"),director=read("v10-42-r9-breakable-presentation-director.js");
let calls=[],stack=[],ops=[],checks=0,fail=false;
const ok=(v,m)=>{assert.ok(v,m);checks++};
const initial={globalAlpha:.86,shadowBlur:3,lineWidth:2,strokeStyle:"#abc",fillStyle:"#def",imageSmoothingEnabled:true};
const ctx=new Proxy({...initial,save(){stack.push(Object.fromEntries(Object.keys(initial).map(k=>[k,this[k]])))},restore(){Object.assign(this,stack.pop())},drawImage(...v){if(fail)throw Error("decode");calls.push(v)}},{get(t,k){return t[k]??((...args)=>ops.push([k,...args]))}});
const C={tile:42},original={id:"original",complete:true,naturalWidth:512,naturalHeight:512};
const art=Object.fromEntries(["pot","ornate-pot","shards-a","shards-b","closed-barrel","broken-barrel"].map(id=>[id,{id,complete:true,naturalWidth:16,naturalHeight:16}]));
const assets={npcArtistR286:original,sceneryR286:art};
const api=new Function("ctx","C","lostSizzlerPixelAssets",cut(render,"function r286SceneryArtKey(","function drawFurniture()")+cut(director,"  function drawR294WebbedWood(","  function silhouette(")+"return {drawR294WebbedWood,r294DrawNativeWoodWreckage,r294DrawWoodDamage}")(ctx,C,assets);
const restored=()=>stack.length===0&&Object.keys(initial).every(k=>ctx[k]===initial[k]);
for(const [kind,type] of [["service-crate","crate"],["manual-box","crate"],["rain-barrel","barrel"],["forge-cask","barrel"]])for(const tile of [16,24,42,64])for(const destroyed of [false,true]){
 C.tile=tile;calls=[];ops=[];const prop=Object.freeze({kind,x:3,y:9,webbed:true,destroyed,hp:destroyed?0:2,maxHp:2});
 ok(api.drawR294WebbedWood(ctx,{x:20,y:30},tile,prop),"webbed art");
 ok(calls.length===(destroyed&&type==="crate"?4:1),"actual artist pieces");
 ok(calls.every(v=>v[0]===(type==="crate"?original:art[destroyed?"broken-barrel":"closed-barrel"])),"authentic material source");
 ok(ops.filter(v=>v[0]==="stroke").length===9,"attached strands");
 ok(ops.filter(v=>v[0]==="closePath").length===(destroyed?0:2),"torn web");
 ok(restored(),"canvas state");
}
for(const type of ["crate","barrel"])for(const tile of [16,24,42,64])for(const hash of [0,1,2,3]){
 C.tile=tile;calls=[];ops=[];ok(api.r294DrawNativeWoodWreckage(Object.freeze({type,blocking:true,destroyed:true}),{x:20,y:30},hash),"native wreckage");
 ok(calls.length===(type==="crate"?4:1),"original debris");ok(restored(),"wreckage state");
 for(const hp of [4,3,2,1,0]){
  ops=[];const d=Object.freeze({type,blocking:true}),blocker=Object.freeze({hp,maxHp:4});
  ok(api.r294DrawWoodDamage(d,blocker,{x:20,y:30},hash)===(hp>0&&hp<4),"health guard");
  ok(ops.filter(v=>v[0]==="stroke").length===(hp===3?2:hp===2||hp===1?3:0),"progressive cracks");
  ok(restored(),"damage state");
 }
}
for(const prop of [null,{kind:"web-sac",webbed:true},{kind:"crate",webbed:false},{kind:"crate",webbed:true,hazardous:true}]){
 calls=[];ok(!api.drawR294WebbedWood(ctx,{x:0,y:0},42,prop)&&calls.length===0,"special owner");
}
for(const type of ["pillar","table"])ok(!api.r294DrawNativeWoodWreckage({type,blocking:true,destroyed:true},{x:0,y:0},0),"other furniture owner");
original.complete=false;calls=[];ok(api.r294DrawNativeWoodWreckage({type:"crate",blocking:true,destroyed:true},{x:20,y:30},0),"licensed timber fallback");
ok(calls.length===3&&calls.every(v=>v[0]===art["broken-barrel"]),"fallback source");ok(restored(),"fallback state");original.complete=true;
fail=true;ok(api.r294DrawNativeWoodWreckage({type:"crate",blocking:true,destroyed:true},{x:20,y:30},0),"primitive fallback");ok(restored(),"decode state");

for(const tile of [16,24,42,64])for(const hash of [0,1,2,3,4,5]){
 C.tile=tile;const q={x:20,y:30},b={hp:2,maxHp:4},paths=[];
 for(const type of ["crate","barrel"]){
  ops=[];ok(api.r294DrawWoodDamage({type,blocking:true},b,q,hash),"material-specific damage");
  ok(ops.filter(v=>v[0]==="clip").length===1,"damage confined to tile");
  const lines=ops.filter(v=>["moveTo","lineTo"].includes(v[0]));
  ok(lines.every(([,x,y])=>x>=q.x&&x<=q.x+tile&&y>=q.y&&y<=q.y+tile),"cracks inside tile");
  ok(ops.filter(v=>v[0]==="fillRect").length===(type==="barrel"?2:1),"exposed hoop or chipped plank");
  ok(restored(),"damage state");paths.push(JSON.stringify(lines));
 }
 ok(paths[0]!==paths[1],"barrel staves differ from crate planks");
}
console.log("R294 native and webbed wooden scenery actual-source contracts PASS",checks);
