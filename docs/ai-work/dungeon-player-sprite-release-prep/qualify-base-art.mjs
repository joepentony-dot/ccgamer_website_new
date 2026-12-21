import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {deflateSync} from "node:zlib";
import {writeFileSync} from "node:fs";
import {SIZE,SLOTS,GEAR_NAMES,DIRECTIONS,POSES,MELEE,GUNS,actorState,outfitFromPlayer,renderFrame,frameKey,makeFrameCache} from "./player-frame-art.mjs";
const hash=frame=>createHash("sha256").update(frame.pixels).digest("hex");
const empty=Object.fromEntries(SLOTS.map(s=>[s,-1]));
const full=n=>Object.fromEntries(SLOTS.map(s=>[s,n]));
const states=[empty,...Array.from({length:5},(_,i)=>full(i)),{head:2,body:0,hands:4,feet:1,trinket:3}];
for(const s of SLOTS)for(let i=0;i<5;i++)states.push({...empty,[s]:i});
let count=0,failures=[],min=Infinity,max=0;
function checkFrame(state){
  const f=renderFrame(state);count++;
  if(f.clipped)failures.push({state,clipped:f.clipped});
  let n=0,edge=0;
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
    const a=f.pixels[(y*SIZE+x)*4+3];if(a!==0&&a!==255)throw Error("alpha must be crisp");
    if(a){n++;if(x===0||y===0||x===SIZE-1||y===SIZE-1)edge++}
  }
  if(edge)failures.push({state,edge});
  min=Math.min(min,n);max=Math.max(max,n);
  assert.ok(n>550&&n<2200,"character must remain substantial at native frame size");
  return f;
}
for(const outfit of states)for(const dir of DIRECTIONS)for(const pose of POSES)for(const torch of [false,true])checkFrame({outfit,dir,pose,torch,weapon:MELEE[0],flame:1});
for(const weapon of MELEE)for(const dir of DIRECTIONS)for(const pose of POSES)for(const torch of [false,true])checkFrame({outfit:full(4),dir,pose,torch,weapon,flame:2});
for(const weapon of GUNS)for(const dir of DIRECTIONS)for(const pose of ["idle","fire","step-a","hurt"])for(let tier=1;tier<=6;tier++)for(const torch of [false,true])checkFrame({outfit:full(2),dir,pose,torch,weapon,tier,refinement:3});
assert.equal(new Set(states.slice(7).map(outfit=>hash(renderFrame({outfit,dir:"south"})))).size,25,"each named gear item changes front actor pixels");
for(const dir of DIRECTIONS){
  const h=new Set(MELEE.map(weapon=>hash(renderFrame({dir,weapon}))));assert.equal(h.size,4,"distinct melee "+dir);
  assert.equal(new Set(GUNS.map(weapon=>hash(renderFrame({dir,weapon,tier:6,refinement:3})))).size,6,"distinct guns "+dir);
  assert.notEqual(hash(renderFrame({dir,torch:true})),hash(renderFrame({dir,torch:false})),"torch visual "+dir);
  assert.equal(new Set([0,1,2].map(flame=>hash(renderFrame({dir,torch:true,flame})))).size,3,"three flame frames "+dir);
}
const player={armor:12,torchMs:0,wearables:{},dir:{x:1,y:0},mana:5,firearmUnlocked:true,weapon:{id:"shock",evolutionTier:5,refinement:2},meleeWeapon:{id:MELEE[2]},inventory:[{kind:"torch",qty:5}]};
const baseline=actorState(player);
assert.deepEqual(baseline.outfit,empty);assert.equal(baseline.weapon,"shock");assert.equal(baseline.torch,false);
for(const s of SLOTS)for(let i=0;i<5;i++){
  const p={...player,wearables:{[s]:{kind:"wearable",name:"LEGACY PREFIX "+GEAR_NAMES[s][i]}}};
  assert.equal(outfitFromPlayer(p)[s],i);
  assert.notEqual(frameKey(actorState(p)),frameKey(baseline));
  assert.deepEqual(outfitFromPlayer({...p,armor:0}),outfitFromPlayer(p),"damage never changes named equipment");
  if(s==="body")assert.equal(frameKey(actorState({...p,armor:0})),frameKey(actorState(p)),"named body remains visually equipped at zero durability");
  else assert.notEqual(frameKey(actorState({...p,armor:0})),frameKey(actorState(p)),"ordinary ARMOUR resource has its own fitted protection visual");
  assert.equal(frameKey(actorState(JSON.parse(JSON.stringify(p)))),frameKey(actorState(p)),"serialized equipment state");
}
assert.equal(actorState({...player,mana:0}).weapon,MELEE[2]);
assert.equal(actorState(player,"strike").weapon,MELEE[2]);
assert.equal(actorState({...player,torchMs:1}).torch,true);
assert.equal(actorState({...player,torchMs:0}).torch,false);
let gen=0;const cache=makeFrameCache(3,s=>{gen++;return renderFrame(s)});
const k1=cache.get({dir:"north"});assert.equal(cache.get({dir:"north"}),k1);assert.equal(gen,1);
cache.get({dir:"east"});cache.get({dir:"west"});cache.get({dir:"south"});
assert.equal(cache.size,3);cache.get({dir:"north"});assert.equal(gen,5);
cache.clear();assert.equal(cache.size,0);
console.log(JSON.stringify({frames:count,alphaPixels:{min,max},clippingOrBorder:failures.length,firstFailures:failures.slice(0,8),distinctSingleGear:25,directions:4,poses:POSES.length,melee:MELEE.length,firearms:GUNS.length,cache:"tested"},null,2));
// PNG output uses built-in zlib. No external file / image sources.
const crcTable=Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function crc(buf){let c=0xffffffff;for(const x of buf)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function chunk(type,data){const t=Buffer.from(type),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);t.copy(out,4);Buffer.from(data).copy(out,8);out.writeUInt32BE(crc(Buffer.concat([t,Buffer.from(data)])),8+data.length);return out}
function png(w,h,rgba){
  const hdr=Buffer.alloc(13);hdr.writeUInt32BE(w);hdr.writeUInt32BE(h,4);hdr[8]=8;hdr[9]=6;
  const raw=Buffer.alloc(h*(w*4+1));for(let y=0;y<h;y++)Buffer.from(rgba.buffer,rgba.byteOffset+y*w*4,w*4).copy(raw,y*(w*4+1)+1);
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",hdr),chunk("IDAT",deflateSync(raw)),chunk("IEND",Buffer.alloc(0))]);
}
function sheet(name,rows,cols,scale=2,background=true){
  const cell=SIZE*scale,w=cols*cell,h=rows.length*cell,data=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const at=(y*w+x)*4;const bg=(Math.floor(y/cell)%2===0)?[26,28,43]:[62,60,68];if(background){data.set(bg,at);data[at+3]=255;}}
  rows.forEach((row,j)=>row.forEach((q,i)=>{const f=renderFrame(q);
    for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){const at=(y*SIZE+x)*4;if(!f.pixels[at+3])continue;for(let yy=0;yy<scale;yy++)for(let xx=0;xx<scale;xx++)data.set(f.pixels.subarray(at,at+4),((j*cell+y*scale+yy)*w+i*cell+x*scale+xx)*4);}
  }));
  writeFileSync(new URL(name,import.meta.url),png(w,h,data));
}
sheet("equipment-combinations.png",[empty,...Array.from({length:5},(_,i)=>full(i)),states[6]].map(outfit=>DIRECTIONS.map(dir=>({outfit,dir,torch:true,weapon:MELEE[0]}))),4,2);
sheet("equipment-by-slot.png",SLOTS.map(slot=>Array.from({length:5},(_,i)=>({outfit:{...empty,[slot]:i},dir:"south",weapon:MELEE[0]}))),5,2);
sheet("weapons-and-torch.png",[...MELEE,...GUNS].map(weapon=>DIRECTIONS.map(dir=>({outfit:full(2),dir,torch:true,weapon,tier:5,refinement:2}))),4,2);
sheet("movement-and-combat.png",DIRECTIONS.map(dir=>POSES.map(pose=>({outfit:states[6],dir,pose,torch:true,weapon:MELEE[0]}))),POSES.length,2);
sheet("equipment-combinations-raw.png",[empty,...Array.from({length:5},(_,i)=>full(i)),states[6]].map(outfit=>DIRECTIONS.map(dir=>({outfit,dir,torch:true,weapon:MELEE[0]}))),4,1,false);
assert.deepEqual(failures,[],"all test frames must remain inside frame bounds");
