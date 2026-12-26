import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(here,"../../../..");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",".ogg":"audio/ogg",".mp3":"audio/mpeg"};
const sockets=new Set();
const server=http.createServer((req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,"http://local").pathname),relative=pathname.endsWith("/")?`${pathname}index.html`:pathname,file=path.resolve(repo,`.${relative}`);if(!file.startsWith(`${repo}${path.sep}`)&&file!==repo){res.writeHead(403).end("forbidden");return}fs.readFile(file,(error,data)=>{if(error){res.writeHead(404,{connection:"close"}).end("not found");return}res.writeHead(200,{"content-type":mime[path.extname(file).toLowerCase()]||"application/octet-stream","cache-control":"no-store",connection:"close"});res.end(data)})}catch(error){res.writeHead(500,{connection:"close"}).end(String(error))}});
server.on("connection",socket=>{sockets.add(socket);socket.on("close",()=>sockets.delete(socket))});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage","--disable-background-networking","--autoplay-policy=no-user-gesture-required"]});

// R296: targeted real-browser performance evidence, not a machine-specific FPS gate.
// Same fixed seed and device viewport for both floors; record actual room density
// and adaptive quality so slower CI hardware is not mistaken for a regression.
const samples=[];
try{
 for(const [device,opts,order] of [
  ["desktop",{viewport:{width:1600,height:900},reducedMotion:"no-preference"},[1,2]],
  ["mobile",{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:"reduce"},[2,1]]
 ]){
  const context=await browser.newContext(opts);
  try{
   await context.route("https://*.supabase.co/**",route=>route.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
   await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
   const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e?.stack||e)));
   await page.goto(origin+"/arcade/lost-sizzler/?r296-floor-profile=1",{waitUntil:"domcontentloaded"});
   await page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&Boolean(window.CCGLostSizzlerV142Bootstrap?.ready),null,{timeout:90000});
   await page.locator("#solo-btn").click({noWaitAfter:true});
   await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&mode==="playing"&&document.body.dataset.tutorialActive!=="true",null,{timeout:20000});
   const seed="ccg-premium-visual-baseline-2026-10-09";
   assert.equal(await page.evaluate(seed=>Boolean(beginRun({seed})),seed),true);
   for(const floor of order){
    await page.evaluate(floor=>{
     run.floor=floor;run.deepest=Math.max(Number(run.deepest||1),floor);run.floorComplete=false;run.modifier=PGR.chooseFloorModifier(run);
     startWorld(PGR.floorSeed(run),false,true,false);mode="playing";setRunPresentation(true);
     p1.maxHealth=Math.max(5000,Number(p1.maxHealth||0));p1.health=p1.maxHealth;
    },floor);
    await page.waitForFunction(()=>lostSizzlerPixelAssets.premiumThresholdFlagstones?.complete&&lostSizzlerPixelAssets.premiumThresholdFlagstones.naturalWidth===168&&lostSizzlerPixelAssets.hazardCrossbowR286?.complete&&lostSizzlerPixelAssets.hazardCrossbowR286.naturalWidth===16,null,{timeout:20000});
    for(const location of ["entry","hazard"]){
     const result=await page.evaluate(async({location,floor})=>{
      const hazard=location==="hazard"?(host.hazardRooms||[]).find(h=>h.type==="arrows")||(host.hazardRooms||[])[0]:null;
      if(location==="hazard"&&!hazard)return null;
      const percentile=(a,p)=>{const b=a.slice().sort((x,y)=>x-y);return Number(b[Math.floor((b.length-1)*p)].toFixed(3))};
      const metrics=a=>({count:a.length,p50:percentile(a,.5),p95:percentile(a,.95),max:percentile(a,1)});
      const move=q=>{Object.assign(p1,{x:q.x,y:q.y,rx:q.x,ry:q.y});cameras.clear()};
      if(hazard){
       const end=hazard.cells.find(c=>!hazard.cells.some(o=>o.y===c.y&&o.x===c.x-1));
       const target=[end,...hazard.cells].find(c=>c&&W.walkable(world.map,c.x,c.y,host)&&!host.enemies.some(e=>e.alive&&e.x===c.x&&e.y===c.y));
       if(!target)return null;move(target);
      }else move(world.start);
      const position={x:p1.x,y:p1.y},seed=String(PGR.floorSeed(run)),viewport={x:0,y:0,w:canvas.width,h:canvas.height};
      const frames=[];
      await new Promise(resolve=>{let previous=null;const frame=t=>{if(previous!==null)frames.push(t-previous);previous=t;if(frames.length<30)requestAnimationFrame(frame);else resolve()};requestAnimationFrame(frame)});
      const adaptiveQuality=dungeonRenderQuality(),oldQuality=dungeonRenderPerformance.quality,oldElapsed=host.floorElapsed;
      const cameraEntries=Array.from(cameras,([k,v])=>[k,{...v}]),oldCam=cam,oldView=view,oldFocus=focus;
      const priorDraw=ctx.drawImage,ownDraw=Object.hasOwn(ctx,"drawImage"),priorFill=ctx.fillRect,ownFill=Object.hasOwn(ctx,"fillRect");
      let launchers=0,bitmaps=0,fills=0,activeCell=null;
      const measured=[];
      try{
       move(position);dungeonRenderPerformance.quality="rich";
       if(hazard){
        activeCell=hazard.cells.find(c=>visibleTo(p1,c.x,c.y))||null;
        // A real directional bolt can occupy a cell for less than 50 ms.
        // Sample the same generated cell at integer milliseconds; do not
        // mistake a missed sampling window for an inactive mechanism.
        if(activeCell)for(let t=0;t<=24000;t+=1)if(SYS.hazardCellState(hazard,activeCell.x,activeCell.y,t).active){host.floorElapsed=t;break}
       }
       renderView(p1,viewport);renderView(p1,viewport);
       // Timings run without instrumentation. Count draw submissions separately.
       for(let n=0;n<9;n++){const start=performance.now();renderView(p1,viewport);measured.push(performance.now()-start)}
       ctx.drawImage=function(image,...args){bitmaps++;if(image===lostSizzlerPixelAssets.hazardCrossbowR286)launchers++;return priorDraw.call(this,image,...args)};
       ctx.fillRect=function(...args){fills++;return priorFill.apply(this,args)};
       renderView(p1,viewport);
       const pixel=canvas.toDataURL("image/png");
       return {floor,location,seed,position,viewport:{width:innerWidth,height:innerHeight},canvas:{width:canvas.width,height:canvas.height},zoom:window.__ccgDungeonCamera?.zoom,
        reducedMotion:dungeonReducedMotion(),adaptiveQuality,rafIntervalsMs:metrics(frames),richCpuSubmissionMs:metrics(measured),
        submissions:{launchers,bitmaps,fills},hazard:hazard?{type:hazard.type,cells:hazard.cells.length,roomId:hazard.roomId,active:Boolean(activeCell&&SYS.hazardCellState(hazard,activeCell.x,activeCell.y,host.floorElapsed).active)}:null,
        generated:{rooms:world.rooms.length,decor:world.decor.length,wallLights:world.wallLights.length},pixel};
      }finally{
       dungeonRenderPerformance.quality=oldQuality;host.floorElapsed=oldElapsed;cam=oldCam;view=oldView;focus=oldFocus;cameras.clear();for(const [k,v] of cameraEntries)cameras.set(k,v);
       if(ownDraw)ctx.drawImage=priorDraw;else delete ctx.drawImage;if(ownFill)ctx.fillRect=priorFill;else delete ctx.fillRect;
      }
     },{location,floor});
     assert.ok(result,device+" floor "+floor+" must provide a generated "+location+" location");
     const {pixel,...sample}=result;
     assert.equal(sample.floor,floor);assert.equal(sample.seed,seed+"-F"+floor);
     assert.equal(sample.rafIntervalsMs.count,30);assert.equal(sample.richCpuSubmissionMs.count,9);
     assert.ok(Number.isFinite(sample.rafIntervalsMs.p95)&&sample.rafIntervalsMs.p50>0&&Number.isFinite(sample.richCpuSubmissionMs.p95));
     assert.ok(sample.submissions.bitmaps>0&&sample.submissions.fills>0&&pixel.startsWith("data:image/png;base64,"));
     if(location==="hazard")assert.ok(sample.hazard.cells>0&&sample.hazard.active,"profile active real generated hazard");
     samples.push({device,...sample});
     if(process.env.CCG_DUNGEON_VISUAL_BASELINE_DIR){const dir=path.resolve(process.env.CCG_DUNGEON_VISUAL_BASELINE_DIR);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,"r296-"+device+"-floor-"+floor+"-"+location+".png"),Buffer.from(pixel.split(",")[1],"base64"))}
    }
   }
   assert.deepEqual(errors,[],device+" browser errors");
  }finally{await context.close()}
 }
 assert.equal(samples.length,8);
 const report={sourceHead:process.env.GITHUB_SHA||"local-working-copy",notes:"RAF intervals include actual browser/game workload; synchronous Canvas submission timings are CPU-only, not GPU or guaranteed player FPS. Compare within the same device and location; actual generated room sizes vary.",samples};
 console.log("R296 floor 1/2 browser profile "+JSON.stringify(report));
 if(process.env.CCG_DUNGEON_VISUAL_BASELINE_DIR)fs.writeFileSync(path.join(path.resolve(process.env.CCG_DUNGEON_VISUAL_BASELINE_DIR),"r296-floor-profile.json"),JSON.stringify(report,null,2));
}finally{await browser.close().catch(()=>{});for(const socket of sockets)socket.destroy();await new Promise(resolve=>server.close(()=>resolve()))}
