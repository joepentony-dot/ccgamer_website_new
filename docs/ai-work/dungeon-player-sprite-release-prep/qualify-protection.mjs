import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import fs from "node:fs";
import {actorState,renderFrame,frameKey,DIRECTIONS,PHASE_COUNTS,MELEE,GUNS} from "./player-frame-art.mjs";
const {createCanvas}=createRequire(import.meta.url)("@napi-rs/canvas");
const amounts=[0,2,5,8,11,13],hash=f=>createHash("sha256").update(f.pixels).digest("hex");
let count=0;
for(const dir of DIRECTIONS)for(const protection of [0,1,2,3,4,5])for(const [action,phases] of Object.entries(PHASE_COUNTS))for(let phase=0;phase<phases;phase++)for(const torch of [false,true]){
  const f=renderFrame({dir,protection,action,phase,torch,weapon:action==="fire"?GUNS[3]:MELEE[2],flame:phase%3});
  assert.equal(f.clipped,0);
  for(let i=0;i<64;i++)for(const pos of [i,63*64+i,i*64,i*64+63])assert.equal(f.pixels[pos*4+3],0);
  count++;
}
const player={dir:{x:1,y:0},wearables:{},torchMs:12};
const states=amounts.map(armor=>actorState({...player,armor},{state:"idle",frame:0},10,true));
assert.equal(new Set(states.map(x=>frameKey(x))).size,6);
assert.equal(new Set(states.map(s=>hash(renderFrame(s)))).size,6);
const equipped={...player,wearables:{body:{kind:"wearable",slot:"body",name:"SUPERIOR ARCHIVE CUIRASS"}}};
assert.equal(new Set(amounts.map(armor=>hash(renderFrame(actorState({...equipped,armor},{state:"idle",frame:0},10,true))))).size,1,"named body art persists at any durability");
const canvas=createCanvas(6*84,4*90),ctx=canvas.getContext("2d");ctx.imageSmoothingEnabled=false;
DIRECTIONS.forEach((dir,row)=>amounts.forEach((_,col)=>{
  ctx.fillStyle=row%2?"#262b33":"#1e202b";ctx.fillRect(col*84,row*90,84,90);
  const f=renderFrame({dir,protection:col,torch:true,action:"idle",phase:0});
  const tmp=createCanvas(64,64),t=tmp.getContext("2d"),image=t.createImageData(64,64);image.data.set(f.pixels);t.putImageData(image,0,0);
  ctx.drawImage(tmp,col*84+14,row*90+17,56,56);
}));
fs.writeFileSync(new URL("ordinary-armour-proof.png",import.meta.url),canvas.toBuffer("image/png"));
console.log(JSON.stringify({protectionFrames:count,distinctProtectionStates:6,allDirections:4,clipping:0,namedBodyPersistsAtZeroDurability:true},null,2));
