import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const src=fs.readFileSync(new URL("../js/player-frame-runtime.bundle.js",import.meta.url),"utf8");
const scope={window:{},console};vm.createContext(scope);
vm.runInContext(src.replace("window.CCGDungeonPlayerFrameArt=createPlayerFrameRuntime();","window.r491={actorState,renderFrame};"),scope);
let count=0;
for(const x of [-1,0,1])for(const y of [-1,0,1])if(x||y)for(const gun of ["pulse","spread","fire","shock","pierce","repeater"]){
 const p={dir:{x,y},firearmUnlocked:true,weapon:{id:gun,evolutionTier:6},mana:1};
 const s=scope.window.r491.actorState(p,{state:"fire",frame:1},0,false);
 const f=scope.window.r491.renderFrame(s),angle=f.anchors.muzzle.angle,want=Math.atan2(y,x);
 assert.ok(Math.cos(angle-want)>.999999,`${gun} ${x},${y} ${angle} expected ${want}`);
 assert.equal(f.clipped,0,`${gun} ${x},${y} clipped`);
 count++;
}
console.log("R491 exact firearm and muzzle direction",count,"cases passed");
