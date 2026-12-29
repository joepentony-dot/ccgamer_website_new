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


try{
  const context=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  await context.addInitScript(()=>{
    for(const key of ["seen","complete"])localStorage.setItem("ccg-lost-sizzler-tutorial-"+key+"-v1","true");
  });
  const page=await context.newPage(),errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(15000);
  await page.goto(origin+"/arcade/c64-dungeon-carnage/");
  await page.waitForFunction(()=>document.body.dataset.releaseReady==="true",null,{timeout:90000});
  const view=page.locator("#shop-scroll");
  const up=page.getByRole("button",{name:"Scroll shop up"});
  const down=page.getByRole("button",{name:"Scroll shop down"});
  const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  async function visibleAction(selector){
    assert.ok(await page.locator(selector).first().evaluate(el=>{
      const r=el.getBoundingClientRect(),v=document.querySelector("#shop-scroll").getBoundingClientRect();
      return r.height>=43.9&&r.top>=v.top-1&&r.bottom<=v.bottom+1&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),selector+" must be reachable without auto-scroll");
  }
  const client=await context.newCDPSession(page);
  async function swipe(){
    const r=await view.boundingBox();
    const x=r.x+r.width*.55,y=r.y+r.height-12;
    const touch=(type,dy)=>client.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y:y-dy}]});
    await touch("touchStart",0);
    for(let i=1;i<=8;i++)await touch("touchMove",i*(r.height-50)/8);
    await touch("touchEnd",0);
    await page.waitForFunction(()=>document.querySelector("#shop-scroll").scrollTop>20);
  }
  // Open the authored practice merchant, then rotate without dismissing the shop.
  await page.evaluate(()=>{
    beginRun({trainingChamber:"merchant-basics"});
  });
  await page.getByRole("button",{name:"Begin practice"}).tap();
  await page.evaluate(()=>{
    const desk=host.shops.find(s=>s.id===host.trainingFixture.shopId);
    openShop(desk,p1);
  });
  await settle();
  await page.waitForFunction(()=>getComputedStyle(document.querySelector("#shop-panel .shop-panel-card")).transform==="none");
  for(const [width,height] of [[844,390],[390,844],[320,568],[568,320],[768,354]]){
    await page.setViewportSize({width,height});
    await settle();
    const geometry=await view.evaluate(view=>{
      const panel=view.closest(".shop-panel-card"),wallet=panel.querySelector(".shop-wallet"),leave=panel.querySelector("#shop-close");
      return {height:view.clientHeight,overflow:view.scrollWidth-view.clientWidth,
        fits:panel.scrollHeight<=panel.clientHeight+1&&wallet.getBoundingClientRect().bottom<=view.getBoundingClientRect().top&&
          leave.getBoundingClientRect().top>=0&&leave.getBoundingClientRect().right<=innerWidth};
    });
    assert.ok(geometry.fits&&geometry.overflow<=1&&geometry.height>height*.55,JSON.stringify({width,geometry}));
    await visibleAction(".r494-merchant-next");
    assert.ok(await up.isDisabled());
    assert.ok(await down.isEnabled());
    await down.tap();
    await page.waitForFunction(()=>document.querySelector("#shop-scroll").scrollTop>0);
    await up.tap();
    await page.waitForFunction(()=>document.querySelector("#shop-scroll").scrollTop<1);
    console.log(width,height,geometry);
  }
  for(let i=0;i<6;i++){
    await page.locator(".r494-merchant-next").tap();
    await settle();
  }
  assert.equal(await page.evaluate(()=>host.trainingFixture.merchantStage),3);
  await page.locator("#shop-close").tap();
  await page.waitForFunction(()=>mode==="menu");
  await page.evaluate(()=>{
    if(mode!=="menu")throw Error("Practice did not exit");
    beginRun({seed:"r491-orphan-journal-native"});
    const merchant=host.shops.find(s=>s.v142Alchemist||s.title?.includes("ALCHEMIST"));
    if(!merchant)throw Error("Expected floor one Alchemist");
    openShop(merchant,p1);
  });
  await settle();
  await page.waitForFunction(()=>getComputedStyle(document.querySelector("#shop-panel .shop-panel-card")).transform==="none");
  for(const [width,height] of [[568,320],[320,568]]){
    await page.setViewportSize({width,height});
    await settle();
    await visibleAction('[data-shop-buy="banishment"]');
    await swipe();
    await page.waitForFunction(()=>!document.querySelector(".shop-pager button").disabled);
    await view.evaluate(v=>v.scrollTop=v.scrollHeight);
    await page.waitForFunction(()=>document.querySelector(".shop-pager button:last-child").disabled);
    assert.ok(await view.evaluate(v=>v.querySelector(".shop-note").getBoundingClientRect().bottom<=v.getBoundingClientRect().bottom+1));
    await page.locator("#shop-close").tap();
    await page.evaluate(()=>openShop(host.shops.find(s=>s.v142Alchemist||s.title?.includes("ALCHEMIST")),p1));
    await settle();
    assert.equal(await view.evaluate(v=>v.scrollTop),0);
    // Reopening restarts the panel scale animation. Measure the next touch target at full size.
    await page.waitForFunction(()=>getComputedStyle(document.querySelector("#shop-panel .shop-panel-card")).transform==="none");
  }
  await page.locator('[data-shop-buy="banishment"]').tap();
  assert.match(await page.locator("#shop-status").innerText(),/ESSENCE/i);
  await page.locator("#shop-close").tap();
  assert.equal(await page.evaluate(()=>mode),"playing");
  assert.deepEqual(errors,[]);
  console.log("PASS mobile practice trades, wallet, rotation, paging, native swipes and Alchemist feedback");
}finally{
  await browser.close();
  for(const socket of sockets)socket.destroy();
  server.close();
}
