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


// Native lesson, trusted mobile/keyboard/inventory controls. Repositioning
// for the later bridge mechanism is assisted; the real bridge and loot owners
// perform every completion step.
try{
 for(const viewport of [{width:390,height:844},{width:320,height:568}]){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
  await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
  const tap=async l=>{await l.scrollIntoViewIfNeeded();await l.tap()};
  const mission=page.locator("#mission-text"),potion=()=>page.evaluate(()=>PGR.inventoryKindCount(p1,"potion"));
  const quick=page.locator('#v104-touch-controls [data-action="potion"]');
  try{
   await page.goto(origin+"/arcade/c64-dungeon-carnage/",{waitUntil:"domcontentloaded"});
   await page.waitForFunction(()=>document.body.dataset.releaseReady==="true",null,{timeout:90000});
   await page.evaluate(()=>{r491CourseRetryIndex=9});await tap(page.locator("#tutorial-zone-btn"));
   await page.waitForSelector("#r491-training-dialogue");assert.match(await page.locator("#r491-training-dialogue").innerText(),/Lesson 10 of 21/);
   await tap(page.getByRole("button",{name:"Begin practice",exact:true}));await page.waitForFunction(()=>mode==="playing"&&run.trainingChamber==="bridge-basics");
   assert.equal(await potion(),1);
   await tap(quick);await page.waitForTimeout(300);
   if(await potion()===0){
    const result=await page.evaluate(()=>{const b=host.weightBridge,f=host.trainingFixture;p1.x=p1.rx=b.bridgeTiles[0].x;p1.y=p1.ry=b.bridgeTiles[0].y;weightBridgeBlocks(p1,p1.x,p1.y);p1.x=p1.rx=f.landing.x;p1.y=p1.ry=f.landing.y;triggerWeightBridge(p1);sync();return {stolen:b.stolenItems.length,crossed:b.crossed,complete:f.complete,mission:UI.mission.textContent}});
    assert.equal(result.crossed,true);assert.equal(result.stolen,0);
    assert.fail("mobile potion action consumed only stash before crossing: "+JSON.stringify(result));
   }
   await page.keyboard.press("KeyE");assert.equal(await potion(),1,"keyboard heal cannot spend the required potion");
   assert.match(await mission.innerText(),/0\/5.*Drop.*potion/i);
   await tap(page.locator('#v104-touch-controls [data-action="inventory"]'));await page.waitForFunction(()=>mode==="inventory");
   const ix=await page.evaluate(()=>PGR.firstInventory(p1,"potion"));
   const drop=page.locator('#inventory-list [data-drop="'+ix+'"]'),use=page.locator('#inventory-list [data-use="'+ix+'"]');
   assert.equal(await use.isDisabled(),true);assert.ok(await drop.evaluate(e=>e.classList.contains("r493-practice-action")));
   await page.evaluate(ix=>useInventorySlot(p1,ix),ix);assert.equal(await potion(),1,"direct inventory owner also guards potion");
   const coach=page.locator(".r497-bridge-coach");
   assert.match(await coach.locator('[role="status"]').innerText(),/0\/5/);
   assert.match(await coach.locator('[aria-current="step"]').innerText(),/Drop.*potion/i);
   const geom=await coach.evaluate(el=>{const r=el.getBoundingClientRect();return{width:innerWidth,left:r.left,right:r.right,scroll:el.scrollWidth,client:el.clientWidth,bottom:r.bottom,loadoutTop:document.getElementById("inventory-loadout").getBoundingClientRect().top}});
   assert.ok(geom.left>=-1&&geom.right<=geom.width+1&&geom.scroll<=geom.client+1&&geom.bottom<=geom.loadoutTop+1,JSON.stringify(geom));
   await tap(drop);assert.equal(await potion(),0);assert.match(await coach.locator('[role="status"]').innerText(),/1\/5/);assert.match(await coach.locator('[aria-current="step"]').innerText(),/Cross/i);
   await tap(page.locator("#inventory-close-top"));await page.waitForFunction(()=>mode==="playing");
   const crossed=await page.evaluate(()=>{const b=host.weightBridge,f=host.trainingFixture;for(const t of b.bridgeTiles){if(weightBridgeBlocks(p1,t.x,t.y))throw Error("bridge blocked");p1.x=p1.rx=t.x;p1.y=p1.ry=t.y;triggerWeightBridge(p1)}p1.x=p1.rx=f.landing.x;p1.y=p1.ry=f.landing.y;triggerWeightBridge(p1);sync();return {crossed:b.crossed,stolen:b.stolenItems.length}});
   assert.deepEqual(crossed,{crossed:true,stolen:1});assert.match(await mission.innerText(),/2\/5.*Shoot/i);
   await page.evaluate(()=>{const b=host.weightBridge,s=host.switches.find(s=>s.id===b.switchId);activateSwitch(s,p1,true);sync()});
   assert.match(await mission.innerText(),/3\/5.*Thief/i);
   await page.evaluate(()=>{const b=host.weightBridge,t=host.enemies.find(e=>e.id===b.thiefId);for(let i=0;i<8&&t.alive;i++)damageEnemy(t,Math.max(1,t.hp),"physical",p1);sync()});
   await page.waitForFunction(()=>mode==="questdialogue"&&run.trainingChamber==="quest-basics"&&r491Course.index===10,null,{timeout:20000});
   await page.evaluate(()=>quitToMenu());await tap(page.locator("#solo-btn"));await page.waitForFunction(()=>mode==="playing"&&!run.tutorialSandbox);
   await page.evaluate(()=>{PGR.inventoryAdd(p1,{kind:"potion",name:"Restoration Potion",qty:1});p1.health=Math.max(1,p1.maxHealth-3)});
   const initial=await potion();await tap(quick);await page.waitForFunction(n=>PGR.inventoryKindCount(p1,"potion")===n-1,initial);
   assert.doesNotMatch(await mission.innerText(),/BRIDGE PRACTICE/);
   assert.deepEqual(errors,[]);console.log("BRIDGE trusted mobile potion, keyboard, inventory drop, assisted native crossing/recovery and campaign potion PASS",viewport);
  }finally{await context.close()}
 }
}finally{await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
