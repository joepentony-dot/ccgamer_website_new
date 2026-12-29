import {crossDoor} from "./helpers/course-door.mjs";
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


// Actual visible tutorial retry plus real path navigation and transaction buttons.
try{
 for(const viewport of [{width:390,height:844},{width:320,height:568}]){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
  await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
  const tap=async l=>{await l.scrollIntoViewIfNeeded();await l.tap()};
  const shop=page.locator("#shop-panel"),coach=shop.locator(".r494-merchant-coach"),tab=id=>shop.locator('[data-merchant-tab="'+id+'"]'),buy=id=>shop.locator('[data-shop-buy="'+id+'"]');
  const snapshot=()=>page.evaluate(()=>({gold:run.gold,score,potion:PGR.inventoryKindCount(p1,"potion"),sacks:PGR.magicSackTier(p1),stage:host.trainingFixture.merchantStage}));
  const stage=async(n,label)=>{
    await page.waitForFunction(n=>host.trainingFixture.merchantStage===n,n,{timeout:8000});
    assert.match(await coach.locator('[role="status"]').innerText(),new RegExp(n+"/3 complete"));
    assert.equal(await coach.locator("li.done").count(),n);assert.equal(await coach.locator('li[aria-current="step"]').count(),n===3?0:1);
    const next=coach.locator(".r494-merchant-next");assert.match(await next.innerText(),label);assert.equal(await next.isEnabled(),true);
    const bounds=await coach.evaluate(el=>{const r=el.getBoundingClientRect();return{left:r.left,right:r.right,width:innerWidth,client:el.clientWidth,scroll:el.scrollWidth}});
    assert.ok(bounds.left>=-1&&bounds.right<=bounds.width+1&&bounds.scroll<=bounds.client+1,JSON.stringify(bounds));
  };
  try{
    await page.goto(origin+"/arcade/c64-dungeon-carnage/",{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.body.dataset.releaseReady==="true",null,{timeout:90000});
    await page.evaluate(()=>{r491CourseRetryIndex=2});await tap(page.locator("#tutorial-zone-btn"));await page.waitForSelector("#r491-training-dialogue");assert.match(await page.locator("#r491-training-dialogue").innerText(),/Lesson 3 of 21/);
    await tap(page.getByRole("button",{name:"Begin practice",exact:true}));await page.waitForFunction(()=>mode==="playing"&&run.trainingChamber==="merchant-basics");
    if(viewport.width===320){
      const reserve=await page.evaluate(()=>{
        const start=PGR.inventoryKindCount(p1,"potion");
        usePotion(p1);
        const afterFirst=PGR.inventoryKindCount(p1,"potion");
        usePotion(p1);
        const afterSecond=PGR.inventoryKindCount(p1,"potion");
        const index=PGR.firstInventory(p1,"potion");
        useInventorySlot(p1,index);
        dropInventorySlot(p1,index);
        return {start,afterFirst,afterSecond,remaining:PGR.inventoryKindCount(p1,"potion")};
      });
      assert.deepEqual(reserve,{start:2,afterFirst:1,afterSecond:1,remaining:1},"last practice potion survives the shortcut, inventory use and drop");
    }
    // Follow the genuine authored annex/corridor to the desk using trusted
    // browser keyboard events. Recompute after each actual movement.
    for(let i=0;i<40&&await page.evaluate(()=>mode!=="shop");i++){
      const move=await page.evaluate(()=>{
        const goal=host.shops.find(s=>s.id===host.trainingFixture.shopId),start={x:p1.x,y:p1.y},dirs=[[1,0,"ArrowRight"],[-1,0,"ArrowLeft"],[0,1,"ArrowDown"],[0,-1,"ArrowUp"]],q=[{...start,key:null}],seen=new Set([start.x+","+start.y]);
        while(q.length){const p=q.shift();if(Math.abs(p.x-goal.x)+Math.abs(p.y-goal.y)===1)return{key:p.key||dirs.find(([dx,dy])=>p.x+dx===goal.x&&p.y+dy===goal.y)[2],start};
          for(const [dx,dy,key] of dirs){const x=p.x+dx,y=p.y+dy,k=x+","+y;if(seen.has(k)||!r417PlayerWalkable(world.map,x,y,host))continue;seen.add(k);q.push({x,y,key:p.key||key})}}
        return null;
      });assert.ok(move?.key,"shop reachable from briefing by legal movement");
      await page.keyboard.down(move.key);
      try{await page.waitForFunction(p=>mode==="shop"||p1.x!==p.x||p1.y!==p.y,move.start,{timeout:5000})}finally{await page.keyboard.up(move.key)}
      await page.waitForTimeout(70);
    }
    await page.waitForFunction(()=>mode==="shop"&&activeShop.id===host.trainingFixture.shopId,null,{timeout:10000});
    const initial=await snapshot();assert.equal(initial.stage,0);assert.equal(initial.gold,12);
    await tap(tab("upgrade"));
    // Prove an early sack purchase cannot irreversibly spend the budget.
    // On the old R493 this genuinely purchases the sack before the first task.
    const early=buy("magicSack");assert.equal(await early.isDisabled(),true,"early Magic Sack purchase must be disabled");
    assert.equal(await page.evaluate(()=>buyShopItem("magicSack")),false,"transaction owner also rejects early purchase");
    assert.deepEqual(await snapshot(),initial);
    await stage(0,/Sell one Restoration Potion/i);
    await tap(tab("sell"));const sell=shop.locator(".r345-sell-action").first(),plus=shop.getByRole("button",{name:"Increase sale quantity"});
    assert.equal(await plus.isDisabled(),true,"lesson must sell exactly one");
    assert.equal(await sell.evaluate(e=>e.classList.contains("r494-merchant-action")),true);
    await tap(sell);await stage(1,/Buy one Restoration Potion/i);
    let state=await snapshot();assert.equal(state.potion,initial.potion-1);assert.ok(state.gold>initial.gold);assert.equal(state.score,initial.score);
    await tap(coach.locator(".r494-merchant-next"));await stage(1,/Buy one Restoration Potion/i);
    assert.equal(await buy("potion").evaluate(e=>e.classList.contains("r494-merchant-action")),true);
    await tap(buy("potion"));await stage(2,/Buy a Magic Sack/i);state=await snapshot();assert.equal(state.potion,initial.potion);assert.equal(state.score,initial.score);
    await tap(coach.locator(".r494-merchant-next"));await stage(2,/Buy a Magic Sack/i);
    assert.equal(await buy("magicSack").evaluate(e=>e.classList.contains("r494-merchant-action")),true);
    await tap(coach.locator(".r494-merchant-next"));await stage(3,/Return to game/i);state=await snapshot();
    assert.equal(state.sacks,initial.sacks+1);assert.equal(state.score,initial.score);assert.ok(state.gold>=0);
    await tap(coach.locator(".r494-merchant-next"));await crossDoor(page,"trap-basics",3);
    // Start a new real campaign; use its authentic ordinary merchant handler
    // with a supply-desk fixture (floor 1 normally has an alchemist).
    await page.reload({waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.body.dataset.releaseReady==="true",null,{timeout:90000});
    await tap(page.locator("#solo-btn"));
    await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&mode==="playing",null,{timeout:30000});
    const campaign=await page.evaluate(()=>{
      const desk={id:"r494-campaign-desk",active:true,shopType:"entrance",title:"FLOOR SUPPLY DESK",sold:{},goldPurchases:0,scorePurchases:0};
      host.shops.push(desk);
      const staleRun={...run,tutorialSandbox:true,trainingChamber:"merchant-basics"},staleHost={...host,trainingFixture:{id:"merchant-basics",merchantStage:0,shopId:desk.id}};
      const stale=r494MerchantPractice(staleRun,staleHost,desk);
      run.gold=100;score=1234;openShop(desk,p1);
      return {actualTraining:world.r413Training===true,staleGuard:stale,gold:run.gold,score};
    });
    assert.deepEqual(campaign,{actualTraining:false,staleGuard:null,gold:100,score:1234});
    assert.equal(await coach.count(),0);
    await tap(tab("upgrade"));
    assert.equal(await buy("magicSack").isEnabled(),true,"ordinary campaign keeps free purchase order");
    await tap(buy("magicSack"));
    const ordinary=await page.evaluate(()=>({gold:run.gold,score,sacks:PGR.magicSackTier(p1)}));
    assert.deepEqual(ordinary,{gold:90,score:1234,sacks:1});
    // R507 coverage with the R508 stock scroller. Rotate after a real purchase.
    const wallet=()=>page.evaluate(()=>({gold:run.gold,score,sacks:PGR.magicSackTier(p1)}));
    const rotated={width:viewport.height,height:viewport.width};
    async function checkStock(size){
      await page.setViewportSize(size);
      await page.waitForFunction(({width,height})=>innerWidth===width&&innerHeight===height&&
        getComputedStyle(document.querySelector("#shop-panel .shop-panel-card")).transform==="none",size);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const geometry=await shop.evaluate(panel=>{
        const card=panel.querySelector(".shop-panel-card"),view=panel.querySelector("#shop-scroll");
        const grid=panel.querySelector("#shop-items"),r=card.getBoundingClientRect();
        return {inside:r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1,
          oneList:card.scrollHeight<=card.clientHeight+1&&grid.scrollHeight<=grid.clientHeight+2&&
            view.scrollWidth<=view.clientWidth+1&&getComputedStyle(view).overflowY==="auto",
          height:view.clientHeight,viewport:[innerWidth,innerHeight],
          bounds:[r.left,r.top,r.right,r.bottom],panelScroll:[panel.scrollLeft,panel.scrollTop]};
      });
      assert.ok(geometry.inside&&geometry.oneList&&geometry.height>size.height*.5,JSON.stringify({size,geometry}));
      await shop.locator("#shop-close").tap({trial:true});
      assert.deepEqual(await wallet(),ordinary);
    }
    await tap(tab("buy"));
    await checkStock(rotated);
    await shop.getByRole("button",{name:"Scroll shop down"}).tap();
    await page.waitForFunction(()=>document.querySelector("#shop-scroll").scrollTop>0);
    await checkStock(viewport);
    await shop.locator("#shop-close").tap();
    await page.waitForFunction(()=>mode==="playing");
    await page.evaluate(()=>{
      const alchemist=host.shops.find(s=>s.v142Alchemist||s.title?.includes("ALCHEMIST"));
      if(!alchemist)throw Error("Expected floor one Alchemist");
      openShop(alchemist,p1);
    });
    await checkStock(viewport);
    await checkStock(rotated);
    await shop.locator("#shop-close").tap();
    await page.waitForFunction(()=>mode==="playing");
    assert.deepEqual(await wallet(),ordinary);
    assert.deepEqual(errors,[]);console.log("MERCHANT lesson legitimate path and actions, progression 0–3/3, doorway to Lesson 4 PASS",viewport,state);
  }finally{await context.close()}
 }
}finally{await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
