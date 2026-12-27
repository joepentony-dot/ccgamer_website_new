import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";
const here=path.dirname(fileURLToPath(import.meta.url)),repo=path.resolve(here,"../../../..");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".ogg":"audio/ogg",".mp3":"audio/mpeg"};
const sockets=new Set();
const server=http.createServer((req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname),file=path.resolve(repo,"."+(pathname.endsWith("/")?pathname+"index.html":pathname));
    if(!file.startsWith(repo+path.sep)){res.writeHead(403).end();return}
    fs.readFile(file,(error,data)=>{if(error){res.writeHead(404,{connection:"close"}).end();return}res.writeHead(200,{"content-type":mime[path.extname(file).toLowerCase()]||"application/octet-stream","cache-control":"no-store",connection:"close"}).end(data)});
  }catch(error){res.writeHead(500).end(String(error))}
});
server.on("connection",s=>{sockets.add(s);s.on("close",()=>sockets.delete(s))});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:["--disable-dev-shm-usage","--disable-background-networking","--autoplay-policy=no-user-gesture-required"]});


// Actual authored alternate route and torch pickup, then the real wind
// trigger and replacement pickup. Only elapsed torch time is controlled.
try{
 for(const viewport of [{width:390,height:844},{width:320,height:568}]){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
  await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
  const tap=async l=>{await l.scrollIntoViewIfNeeded();await l.tap()};
  const mission=page.locator("#mission-text");
  const status=()=>page.evaluate(()=>({torch:p1.torchMs,active:host.items.find(i=>i.id===host.trainingFixture.itemIds[0]).active,extinguished:host.spiderNest.extinguishedPlayers.includes("P1"),collected:host.trainingFixture.collectedIds.length,complete:host.trainingFixture.complete,score,gold:run.gold}));
  let dashWindow;
  const walk=async(target,allowWind=false)=>{
    for(let i=0;i<70;i++){
      const move=await page.evaluate(({target,allowWind})=>{
        const f=host.trainingFixture,wind=host.spiderNest.corridorCells,goal=target==="wind"?wind[0]:target==="detour"?{x:f.spawn.x-1,y:f.spawn.y+1}:f.goal,start={x:p1.x,y:p1.y},dirs=[[1,0,"ArrowRight"],[-1,0,"ArrowLeft"],[0,1,"ArrowDown"],[0,-1,"ArrowUp"]],q=[{...start,key:null}],seen=new Set([start.x+","+start.y]);
        const cells=new Set(wind.map(c=>c.x+","+c.y));while(q.length){const p=q.shift();if(p.x===goal.x&&p.y===goal.y)return {key:p.key,start};
          for(const [dx,dy,key] of dirs){const x=p.x+dx,y=p.y+dy,k=x+","+y;if(seen.has(k)||!r417PlayerWalkable(world.map,x,y,host)||(!allowWind&&cells.has(k)))continue;seen.add(k);q.push({x,y,key:p.key||key})}}
        return null;
      },{target,allowWind});assert.ok(move,"legal route to "+target);if(!move.key)return;
      // The planner advances one cell. Repeating a direction inside the
      // actual dash window can jump past the detour and into the wind.
      await page.keyboard.press(move.key,{delay:45});
      await page.waitForTimeout(dashWindow+10);
      if(await page.evaluate(()=>mode!=="playing"))return;
    }assert.fail("route exceeded bound: "+target)
  };
  try{
   await page.goto(origin+"/arcade/c64-dungeon-carnage/",{waitUntil:"domcontentloaded"});
   await page.waitForFunction(()=>document.body.dataset.releaseReady==="true",null,{timeout:90000});
   await page.evaluate(()=>{r491CourseRetryIndex=6});await tap(page.locator("#tutorial-zone-btn"));await page.waitForSelector("#r491-training-dialogue");assert.match(await page.locator("#r491-training-dialogue").innerText(),/Lesson 7 of 21/);
   await tap(page.getByRole("button",{name:"Begin practice",exact:true}));await page.waitForFunction(()=>mode==="playing"&&run.trainingChamber==="wind-basics");
   dashWindow=await page.evaluate(()=>{
     window.addEventListener("ccg:direction-double-tap-dash",()=>{throw Error("Unexpected dash on walking route")});
     return DOUBLE_TAP_DASH_MS;
   });
   assert.ok(Number.isFinite(dashWindow)&&dashWindow>0);
   const before=await status();assert.equal(before.active,true);assert.ok(before.torch>0);
   // An authentic route around the draught lets a learner approach from its
   // far side. The required fresh torch must not be spent on this early visit.
   await walk("detour",false);assert.equal((await status()).extinguished,false,"detour is outside the draught");await walk("goal",false);await page.waitForTimeout(600);
   let early=await status();assert.equal(early.extinguished,false,"alternate route avoided the wind");
   if(!early.active){
     // On the original runtime, continue the real route to prove the trap:
     // the only fresh torch has vanished and the draught extinguishes it too.
     await walk("wind",true);await page.waitForFunction(()=>host.spiderNest.extinguishedPlayers.includes("P1"));
     const stranded=await status();assert.equal(stranded.torch,0);assert.equal(stranded.active,false);assert.equal(stranded.complete,false);
     assert.fail("early replacement torch was consumed, then the wind made the lesson impossible: "+JSON.stringify(stranded));
   }
   assert.equal(early.collected,0);assert.equal(early.score,before.score);assert.equal(early.gold,before.gold);
   await page.evaluate(()=>onCollectRequest({itemId:host.trainingFixture.itemIds[0],collector:p1.id}));
   assert.equal((await status()).active,true,"host collection owner must also reject the premature pickup");
   assert.equal((await status()).collected,0);
   assert.match(await mission.innerText(),/0\/2.*Enter the wind/i);
   // Simulate a learner taking almost all the normal torch duration before
   // attempting the lesson; actual simulation ticks must not burn away
   // the sole demonstration flame before the real wind trigger.
   await page.evaluate(()=>{p1.torchMs=1});await page.waitForTimeout(450);
   assert.ok((await status()).torch>0,"initial practice flame remains lit until real wind event");
   await walk("wind",true);await page.waitForFunction(()=>host.spiderNest.extinguishedPlayers.includes("P1")&&p1.torchMs===0);
   const midway=await status();assert.equal(midway.active,true);assert.equal(midway.collected,0);
   assert.match(await mission.innerText(),/1\/2.*Collect the fresh torch/i);
   await walk("goal",true);await page.waitForFunction(()=>mode==="questdialogue"&&run.trainingChamber==="memory-basics"&&r491Course.index===7,null,{timeout:20000});
   // Fresh real campaign must not inherit the demonstration protection.
   await page.evaluate(()=>quitToMenu());await tap(page.locator("#solo-btn"));await page.waitForFunction(()=>mode==="playing"&&!run.tutorialSandbox);
   await page.evaluate(()=>{p1.torchMs=1});await page.waitForFunction(()=>p1.torchMs===0,null,{timeout:3000});
   assert.doesNotMatch(await mission.innerText(),/WIND PRACTICE/);
   assert.deepEqual(errors,[]);console.log("WIND actual bypass protection, flame expiry isolation, real extinguish and relight, automatic Lesson 8 PASS",viewport);
  }finally{await context.close()}
 }
}finally{await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
