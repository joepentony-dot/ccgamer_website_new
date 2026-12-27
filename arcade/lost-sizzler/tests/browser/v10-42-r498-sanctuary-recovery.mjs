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
 for(const viewport of [{width:390,height:844},{width:320,height:568}]){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
  await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
  const tap=async l=>{await l.scrollIntoViewIfNeeded();await l.tap()};
  try{
    await page.goto(origin+"/arcade/c64-dungeon-carnage/",{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.body.dataset.releaseReady==="true",null,{timeout:90000});
    await page.evaluate(()=>{r491CourseRetryIndex=12});await tap(page.locator("#tutorial-zone-btn"));
    await page.waitForSelector("#r491-training-dialogue");
    assert.match(await page.locator("#r491-training-dialogue").innerText(),/Lesson 13 of 21/);
    await tap(page.getByRole("button",{name:"Begin practice",exact:true}));
    await page.waitForFunction(()=>mode==="playing");
    assert.equal(await page.evaluate(()=>SYS.inSanctuary(world,p1.x,p1.y)),false);
    await tap(page.locator('#v104-touch-controls [data-action="potion"]'));
    const state=await page.evaluate(()=>{
      const f=host.trainingFixture,pad=world.sanctuaryPads.find(p=>p.roomId===f.roomId);
      const start=[p1.health,p1.maxHealth,PGR.inventoryKindCount(p1,"potion"),f.potionUsed];
      const q=[{x:p1.x,y:p1.y,path:[]}],seen=new Set();
      for(const pos of q){
        const key=pos.x+","+pos.y;
        if(seen.has(key))continue;seen.add(key);
        if(pos.x===pad.x&&pos.y===pad.y){
          for(const [dx,dy] of pos.path)movePlayer(p1,dx,dy);
          if(!SYS.sanctuaryPadAt(world,host,p1.x,p1.y))throw Error("healing pad inaccessible");
          sync();return {start,complete:f.complete};
        }
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
          const x=pos.x+dx,y=pos.y+dy;
          if(r417PlayerWalkable(world.map,x,y,host))q.push({x,y,path:pos.path.concat([[dx,dy]])});
        }
      }
      throw Error("no path to pad");
    });
    assert.deepEqual(state.start,[state.start[1],state.start[1],0,false]);
    assert.equal(state.complete,false);
    await page.waitForFunction(()=>host.trainingFixture?.complete||run?.trainingChamber==="rescue-basics",null,{timeout:9000})
      .catch(async err=>{throw Error("Full-health pad stalled "+JSON.stringify(await page.evaluate(()=>[p1.health,p1.maxHealth,p1.sanctuaryHealMs,UI.mission.textContent])),{cause:err})});
    await page.waitForSelector("#r491-training-dialogue");
    assert.match(await page.locator("#r491-training-dialogue").innerText(),/Lesson 14 of 21/);
    assert.deepEqual(errors,[]);console.log("Early touch potion + full-health Sanctuary rest → Lesson 14 PASS",viewport);
  }finally{await context.close()}
 }
}finally{await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
