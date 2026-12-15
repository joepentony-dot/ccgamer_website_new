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
      await page.goto(origin+"/arcade/lost-sizzler/?r291-animation-contract=1",{waitUntil:"load"});
      await page.waitForFunction(()=>document.body.dataset.v142BootstrapReady==="true",null,{timeout:90000});
      await page.locator("#solo-btn").click({noWaitAfter:true});
      await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&Boolean(globalThis.eval("typeof host!=='undefined'&&typeof p1!=='undefined'")),null,{timeout:60000});
      await page.waitForFunction(()=>typeof globalThis.eval("r291DrawAuthoredMeleeSweep")==="function");
      const probe=function nativeAnimationProbe(){
  const canvas=ctx.canvas,w=Math.min(160,canvas.width),h=Math.min(160,canvas.height);
  if(w<100||h<100)throw Error("Insufficient canvas dimensions");
  const original=ctx.getImageData(0,0,w,h);
  const motion=dungeonReducedMotion(),cx=w*.48,cy=h*.48;
  const status=()=>JSON.stringify({alpha:ctx.globalAlpha,composite:ctx.globalCompositeOperation,shadow:ctx.shadowBlur,transform:Array.from([ctx.getTransform().a,ctx.getTransform().b,ctx.getTransform().c,ctx.getTransform().d,ctx.getTransform().e,ctx.getTransform().f])});
  const sample=draw=>{
    ctx.clearRect(0,0,w,h);
    const before=status(),result=draw(),after=status();
    const pixels=ctx.getImageData(0,0,w,h).data;
    let coloured=0,hash=2166136261;
    for(let i=0;i<pixels.length;i+=4){if(pixels[i+3])coloured++;for(let j=0;j<4;j++)hash=Math.imul(hash^pixels[i+j],16777619)}
    return {result,pixels:coloured,hash:hash>>>0,restored:before===after};
  };
  ctx.save();try{
    ctx.setTransform(1,0,0,1,0,0);
    ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.shadowBlur=0;
    const p={_meleeSwingAt:1000,_meleeSwingMs:400,_meleeSwingDir:{x:0,y:1}};
    const drawMelee=now=>sample(()=>r291DrawAuthoredMeleeSweep(p,cx,cy,now,motion));
    const melee=[drawMelee(1100),drawMelee(1250),drawMelee(1400)];
    const muzzle=Object.fromEntries(["spread","shock","fire","pierce"].map(pattern=>[pattern,[0,1,2,3].map(frame=>sample(()=>{ctx.save();try{ctx.translate(cx,cy);return r291MuzzleFx(15,{firing:true,pattern,frame,accent:"#ffd36a"},motion)}finally{ctx.restore()}}))]));
    const shadow=sample(()=>r291ActorContact({x:cx-C.tile/2,y:cy-C.tile/2},C.tile));
    const torch=sample(()=>r286DrawCarriedTorch({torchMs:1000},cx,cy,{x:1,y:0},1200,motion));
    const noTorch=sample(()=>r286DrawCarriedTorch({torchMs:0},cx,cy,{x:1,y:0},1200,motion));
    return {motion,melee,muzzle,shadow,torch,noTorch};
  }finally{ctx.restore();ctx.putImageData(original,0,0)}
};
      const capture=()=>page.evaluate(code=>globalThis.eval("("+code+")()"),probe.toString());
      const verify=(result,still)=>{
        assert.equal(result.motion,still);
        for(const sample of [...result.melee,...Object.values(result.muzzle).flat(),result.shadow,result.torch,result.noTorch])assert.equal(sample.restored,true,profile.name+" renderer must restore Canvas state");
        assert.equal(result.melee[2].pixels,0,"expired melee");
        assert.equal(result.melee[2].result,false);
        for(const sample of result.melee.slice(0,2)){assert.equal(sample.result,!still);assert.equal(sample.pixels>0,!still)}
        if(!still)assert.notEqual(result.melee[0].hash,result.melee[1].hash,"moving melee pixels");
        for(const frames of Object.values(result.muzzle)){
          assert.equal(frames[3].pixels,0);assert.equal(frames[3].result,false);
          for(const sample of frames.slice(0,3)){assert.equal(sample.result,true);assert.ok(sample.pixels>0)}
          if(still)assert.equal(frames[0].hash,frames[1].hash);else assert.notEqual(frames[0].hash,frames[1].hash);
        }
        if(!still)assert.notEqual(result.muzzle.shock[0].hash,result.muzzle.spread[0].hash,"distinct weapon effects");
        assert.ok(result.shadow.pixels>0);assert.ok(result.torch.pixels>0);assert.equal(result.noTorch.pixels,0);
      };
      verify(await capture(),false);
      await page.emulateMedia({reducedMotion:"reduce"});
      await page.waitForFunction(()=>globalThis.eval("dungeonReducedMotion()"));
      verify(await capture(),true);
      assert.deepEqual(errors,[],profile.name+" must not produce page exceptions");
      console.log("PASS R291 "+profile.name+" native Canvas animation pixels, frame gates and state restoration");
    }finally{await context.close()}
  }
}finally{
  await browser.close();
  for(const socket of sockets)socket.destroy();
  await new Promise(resolve=>server.close(resolve));
}
