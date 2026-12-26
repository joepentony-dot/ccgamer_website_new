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
const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
try{
 await page.goto(origin+"/arcade/lost-sizzler/",{waitUntil:"domcontentloaded"});
 await page.waitForFunction(()=>document.body.dataset.releaseReady==="true",null,{timeout:90000});
 await page.click("#solo-btn");await page.waitForFunction(()=>mode==="playing"&&p1&&host);
 await page.evaluate(()=>beginRun({seed:"R490-native-desktop-20261221"}));await page.waitForTimeout(350);
 const profile=await page.evaluate(async()=>{
  const frames=[],long=[],before=window.CCGLostSizzlerV142R70RenderPerformance.state.frames;let last=performance.now(),start=last;
  const po=new PerformanceObserver(list=>{for(const row of list.getEntries())long.push(row.duration)});
  try{po.observe({type:"longtask",buffered:false})}catch(_){}
  await new Promise(resolve=>{const tick=now=>{frames.push(now-last);last=now;if(now-start>=2500)resolve();else requestAnimationFrame(tick)};requestAnimationFrame(tick)});
  po.disconnect();
  const sorted=frames.slice().sort((a,b)=>a-b),pct=q=>sorted[Math.floor((sorted.length-1)*q)];
  return {sampled:window.CCGLostSizzlerV142R70RenderPerformance.state.frames-before,frames:frames.length,totalMs:Math.round(last-start),p50:Math.round(pct(.5)),p95:Math.round(pct(.95)),max:Math.round(Math.max(...frames)),longTaskCount:long.length,quality:typeof dungeonRenderQuality==="function"?dungeonRenderQuality():null,hostiles:host.enemies.length,draws:window.CCGDungeonPlayerFrameArt?.diagnostics?.().draws};
 });
 assert.ok(profile.sampled>=10,"actual canonical RAF advances adaptive graphics samples");assert.ok(profile.sampled<=profile.frames+3,"once per accepted RAF, not per simulation substep");assert.deepEqual(errors,[]);console.log(JSON.stringify({profile,errors}));
}finally{await context.close();await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
