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
 for(const viewport of [{width:390,height:844},{width:320,height:568}]){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
  await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
  const tap=async l=>{await l.scrollIntoViewIfNeeded();await l.tap()};
  const begin=async n=>{
    await page.waitForSelector("#r491-training-dialogue");
    assert.match(await page.locator("#r491-training-dialogue").innerText(),new RegExp("Lesson "+n+" of 21"));
    await tap(page.getByRole("button",{name:"Begin practice",exact:true}));
    await page.waitForFunction(()=>mode==="playing");
  };
  const mission=async expected=>{
    await page.waitForFunction(re=>new RegExp(re,"i").test(document.querySelector("#mission-text").textContent),expected,{timeout:5000});
    const fits=await page.locator("#mission-text").evaluate(el=>el.offsetWidth>0&&el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1);
    assert.ok(fits,await page.locator("#mission-text").innerText());
  };
  // Select the starting lesson, then call the real movement owner one tile
  // at a time. Key repeat on loaded runners can cross unintended pads.
  // No teleport, puzzle flags, forced completion or simulation time changes.
  const walk=async target=>{
    for(let i=0;i<48;i++){
      const step=await page.evaluate(target=>{
        const m=host.memoryPuzzle,t=host.sequenceTorchPuzzle;
        const pads=m?[m.activator,...m.tiles]:t.torches;
        const dest=target==="rune"?m.activator:m?m.tiles.find(p=>p.index===target):t.torches.find(p=>p.dir===target);
        const q=[{x:p1.x,y:p1.y,move:null}],seen=new Set([p1.x+","+p1.y]);
        for(const pos of q){
          if(pos.x===dest.x&&pos.y===dest.y)return {move:pos.move};
          for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
            const x=pos.x+dx,y=pos.y+dy,k=x+","+y;
            if(seen.has(k)||pads.some(p=>p!==dest&&p.x===x&&p.y===y)||!r417PlayerWalkable(world.map,x,y,host))continue;
            seen.add(k);q.push({x,y,move:pos.move||[dx,dy]});
          }
        }
      },target);
      assert.ok(step,"reachable "+target);if(!step.move)return;
      await page.evaluate(([dx,dy])=>{
        const x=p1.x,y=p1.y;
        movePlayer(p1,dx,dy);
        if(p1.x!==x+dx||p1.y!==y+dy)throw Error("blocked practice step from "+x+","+y);
      },step.move);
      if(await page.evaluate(()=>mode!=="playing"||host.trainingFixture.complete))return;
    }
    assert.fail("path limit "+target);
  };
  const checkRetry=async()=>{
    const result=await page.evaluate(()=>{const z=host.memoryPuzzle||host.sequenceTorchPuzzle;return [z.failures,host.enemies.filter(e=>e.puzzleSpawn&&e.alive).length,z.solved,host.trainingFixture.complete]});
    assert.deepEqual(result,[1,0,false,false],"Wrong practice input must reset without a combat penalty");
  };
  try{
    await page.goto(origin+"/arcade/c64-dungeon-carnage/",{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.body.dataset.releaseReady==="true",null,{timeout:90000});
    await page.evaluate(()=>{r491CourseRetryIndex=7});await tap(page.locator("#tutorial-zone-btn"));
    await begin(8);
    const order=await page.evaluate(()=>host.memoryPuzzle.sequence.slice());
    const replay=async()=>{
      await walk("rune");
      await page.waitForFunction(()=>{
        const z=host.memoryPuzzle;
        if(z?.phase!=="show"||z.flashTile!==0)return false;
        const camera=cameras.get(p1.id),v=window.__ccgDungeonCamera;
        if(!camera||!v||v.zoom!==1)return false;
        return [...z.tiles,z.activator].every(q=>{
          const x=q.x*C.tile-camera.x,y=q.y*C.tile-camera.y;
          return x>=0&&y>=0&&x+C.tile<=v.logicalWidth&&y+C.tile<=v.logicalHeight;
        });
      },null,{timeout:5000});
      await page.waitForFunction(()=>host.memoryPuzzle.phase==="input");
    };
    await replay();
    await walk(order[1]);await checkRetry();await mission("0/"+order.length+".*rune");
    await replay();
    for(const [i,n] of order.entries()){
      await mission(i+"/"+order.length+".*pad "+(n+1));await walk(n);
    }
    await crossDoor(page,"torch-basics",8);await walk("E");await checkRetry();
    for(const [i,name] of ["North","East","South","West"].entries()){
      await mission(i+"/4.*"+name);await walk(name[0]);
    }
    await crossDoor(page,"bridge-basics",9);
    assert.deepEqual(errors,[]);console.log("Guided puzzle retries and legal native movement paths 8 → 9 → 10 PASS",viewport);
  }finally{await context.close()}
 }
}finally{await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
