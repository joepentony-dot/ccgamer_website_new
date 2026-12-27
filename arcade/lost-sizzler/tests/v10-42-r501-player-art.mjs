import assert from "node:assert/strict";
import fs from "node:fs";

// Exercise the same CPU raster used by the browser, without changing its public API.
const source=fs.readFileSync(new URL("../js/player-frame-runtime.bundle.js",import.meta.url),"utf8");
const marker="window.CCGDungeonPlayerFrameArt=createPlayerFrameRuntime();";
assert.equal(source.split(marker).length,2);
const {renderFrame,MELEE,GUNS,DIRECTIONS,SLOTS,PHASE_COUNTS}=new Function("window",
  source.replace(marker,"window.art={renderFrame,MELEE,GUNS,DIRECTIONS,SLOTS,PHASE_COUNTS};")+";return window.art")({});
let count=0;
function draw(state){
  const frame=renderFrame(state);
  assert.equal(frame.clipped,0,frame.key);
  assert.equal(frame.pixels.length,64*64*4);
  for(const point of Object.values(frame.anchors))if(point){
    assert.ok(point.x>=0&&point.y>=0&&point.x<64&&point.y<64,frame.key);
    assert.equal(frame.pixels[(point.y*64+point.x)*4+3],255,frame.key);
  }
  count++;
  return frame;
}
const pixels=q=>Buffer.from(draw(q).pixels).toString("base64");
for(const slot of SLOTS){
  const single=new Set();
  for(let i=-1;i<=4;i++)single.add(pixels({dir:"south",outfit:{[slot]:i}}));
  assert.equal(single.size,6,slot+" must visibly change the portrait");
}
for(const dir of DIRECTIONS){
  const views=new Set();
  for(let i=-1;i<=4;i++){
    const outfit=Object.fromEntries(SLOTS.map(slot=>[slot,i]));
    views.add(pixels({dir,outfit}));
    const walk={dir,outfit,action:"move",torch:true};
    const stride=new Set();
    for(let phase=0;phase<8;phase++)stride.add(pixels({...walk,phase}));
    assert.ok(stride.size>=6,dir+" walking poses");
    assert.equal(pixels({...walk,phase:0,still:true}),pixels({...walk,phase:6,flame:2,still:true}));
  }
  assert.equal(views.size,6);
  for(const weapon of [...MELEE,...GUNS]){
    const gun=GUNS.includes(weapon),action=gun?"fire":"melee";
    for(const aim of dir==="north"||dir==="south"?[-1,0,1]:[0]){
      for(let phase=0;phase<PHASE_COUNTS[action];phase++){
        const base={dir,action,phase,aim,weapon,tier:6,refinement:3};
        const lit=draw({...base,torch:true,flame:phase%3,outfit:{head:4,body:4,hands:4}});
        const plain=draw(base);
        assert.equal(Boolean(lit.anchors.muzzle),gun);
        assert.ok(lit.anchors.flame);
        assert.equal(plain.anchors.flame,null);
        assert.deepEqual(plain.anchors.muzzle,lit.anchors.muzzle);
      }
    }
  }
}
console.log("R501 player frame, gear, movement, reduced motion, torch and muzzle checks passed",count);
