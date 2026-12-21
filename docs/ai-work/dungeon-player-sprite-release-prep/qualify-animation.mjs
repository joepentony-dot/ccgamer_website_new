import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {SLOTS,GEAR_NAMES,DIRECTIONS,MELEE,GUNS,PHASE_COUNTS,renderFrame,frameKey,actorState} from "./player-frame-art.mjs";
const H=f=>createHash("sha256").update(f.pixels).digest("hex");
const empty=Object.fromEntries(SLOTS.map(s=>[s,-1])),full=n=>Object.fromEntries(SLOTS.map(s=>[s,n]));
const mixed={head:2,body:0,hands:4,feet:1,trinket:3};
const outfits=[empty,mixed,...[0,1,2,3,4].map(full),...SLOTS.flatMap(slot=>[0,1,2,3,4].map(n=>({...empty,[slot]:n})))];
let frames=0,unsafe=[];function checked(q){
  const f=renderFrame(q);frames++;let edge=0,amber=0;
  for(let i=0;i<64*64;i++){const x=i%64,y=i>>6,at=i*4;if(!f.pixels[at+3])continue;
    if(x===0||y===0||x===63||y===63)edge++;
    if(f.anchors.flame&&Math.abs(x-f.anchors.flame.x)<=2&&Math.abs(y-f.anchors.flame.y)<=2&&f.pixels[at]>170&&f.pixels[at+1]>80&&f.pixels[at+2]<150)amber++;
  }
  if(f.clipped||edge||q.torch&&!amber||q.torch!==Boolean(f.anchors.flame))unsafe.push({q,clipped:f.clipped,edge,amber,flame:f.anchors.flame});
  return f;
}
for(const outfit of outfits)for(const dir of DIRECTIONS)for(const action of ["move","melee","hurt"])for(let phase=0;phase<PHASE_COUNTS[action];phase++)for(const torch of [false,true]){
  checked({outfit,dir,action,phase,torch,weapon:MELEE[0],flame:phase%3,sigil:phase%2===0,relics:phase%4});
}
for(const dir of DIRECTIONS)for(const weapon of MELEE)for(let phase=0;phase<8;phase++)for(const aim of [-1,0,1])checked({outfit:full(4),dir,action:"melee",phase,torch:true,weapon,aim,flame:phase%3});
for(const dir of DIRECTIONS)for(const weapon of GUNS)for(let tier=1;tier<=6;tier++)for(let phase=0;phase<5;phase++)for(const torch of [false,true])checked({outfit:mixed,dir,action:"fire",phase,torch,weapon,tier,refinement:3,flame:phase%3});
for(const dir of DIRECTIONS)for(const weapon of GUNS)for(const aim of [-1,1])for(let phase=0;phase<5;phase++)checked({outfit:full(4),dir,action:"fire",phase,torch:true,weapon,tier:6,aim});
const stages={};
for(const dir of DIRECTIONS)for(const [action,count] of Object.entries(PHASE_COUNTS)){
  const q={outfit:mixed,dir,action,torch:true,weapon:action==="fire"?"pierce":"gold-medal-greatsword",flame:0};
  const phases=Array.from({length:count},(_,phase)=>H(checked({...q,phase})));
  stages[dir+"-"+action]=new Set(phases).size;
  assert.equal(new Set(Array.from({length:count},(_,phase)=>frameKey({...q,phase,still:true,flame:phase%3}))).size,1,"reduced motion key stable");
  assert.ok(new Set(phases).size>=(action==="idle"?3:action==="fire"?4:count),"visual animation phase coverage "+dir+" "+action);
}
const p={dir:{x:1,y:0},_meleeSwingDir:{x:0,y:-1},wearables:{feet:{kind:"wearable",name:"SUPERIOR VAULT RUNNER BOOTS"}},weapon:{id:"shock",evolutionTier:5,refinement:2},firearmUnlocked:true,mana:0,torchMs:12,armor:12,sigilReveal:true,relics:[1,2,3]};
const before=JSON.stringify(p),melee=actorState(p,{state:"melee",frame:7},1000,false,{gun:false});
assert.equal(melee.dir,"north");assert.equal(melee.weapon,MELEE[0]);assert.equal(melee.outfit.feet,2);assert.equal(melee.phase,7);assert.equal(melee.sigil,true);assert.equal(melee.relics,3);
const shot=actorState(p,{state:"fire",frame:2},1000,false,{gun:true,pattern:"shock",tier:5,refinement:2});assert.equal(shot.weapon,"shock");assert.equal(shot.phase,2);
assert.equal(JSON.stringify(p),before,"no gameplay state mutation");
assert.notEqual(H(renderFrame({...shot,sigil:false,relics:0})),H(renderFrame(shot)),"sigil/relic retained within frame");
console.log(JSON.stringify({frames,unsafeCount:unsafe.length,firstUnsafe:unsafe.slice(0,12),uniqueFrames:stages,canonicalPhases:PHASE_COUNTS},null,2));
assert.deepEqual(unsafe,[]);
