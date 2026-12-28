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


// Actual authored blade corridor, real movement and hazard damage, explicit retry
// and safe completion. The test never sets health, objective or completion flags.
try{
 for(const viewport of [{width:390,height:844},{width:320,height:568}]){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
  await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
  const tap=async l=>{await l.scrollIntoViewIfNeeded();await l.tap()};
  const mission=page.locator("#mission-text"),pause=page.locator("#pause"),restart=pause.locator("#training-restart-btn");
  const begin=async()=>{await page.waitForSelector("#r491-training-dialogue");assert.match(await page.locator("#r491-training-dialogue").innerText(),/Lesson 4 of 21/);await tap(page.getByRole("button",{name:"Begin practice",exact:true}));await page.waitForFunction(()=>mode==="playing"&&run.trainingChamber==="trap-basics")};
  const walk=async(target,allowHazard=false)=>{
    for(let i=0;i<50;i++){
      const move=await page.evaluate(({target,allowHazard})=>{
        const f=host.trainingFixture,h=host.hazardRooms.find(q=>q.id===f.hazardId),goal=typeof target==="object"?target:target==="approach"?{x:f.crossing.x-1,y:f.crossing.y}:f[target],start={x:p1.x,y:p1.y},dirs=[[1,0,"ArrowRight"],[-1,0,"ArrowLeft"],[0,1,"ArrowDown"],[0,-1,"ArrowUp"]],q=[{...start,key:null}],seen=new Set([start.x+","+start.y]);
        const cells=new Set(h.cells.map(c=>c.x+","+c.y));while(q.length){const p=q.shift();if(p.x===goal.x&&p.y===goal.y)return{key:p.key,start};
          for(const [dx,dy,key] of dirs){const x=p.x+dx,y=p.y+dy,k=x+","+y;if(seen.has(k)||!r417PlayerWalkable(world.map,x,y,host)||(!allowHazard&&cells.has(k)))continue;seen.add(k);q.push({x,y,key:p.key||key})}}
        return null;
      },{target,allowHazard});assert.ok(move,"authored route reachable by legal movement: "+target);if(!move.key)return;
      // A short trusted key pulse is deliberate: holding a direction while a
      // throttled phone polls browser state can move a second time onto a blade.
      await page.keyboard.press(move.key,{delay:45});
      // 45 + 145 ms was inside the real 280 ms double-tap dash window.
      // Walk deliberately and let the installed gesture interval expire.
      await page.waitForFunction(()=>mode!=="playing"||performance.now()-(directionalTapState.get(p1)?.at||0)>DOUBLE_TAP_DASH_MS,null,{timeout:3000});
      assert.equal(await page.evaluate(()=>window.__r495RouteDashes),0,"the approach and crossing must use ordinary movement");
      if(await page.evaluate(()=>mode!=="playing"))return;
    }assert.fail("route exceeded movement bound: "+target)
  };
  // Choose a fresh safe window for the bank immediately ahead.
  const clearWindow=(index=0)=>page.waitForFunction(index=>{
    const f=host.trainingFixture,h=host.hazardRooms.find(q=>q.id===f.hazardId),elapsed=Number(host.floorElapsed??run.elapsed??0);
    const t=Math.max(0,elapsed+Number(h.phase||0)),within=t%h.period,q=f.crossings[index],state=SYS.hazardCellState(h,q.x,q.y,elapsed);
    return !state.warning&&!state.active&&state.group!==index%2&&within<850;
  },index,{timeout:15000});
  try{
   await page.goto(origin+"/arcade/c64-dungeon-carnage/",{waitUntil:"domcontentloaded"});
   await page.waitForFunction(()=>document.body.dataset.releaseReady==="true",null,{timeout:90000});
   await page.evaluate(()=>{r491CourseRetryIndex=3});await tap(page.locator("#tutorial-zone-btn"));await begin();
   await page.evaluate(()=>{window.__r495RouteDashes=0;window.addEventListener("ccg:direction-double-tap-dash",()=>window.__r495RouteDashes++)});
   const before=await page.evaluate(()=>({health:p1.health,score,gold:run.gold}));
   await walk("approach");await clearWindow();await walk("crossing",true);
   await page.waitForFunction(()=>host.trainingFixture.crossed===true,null,{timeout:5000});
   await page.waitForFunction(()=>host.trainingFixture.failed&&p1.health<p1.maxHealth,null,{timeout:15000});
   // The old runtime leaves the already-failed trainee walking indefinitely.
   await page.waitForFunction(()=>mode==="paused"&&!UI.pause.classList.contains("hidden"),null,{timeout:3500});
   assert.match(await pause.locator("h2").innerText(),/Practice failed/i);
   assert.match(await pause.locator(".panel > p").first().innerText(),/Restart Practice/i);
   await page.waitForFunction(()=>document.activeElement?.id==="training-restart-btn",null,{timeout:3500});
   assert.equal(await restart.isEnabled(),true);assert.equal(await restart.isVisible(),true);
   assert.equal(await page.evaluate(()=>r491Course.index),3);await tap(restart);await begin();
   const restarted=await page.evaluate(()=>({health:p1.health,score,gold:run.gold,failed:host.trainingFixture.failed,crossed:host.trainingFixture.crossed,index:r491Course.index}));
   assert.deepEqual(restarted,{...before,failed:false,crossed:false,index:3});
   assert.match(await mission.innerText(),/0\/4/);
   await walk("approach");assert.equal(await page.evaluate(()=>host.trainingFixture.crossed),false,"approach must not cross the blade");
   await clearWindow();await page.waitForFunction(()=>UI.mission.textContent.includes("Cross: CLEAR"),null,{timeout:1000});assert.match(await mission.innerText(),/0\/4.*Cross: CLEAR/i);
   const banks=await page.evaluate(()=>host.trainingFixture.crossings);
   assert.equal(banks.length,3);
   for(const [index,q] of banks.entries()){
     if(index){await walk({x:q.x-1,y:q.y});await clearWindow(index)}
     await walk(q,true);
     await page.waitForFunction(n=>host.trainingFixture.banksCleared===n,index+1,{timeout:3000});
     assert.match(await mission.innerText(),new RegExp((index+1)+"/4"));
     if(index===2)assert.match(await mission.innerText(),/Reach the torch/i);
     await walk({x:q.x+1,y:q.y});
     assert.equal(await page.evaluate(()=>p1.health===p1.maxHealth),true);
   }
   await walk("goal");await page.waitForFunction(()=>mode==="questdialogue"&&run.trainingChamber==="crossbow-basics"&&r491Course.index===4,null,{timeout:20000});
   // Genuine next chapter: same progress semantics, first crossing not assumed.
   await tap(page.getByRole("button",{name:"Begin practice",exact:true}));await page.waitForFunction(()=>mode==="playing"&&run.trainingChamber==="crossbow-basics");
   assert.match(await mission.innerText(),/CROSSBOW PRACTICE.*0\/3.*Cross/i);
   // Enter the boulder lesson through the actual tutorial menu and take a hit.
   await page.evaluate(async()=>{await quitToMenu();r491CourseRetryIndex=5});
   await tap(page.locator("#tutorial-zone-btn"));
   const startBoulder=async()=>{
     await page.waitForFunction(()=>mode==="questdialogue"&&run.trainingChamber==="boulder-basics"&&r491Course.index===5);
     assert.match(await page.locator("#r491-training-dialogue").innerText(),/Lesson 6 of 21/);
     await tap(page.getByRole("button",{name:"Begin practice",exact:true}));
     await page.waitForFunction(()=>mode==="playing");
     return page.evaluate(()=>({health:p1.health,score,gold:run.gold,index:r491Course.index,triggered:host.boulderTrap.triggered,failed:host.trainingFixture.failed,complete:host.trainingFixture.complete}));
   };
   const approach=async()=>{
     const start=await page.evaluate(()=>({x:p1.x,y:p1.y,row:world.edges[0].path[0].y,endX:host.trainingFixture.spawn.x}));
     const step=async key=>{
       await page.keyboard.press(key,{delay:55});
       await page.waitForFunction(()=>performance.now()-(directionalTapState.get(p1)?.at||0)>DOUBLE_TAP_DASH_MS,null,{timeout:3000});
     };
     await step("ArrowRight");
     for(let i=0;i<Math.abs(start.y-start.row);i++)await step(start.y>start.row?"ArrowUp":"ArrowDown");
     for(let x=start.x+1;x<start.endX;x++)await step("ArrowRight");
     await page.waitForFunction(()=>host.boulderTrap.triggered,null,{timeout:3500});
   };
   const clean=await startBoulder();
   assert.ok(!clean.triggered&&!clean.failed&&!clean.complete);
   await approach();
   await page.waitForFunction(()=>mode==="paused"&&host.trainingFixture.failed&&p1.health<p1.maxHealth,null,{timeout:12000});
   assert.match(await pause.locator(".panel > p").first().innerText(),/Continue/);
   await tap(pause.locator("#resume-btn"));
   assert.deepEqual(await startBoulder(),clean,"Continue must replay lesson 6 with full health and a new boulder");
   await approach();
   await page.keyboard.press("ArrowDown",{delay:55});
   await page.waitForFunction(()=>mode==="questdialogue"&&run.trainingChamber==="wind-basics"&&r491Course.index===6,null,{timeout:20000});
   console.log("R503 three blade banks, boulder failure, Continue, safe retry and Lesson 7 PASS",viewport);
   await page.evaluate(()=>quitToMenu());await tap(page.locator("#solo-btn"));
   await page.waitForFunction(()=>mode==="playing"&&!run.tutorialSandbox);
   // No generic or stale training failure copy leaks into a campaign pause.
   await page.keyboard.press("Escape");await page.waitForFunction(()=>mode==="paused");
   assert.equal(await pause.locator("h2").innerText(),"Paused");
   assert.doesNotMatch(await pause.locator(".panel > p").first().innerText(),/Restart Practice/);
   assert.equal(await restart.isVisible(),false);
   assert.deepEqual(errors,[]);console.log("HAZARD real movement, damage, clear retry, progress, Lesson 5 and campaign isolation PASS",viewport);
  }finally{await context.close()}
 }
}finally{await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
