import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(here,"../../../..");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json",".png":"image/png",".webp":"image/webp",".svg":"image/svg+xml",".mp3":"audio/mpeg"};
const sockets=new Set();
const server=http.createServer((req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://local").pathname);
    const relative=pathname.endsWith("/")?pathname+"index.html":pathname;
    const file=path.resolve(repo,"."+relative);
    if(!file.startsWith(repo+path.sep)){res.writeHead(403).end("forbidden");return;}
    fs.readFile(file,(error,data)=>{
      if(error){res.writeHead(404,{"cache-control":"no-store"}).end("not found");return;}
      res.writeHead(200,{"content-type":mime[path.extname(file)]||"application/octet-stream","cache-control":"no-store"}).end(data);
    });
  }catch(error){res.writeHead(500).end(String(error))}
});
server.on("connection",socket=>{sockets.add(socket);socket.on("close",()=>sockets.delete(socket))});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage"]});
try{
  for(const profile of [{name:"desktop",width:1280,height:900,isMobile:false},{name:"portrait",width:390,height:844,isMobile:true}]){
    const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},isMobile:profile.isMobile,hasTouch:profile.isMobile,deviceScaleFactor:1,reducedMotion:"no-preference"});
    try{
      await context.addInitScript(()=>{
        localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");
        localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true");
      });
      const page=await context.newPage();
      page.setDefaultTimeout(45000);
      const errors=[];
      page.on("pageerror",error=>errors.push(String(error)));
      await page.goto(origin+"/arcade/lost-sizzler/?r135-chest-art=1",{waitUntil:"load"});
      await page.waitForFunction(()=>document.body.dataset.v142BootstrapReady==="true",null,{timeout:90000});
      await page.locator("#solo-btn").click({noWaitAfter:true});
      await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&Boolean(globalThis.eval("typeof host!=='undefined'&&typeof p1!=='undefined'")),null,{timeout:60000});
      await page.waitForFunction(()=>{
        try{return Boolean(globalThis.eval("(lostSizzlerPixelAssets.chestFrames||[]).length===3&&(lostSizzlerPixelAssets.chestFrames||[]).every(image=>image?.complete&&image?.naturalWidth===32)"))}
        catch{return false}
      },null,{timeout:45000});
      await page.waitForFunction(()=>{
        try{return Boolean(globalThis.eval("(lostSizzlerPixelAssets.chestEmptyFrames||[]).length===3&&(lostSizzlerPixelAssets.chestEmptyFrames||[]).every(image=>image?.complete&&image.naturalWidth===16&&image.naturalHeight===16)"))}
        catch{return false}
      },null,{timeout:45000});
      await page.waitForFunction(()=>performance.now()>1500);
      const capture=quality=>page.evaluate(quality=>globalThis.eval("("+((quality)=>{
        const frames=lostSizzlerPixelAssets.chestFrames,empty=lostSizzlerPixelAssets.chestEmptyFrames;
        const chest={x:Math.round(p1.x),y:Math.round(p1.y),active:true,openedAt:0,locked:false,loot:{rarity:"COMMON"}};
        const previous=host.chests,previousFocus=focus;
        const saved=ctx.drawImage,previousQuality=dungeonRenderPerformance.quality;
        const clockDescriptor=Object.getOwnPropertyDescriptor(performance,"now"),fixedNow=performance.now();
        const describe=image=>({src:String(image.src),width:image.naturalWidth,height:image.naturalHeight});
        const result={frames:frames.map(describe),emptyFrames:empty.map(describe),reduced:dungeonReducedMotion(),quality,states:[]};
        host.chests=[chest];
        const seen=[];
        ctx.drawImage=function(image,...args){seen.push(String(image?.src||""));return saved.call(this,image,...args)};
        try{
          focus=p1;dungeonRenderPerformance.quality=quality;
          Object.defineProperty(performance,"now",{configurable:true,value:()=>fixedNow});
          for(const [label,offset,opened,active,useEmpty] of [
            ["closed",0,false,true,true],["initial-opening",30,true,false,true],["early-opening",150,true,false,true],
            ["opening",350,true,false,true],["open",1200,true,false,true],
            ["restored",0,true,false,true],["missing-empty-fallback",1200,true,false,false],
            ["inactive-unopened",0,false,false,true]
          ]){
            chest.openedAt=offset?fixedNow-offset:0;
            chest.opened=opened;chest.active=active;
            lostSizzlerPixelAssets.chestEmptyFrames=useEmpty?empty:[];
            seen.length=0;
            drawChests();
            result.states.push({label,drawn:seen.filter(x=>x.includes("/user-r135/will-tice-chest-")||x.includes("/0x72/chest-empty-f"))});
          }
        }finally{ctx.drawImage=saved;host.chests=previous;focus=previousFocus;lostSizzlerPixelAssets.chestEmptyFrames=empty;dungeonRenderPerformance.quality=previousQuality;if(clockDescriptor)Object.defineProperty(performance,"now",clockDescriptor);else delete performance.now}
        return result;
      }).toString()+")("+JSON.stringify(quality)+")"),quality);
      const result=await capture("rich");
      assert.equal(result.reduced,false,profile.name+" starts with standard motion");
      assert.equal(result.frames.length,3,profile.name+" must decode three chest sprites");
      result.frames.forEach((row,i)=>{
        assert.ok(row.src.includes("/assets/pixel/user-r135/will-tice-chest-"+i+".png"),profile.name+" chest source "+i+" must match approved free pack");
        assert.equal(row.width,32);
        assert.equal(row.height,32);
      });
      assert.equal(result.emptyFrames.length,3);
      result.emptyFrames.forEach((row,i)=>{
        assert.ok(row.src.includes("/assets/pixel/visual-overhaul/0x72/chest-empty-f"+i+".png"));
        assert.equal(row.width,16);assert.equal(row.height,16);
      });
      const verifyStates=(sample,reduced)=>{
        assert.equal(sample.reduced,reduced);
        // The R290 timeline uses 650ms: initial <15%, early <38%, opening <67%, then depleted.
        const expected=["will-tice-chest-0.png",reduced?"chest-empty-f2.png":"will-tice-chest-0.png",reduced?"chest-empty-f2.png":"will-tice-chest-1.png",reduced?"chest-empty-f2.png":"chest-empty-f1.png","chest-empty-f2.png","chest-empty-f2.png","will-tice-chest-2.png",null];
        assert.equal(sample.states.length,expected.length);
        sample.states.forEach((row,i)=>{
          assert.equal(row.drawn.length,expected[i]?1:0,profile.name+" "+row.label+" must draw exactly the intended chest artwork: "+JSON.stringify(sample));
          if(expected[i])assert.ok(row.drawn[0].includes(expected[i]),profile.name+" "+row.label+" should draw the correct frame: "+JSON.stringify(sample));
        });
      };
      verifyStates(result,false);
      verifyStates(await capture("adaptive"),false);
      await page.emulateMedia({reducedMotion:"reduce"});
      await page.waitForFunction(()=>globalThis.eval("dungeonReducedMotion()"));
      verifyStates(await capture("rich"),true);
      verifyStates(await capture("adaptive"),true);
      assert.deepEqual(errors,[],profile.name+" must not produce a page exception");
      console.log("PASS R135 "+profile.name+" real Chromium original/depleted chest artwork, restored state, reduced motion and missing-art fallback");
    }finally{await context.close()}
  }
}finally{
  await browser.close();
  for(const socket of sockets)socket.destroy();
  await new Promise(resolve=>server.close(resolve));
}
