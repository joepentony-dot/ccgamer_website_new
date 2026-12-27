import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";
const here=path.dirname(fileURLToPath(import.meta.url)),repo=path.resolve(here,"../../../..");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json",".png":"image/png",".webp":"image/webp",".svg":"image/svg+xml",".mp3":"audio/mpeg"};
const sockets=new Set();
const server=http.createServer((req,res)=>{try{const pn=decodeURIComponent(new URL(req.url,"http://x").pathname),rel=pn.endsWith("/")?`${pn}index.html`:pn,file=path.resolve(repo,`.${rel}`);fs.readFile(file,(e,d)=>{if(e){res.writeHead(404).end("no");return}res.writeHead(200,{"content-type":mime[path.extname(file)]||"application/octet-stream","cache-control":"no-store"});res.end(d)})}catch(e){res.writeHead(500).end(String(e))}});
server.on("connection",s=>{sockets.add(s);s.on("close",()=>sockets.delete(s))});
await new Promise((r,j)=>{server.once("error",j);server.listen(0,"127.0.0.1",r)});
const origin=`http://127.0.0.1:${server.address().port}`,browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage"]});
try{
 const context=await browser.newContext({viewport:{width:1280,height:900}});
 await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
 const page=await context.newPage();await page.goto(`${origin}/arcade/lost-sizzler/?shop-feedback=1`,{waitUntil:"load"});
 await page.waitForFunction(()=>document.body.dataset.v142BootstrapReady==="true"&&Boolean(window.CCGLostSizzlerV142R55ShopFeedback));
 await page.locator("#solo-btn").click({noWaitAfter:true});await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&String(mode)==="playing");
 // Floor 1 has an Essence Alchemist, not a normal Gold supply desk.
 // Exercise the real live shop handlers with an explicit ordinary merchant fixture.
 await page.evaluate(()=>{
   if(!r297MerchantUsesGold())throw new Error("Expected ordinary campaign");
   const shop={id:"r55-ordinary-supply",active:true,shopType:"entrance",title:"FLOOR SUPPLY DESK",sold:{},goldPurchases:0,scorePurchases:0};
   if(!r297NormalMerchant(shop))throw new Error("Expected ordinary merchant");
   host.shops.push(shop);
   openShop(shop,p1);score=0;run.gold=0;renderShop()
 });
 // The panel scales in for 160 ms. clientWidth is unscaled while the child
 // rectangles include that transform. Measure both views at rest and fail if
 // the opening transform persists, including when motion is reduced.
 const waitForShopLayout=async()=>{
   await page.locator("#shop-panel:not(.hidden) > .shop-panel-card").evaluate(async panel=>{
     void getComputedStyle(panel).transform;
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   });
   await page.waitForFunction(()=>{
     const panel=document.querySelector("#shop-panel:not(.hidden) > .shop-panel-card");
     return panel&&getComputedStyle(panel).transform==="none"&&
       !panel.getAnimations().some(a=>a.animationName==="r51PanelIn"&&a.playState!=="finished");
   },null,{timeout:5000});
 };
 await waitForShopLayout();
 const fit=await page.evaluate(()=>{const panel=document.querySelector(".shop-panel-card"),grid=document.getElementById("shop-items"),cards=[...grid.querySelectorAll(".shop-item")],pr=panel.getBoundingClientRect();return{clientHeight:panel.clientHeight,scrollHeight:panel.scrollHeight,cardCount:cards.length,gridColumns:getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length,allInside:cards.every(card=>{const r=card.getBoundingClientRect();return r.top>=pr.top-1&&r.bottom<=pr.bottom+1})}});
 assert.equal(fit.cardCount,5,`BUY must expose its five ordinary supplies: ${JSON.stringify(fit)}`);
 assert.deepEqual(await page.locator("#shop-items [data-shop-buy]").evaluateAll(nodes=>nodes.map(n=>n.dataset.shopBuy).sort()),["ammo","armour","potion","teleport","torch"]);
 assert.equal(await page.locator('[data-merchant-tab="buy"]').getAttribute("aria-pressed"),"true");
 await page.locator('[data-merchant-tab="upgrade"]').click();
 assert.deepEqual(await page.locator("#shop-items [data-shop-buy]").evaluateAll(nodes=>nodes.map(n=>n.dataset.shopBuy).sort()),["inventorySlot","magicSack","weapon"]);
 await page.locator('[data-merchant-tab="buy"]').click();
 assert.equal(fit.gridColumns,3,`desktop Shop must render three compact columns, got ${fit.gridColumns}`);
 assert.ok(fit.scrollHeight<=fit.clientHeight+1,`desktop Shop must not require an outer scrollbar: ${JSON.stringify(fit)}`);
 assert.equal(fit.allInside,true,`every Shop item must remain visible in the one-screen panel: ${JSON.stringify(fit)}`);
 await page.keyboard.press("Escape");await page.waitForFunction(()=>document.getElementById("shop-panel")?.classList.contains("hidden")&&String(mode)==="playing");
 await page.keyboard.press("Tab");await page.waitForFunction(()=>!document.getElementById("inventory-panel")?.classList.contains("hidden")&&String(mode)==="inventory");
 await page.keyboard.press("Escape");await page.waitForFunction(()=>document.getElementById("inventory-panel")?.classList.contains("hidden")&&String(mode)==="playing");
 await page.evaluate(()=>{const shop=host.shops.find(s=>s.id==="r55-ordinary-supply");if(!shop||!r297NormalMerchant(shop))throw new Error("ordinary fixture lost");openShop(shop,p1);score=0;run.gold=0;renderShop()});
 await page.locator('[data-shop-buy="potion"]').click();
 await page.waitForFunction(()=>!document.getElementById("shop-status")?.classList.contains("hidden"));
 let status=await page.locator("#shop-status").innerText();assert.match(status,/NOT ENOUGH GOLD/i);
 await page.evaluate(()=>{score=999999;if(run)run.gold=999;const cap=Math.max(1,Number(PGR.inventoryCapacity(p1)||3));p1.inventory=Array.from({length:cap},(_,i)=>({kind:`blocked-${i}`,name:`Blocked ${i}`,qty:1}));renderShop()});
 await page.locator('[data-shop-buy="potion"]').click();
 await page.waitForFunction(()=>/INVENTORY FULL/i.test(document.getElementById("shop-status")?.innerText||""));
 status=await page.locator("#shop-status").innerText();assert.match(status,/INVENTORY FULL/i);
 // Successful purchases and sales must use the same actual runtime owners.
 await page.evaluate(()=>{p1.inventory=[];p1.magicSacks=0;score=12345;run.gold=20;renderShop()});
 await page.locator('[data-shop-buy="potion"]').click();
 let account=await page.evaluate(()=>({gold:run.gold,score,potions:PGR.inventoryKindCount(p1,"potion"),purchases:activeShop.goldPurchases}));
 assert.deepEqual(account,{gold:18,score:12345,potions:1,purchases:1});
 await page.locator('[data-merchant-tab="sell"]').click();
 await waitForShopLayout();
 const saleLayout=await page.evaluate(()=>{const grid=document.querySelector("#shop-items"),tabs=grid.querySelector(".r345-merchant-tabs"),list=grid.querySelector(".r297-merchant-sale-list");return {grid:grid.clientWidth,tabs:tabs.getBoundingClientRect().width,tabHeight:tabs.getBoundingClientRect().height,sales:list.getBoundingClientRect().width,columns:getComputedStyle(list).gridTemplateColumns.split(" ").length,quantity:getComputedStyle(list.querySelector(".r345-quantity-value")).whiteSpace}});
 assert.ok(saleLayout.tabs>=saleLayout.grid-12&&saleLayout.sales>=saleLayout.grid-12,JSON.stringify(saleLayout));assert.ok(saleLayout.tabHeight<=54,JSON.stringify(saleLayout));assert.equal(saleLayout.columns,3);assert.equal(saleLayout.quantity,"nowrap");
 await page.locator("#shop-items button").filter({hasText:/^SELL 1 · 1 GOLD$/}).click();
 account=await page.evaluate(()=>({gold:run.gold,score,potions:PGR.inventoryKindCount(p1,"potion"),purchases:activeShop.goldPurchases}));
 assert.deepEqual(account,{gold:19,score:12345,potions:0,purchases:1});
 await page.locator('[data-merchant-tab="upgrade"]').click();
 await page.locator('[data-shop-buy="magicSack"]').click();
 account=await page.evaluate(()=>({gold:run.gold,score,tier:p1.magicSacks,purchases:activeShop.goldPurchases}));
 assert.deepEqual(account,{gold:9,score:12345,tier:1,purchases:1});
 const diag=await page.evaluate(()=>window.CCGLostSizzlerV142R55ShopFeedback.state);assert.ok(diag.feedback>=2);
 await context.close();
} finally {await browser.close();await new Promise(r=>server.close(r));for(const s of sockets)s.destroy()}
console.log("PASS shop feedback browser contract");
