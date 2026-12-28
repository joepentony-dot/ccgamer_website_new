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


try{
 // Start at the retained course checkpoint. Follow only the on-screen path
 // via the normal touch controls, without relocating the player or the scout.
 for(const [index,width,height] of [[11,320,568],[13,390,844],[15,320,568]]){
  const viewport={width,height};
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
  await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
  const tap=async l=>{await l.scrollIntoViewIfNeeded();await l.tap()};
  try{
    await page.goto(origin+"/arcade/c64-dungeon-carnage/",{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.body.dataset.releaseReady==="true",null,{timeout:90000});

    await page.evaluate(i=>{r491CourseRetryIndex=i},index);
    await tap(page.locator("#tutorial-zone-btn"));
    await tap(page.getByRole("button",{name:"Begin practice",exact:true}));
    await page.waitForFunction(()=>mode==="playing");
    let sawKey=false,spentKey=false,sawThreshold=false,distilled=false;
    const vessel=new Set();
    for(let step=0;step<65;step++){
      await page.waitForFunction(()=>{
        const f=host.trainingFixture;
        if(mode==="shop"||f.complete)return true;
        const target=r506PracticeTarget(f),path=f.r505Path;
        return target&&path?.length>1&&path[0].x===p1.x&&path[0].y===p1.y&&
          path.at(-1).x===target.x&&path.at(-1).y===target.y;
      },null,{timeout:7000});
      const state=await page.evaluate(()=>{
        const f=host.trainingFixture,r=host.rescue;
        const path=f.r505Path||[],next=path[1];
        return {complete:f.complete,mode,keys:p1.bronzeKeys,essence:p1.banishmentEssence,
          dx:next?.x-p1.x,dy:next?.y-p1.y,x:p1.x,y:p1.y,
          threshold:!!r?.following&&SYS.inSanctuary(world,p1.x,p1.y)&&!SYS.inSanctuary(world,r.x,r.y),
          hint:UI.mission.textContent,door:!!host.r504CourseExit};
      });
      if(index===11){
        if(state.keys===1)sawKey=true;
        if(sawKey&&state.keys===0)spentKey=true;
      }
      if(index===15)vessel.add(state.essence);
      if(state.complete)break;
      assert.equal(state.door,false);
      if(state.threshold){
        sawThreshold=true;
        assert.match(state.hint,/step further inside/i);
      }
      if(state.mode==="shop"){
        assert.equal(index,15);
        assert.equal(state.essence,3);
        await tap(page.locator('[data-shop-buy="banishment"]'));
        await tap(page.locator("#shop-close"));
        distilled=true;
        continue;
      }
      assert.equal(Math.abs(state.dx)+Math.abs(state.dy),1,"only cardinal moves");
      const key=state.dx>0?"right":state.dx<0?"left":state.dy>0?"down":"up";
      await tap(page.locator('.v104-touch-btn[data-dir="'+key+'"]:visible'));
      await page.waitForTimeout(240);
    }
    await page.waitForFunction(()=>host.trainingFixture.complete&&host.r504CourseExit?.r505Path?.length>1,null,{timeout:7000});
    if(index===11)assert.ok(sawKey&&spentKey);
    if(index===13){
      assert.ok(sawThreshold);
      assert.equal(await page.evaluate(()=>host.rescue.rescued&&SYS.inSanctuary(world,host.rescue.x,host.rescue.y)),true);
    }
    if(index===15){
      assert.deepEqual([...vessel],[0,1,2,3]);
      assert.ok(distilled);
      assert.equal(await page.evaluate(()=>p1.banishmentEssence),0);
    }
    await crossDoor(page,await page.evaluate(i=>R491_TRAINING_ORDER[i+1],index),index+1,"touch");
    assert.deepEqual(errors,[]);
    console.log("PASS gold task route and green exit",index+1,viewport);
  }finally{await context.close()}
 }
}finally{await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
