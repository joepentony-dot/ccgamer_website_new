import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";
const path=new URL("./browser/v10-42-mobile-first-run-tutorial-controls.mjs",import.meta.url);
const source=fs.readFileSync(path,"utf8");
const code=source.slice(source.indexOf("function observeTutorialPaint("),source.indexOf("\ntry{\n  const context=await browser.newContext"));
assert.ok(code.startsWith("function observeTutorialPaint"));
const width=192,height=192;
function pixels(buckets){
  const data=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    let k=(Math.floor(x/4)+Math.floor(y/4))%buckets;
    const i=(y*width+x)*4;
    data[i]=(k%16)*16;data[i+1]=Math.floor(k/16)*16;data[i+3]=255;
  }
  return data;
}
async function simulate(frames,{budget=100,raf=true}={}){
  let clock=0,frame=0,id=0;
  const queue=new Map(),history=[];
  const current=()=>frames[Math.min(frame,frames.length-1)];
  const schedule=(cb,due,type)=>{const k=++id;queue.set(k,{cb,due,type});return k;};
  const canvas={width,height,getContext:()=>({getImageData:()=>{if(current().throws)throw Error("fixture canvas failure");return {data:pixels(current().buckets)};}})};
  const sandbox={
    document:{getElementById:n=>n==="game"?canvas:(current().dialogue?{}:null)},
    window:{get __ccgDungeonCamera(){return {zoom:1.6,viewportWidth:current().stale?width-1:width,viewportHeight:height}}},
    world:{r413Training:true,startRoomId:"start",r491BriefingRoomId:"safe",rooms:{get start(){return {theme:current().theme??"IRON_KEEP"}}}},
    W:{roomAt:()=>current().wrongZone?"objective":"safe"}, p1:{x:1,y:1}, host:{trainingFixture:{roomId:"objective"}},
    get mode(){return current().mode??"playing";},
    run:{tutorialSandbox:true},
    performance:{now:()=>clock},
    requestAnimationFrame:cb=>raf?schedule(cb,clock+16,"raf"):++id,
    cancelAnimationFrame:k=>queue.delete(k),
    setTimeout:(cb,ms)=>schedule(cb,clock+ms,"timer"),clearTimeout:k=>queue.delete(k),
  };
  const ctx=vm.createContext(sandbox);
  const promise=vm.runInContext(code+"\nobserveTutorialPaint("+budget+")",ctx);
  let settled,failed;
  promise.then(result=>{settled=result},error=>{failed=error});
  for(let n=0;n<30&&!settled&&!failed;n++){
    await Promise.resolve();
    if(settled||failed)break;
    const next=[...queue.entries()].sort((a,b)=>a[1].due-b[1].due)[0];
    if(!next)break;
    const [key,event]=next;queue.delete(key);clock=event.due;
    if(event.type==="raf")frame++;
    history.push([event.type,clock,frame]);
    event.cb(clock);
  }
  await Promise.resolve();
  if(failed)throw failed;
  assert.ok(settled,"observer must settle within bounded virtual time");
  assert.equal(queue.size,0,"observer must clean up scheduled work");
  return JSON.parse(JSON.stringify(settled));
}
const rich={buckets:12},flat={buckets:1},seven={buckets:7};
test("initial blank resize then two genuinely painted frames passes; original immediate assertion would fail",async()=>{
  const r=await simulate([flat,rich,rich]);
  assert.equal(r.initialColourBuckets,1);assert.equal(r.paintStable,true);assert.equal(r.colourBuckets,12);assert.equal(r.consecutive,2);assert.equal(r.elapsedMs,32);
});
test("persistent flat field fails by deadline",async()=>{const r=await simulate([flat]);assert.equal(r.paintStable,false);assert.equal(r.paintReason,"deadline");assert.equal(r.colourBuckets,1);assert.equal(r.elapsedMs,100)});
test("exactly seven colour buckets cannot pass",async()=>{const r=await simulate([seven]);assert.equal(r.paintStable,false);assert.equal(r.colourBuckets,7)});
test("single colourful frame and flickering cannot pass",async()=>{const r=await simulate([flat,rich,flat,rich,flat,rich,flat]);assert.equal(r.paintStable,false);assert.equal(r.consecutive,0)});
test("stale camera cannot pass even with real pixels",async()=>{const r=await simulate([{...rich,stale:true}]);assert.equal(r.paintStable,false);assert.equal(r.cameraCanvasMatch,false)});
test("stale camera convergence requires two matching painted frames",async()=>{const r=await simulate([{...rich,stale:true},{...rich,stale:true},rich,rich]);assert.equal(r.paintStable,true);assert.equal(r.elapsedMs,48)});
test("invalid safe zone fails instead of waiting for unrelated room",async()=>{const r=await simulate([flat,{...rich,wrongZone:true},rich]);assert.equal(r.paintReason,"invalid-practice");assert.equal(r.paintStable,false);assert.equal(r.tutorialZone,false)});
test("retired blue-screen theme remains rejected",async()=>{const r=await simulate([{...rich,theme:"TRAINING_ARCHIVE"}]);assert.equal(r.paintReason,"invalid-practice");assert.equal(r.paintStable,false)});
test("practice mode ending before second frame is rejected",async()=>{const r=await simulate([flat,rich,{...rich,mode:"menu"}]);assert.equal(r.paintReason,"invalid-practice");assert.equal(r.paintStable,false)});
test("missing requestAnimationFrame still expires",async()=>{const r=await simulate([flat],{raf:false});assert.equal(r.paintReason,"deadline");assert.equal(r.elapsedMs,100)});
test("canvas read failure rejects rather than being swallowed",async()=>{await assert.rejects(simulate([flat,{...rich,throws:true}]),/fixture canvas failure/)});
