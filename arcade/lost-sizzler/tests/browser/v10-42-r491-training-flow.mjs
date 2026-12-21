// R490 full browser integration contract; run against the complete guarded successor.
// Local tests can optionally select a preinstalled native Chromium executable.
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

const context=await browser.newContext({viewport:{width:1280,height:800}});
const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
try{
 await page.goto(origin+"/arcade/lost-sizzler/",{waitUntil:"domcontentloaded"});
 await page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&Boolean(document.getElementById("training-combat-btn")),null,{timeout:90000});
 await page.click("#training-grounds-toggle");await page.click("#training-combat-btn");
 await page.waitForSelector("#r491-training-dialogue",{timeout:30000});
 const initial=await page.evaluate(()=>({mode,player:{x:p1.x,y:p1.y},enemy:{x:host.enemies[0].x,y:host.enemies[0].y},start:world.startRoomId,arena:host.trainingFixture.roomId,items:host.items.map(i=>i.kind),roster:host.enemies.map(e=>({id:e.id,kind:e.kind,x:e.x,y:e.y,alive:e.alive})),font:getComputedStyle(document.querySelector("#r491-training-dialogue p")).fontSize}));
 console.log("briefing "+JSON.stringify(initial));assert.equal(initial.mode,"questdialogue");assert.notEqual(initial.start,initial.arena);assert.ok(initial.items.includes("weapon"));assert.ok(parseFloat(initial.font)>=16);
 await page.waitForTimeout(700);assert.deepEqual(await page.evaluate(()=>({x:host.enemies[0].x,y:host.enemies[0].y})),initial.enemy);
 await page.click("#r491-training-dialogue button");
 await page.waitForFunction(()=>mode==="playing");
 assert.equal(await page.evaluate(()=>{updateCamping(p1,61000);return hazards.length}),0);
 // Use a real early movement input and measure the time to the authoritative tile change.
 await page.waitForTimeout(300);const t0=Date.now();await page.keyboard.down("ArrowRight");await page.waitForFunction(x=>p1.x>x,initial.player.x,{timeout:4000});await page.keyboard.up("ArrowRight");
 console.log("movement input to actual tile observed ms",Date.now()-t0);
 assert.equal(await page.evaluate(()=>host.enemies.length),1,"only authored scout");
 // Diagnostic assistance: interact with the real gameplay pickup and damage owners,
 // rather than marking lesson completion, to isolate automatic transition.
 await page.evaluate(()=>{const e=host.enemies.find(e=>e.id===host.trainingFixture.enemyId);damageEnemy(e,e.hp,"physical",p1);for(const item of host.items.filter(i=>host.trainingFixture.itemIds.includes(i.id))){if(!item.active)continue;if(applyItem(item,p1)!==false){item.active=false;noteTrainingPickup(run,host,item,p1)}}});
 if(await page.evaluate(()=>mode==="levelup"))await page.click("#level-up-later");
 await page.evaluate(()=>{fire1=0;executeAuthoritativeFire(p1,{x:1,y:0},"training-test");sync()});
 await page.waitForSelector("#r491-training-complete",{timeout:12000});
 await page.waitForFunction(()=>mode==="menu"&&!run,null,{timeout:10000});
 assert.ok((await page.locator("#menu-note").textContent()).includes("completed"));
 console.log("individual lesson completed and returned to menu");
 await page.click("#tutorial-zone-btn");await page.waitForSelector("#r491-training-dialogue",{timeout:15000});
 assert.equal(await page.evaluate(()=>r491Course?.index),0);
 await page.click("#r491-training-dialogue button");await page.evaluate(()=>{const e=host.enemies.find(e=>e.id===host.trainingFixture.enemyId);damageEnemy(e,e.hp,"physical",p1);for(const item of host.items.filter(i=>host.trainingFixture.itemIds.includes(i.id))){if(!item.active)continue;if(applyItem(item,p1)!==false){item.active=false;noteTrainingPickup(run,host,item,p1)}};host.trainingFixture.moved=true;});
 if(await page.evaluate(()=>mode==="levelup"))await page.click("#level-up-later");
 await page.evaluate(()=>{fire1=0;executeAuthoritativeFire(p1,{x:1,y:0},"training-test");sync()});
 await page.waitForFunction(()=>run?.trainingChamber==="equipment-basics"&&mode==="questdialogue",null,{timeout:15000});
 assert.equal(await page.evaluate(()=>r491Course?.index),1);
 console.log("sequential tutorial advanced automatically to lesson 2");
 // Native level modal: retain user audio preference for both choices.
 await page.click("#r491-training-dialogue button");
 await page.evaluate(()=>{p1.pendingLevels=1;p1.level=2;queueLevelChoice(p1)});
 await page.waitForSelector("#level-up:not(.hidden)");const enabled=await page.evaluate(()=>S.isEnabled());
 await page.click("#level-up-later");assert.equal(await page.evaluate(()=>S.isEnabled()),enabled);
 await page.evaluate(()=>{if(S.isEnabled())S.toggle();reopenPendingLevelChoice(p1)});
 await page.waitForSelector("#level-up:not(.hidden)");await page.click("#level-up-later");assert.equal(await page.evaluate(()=>S.isEnabled()),false);
 console.log("level-up dismissal preserves enabled and disabled sound preference");
 await page.evaluate(()=>quitToMenu());
 await page.click("#training-grounds-toggle").catch(()=>{});if(!await page.locator("#training-merchant-btn").isVisible())await page.click("#training-grounds-toggle");
 await page.click("#training-merchant-btn");await page.waitForSelector("#r491-training-dialogue");await page.click("#r491-training-dialogue button");
 const before=await page.evaluate(()=>{const shop=host.shops[0];openShop(shop,p1);return{gold:run.gold,score,price:r297MerchantGoldPrice(shop)}});
 const result=await page.evaluate(()=>({bought:buyShopItem("potion"),gold:run.gold,score,wallet:UI.shopScore.textContent}));
 assert.equal(result.bought,true);assert.equal(result.gold,before.gold-before.price);assert.equal(result.score,before.score);assert.equal(result.wallet,String(result.gold));
 console.log("merchant spends only Gold",before,result);
 assert.deepEqual(errors,[]);
}finally{await context.close();await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
