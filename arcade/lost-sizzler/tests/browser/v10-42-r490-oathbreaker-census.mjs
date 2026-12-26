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
try{
const context=await browser.newContext({viewport:{width:1560,height:800}});
await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
const page=await context.newPage();await page.goto(origin+"/arcade/lost-sizzler/",{waitUntil:"domcontentloaded"});
await page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&window.CCGLostSizzlerV142Bootstrap?.ready,null,{timeout:90000});await page.locator("#solo-btn").click();
await page.waitForFunction(()=>mode==="playing"&&document.body.dataset.runActive==="true");
// Generated floor census; 20 fixed seed cases, before and after onboarding.
const rows=[];for(let sample=0;sample<20;sample++){const seed=sample===0?"R490-native-all-floors-desktop":sample===1?"R490-native-all-floors-compact":"R490-oathbreaker-"+sample;const states=await page.evaluate(seed=>{
beginRun({seed});
const states=[];const capture=label=>{const ids=host.floorTrial?.enemyIds||[];return {label,ids,actors:ids.map(id=>{let e=host.enemies.find(e=>e.id===id);if(!e)return {id,missing:true};let rid=W.roomAt(world,e.x,e.y);return {id,room:rid,depth:world.rooms[rid]?.depth,kind:e.kind,alive:e.alive,champion:e.champion,name:e.championName,index:e.r115TrialIndex}})}};
const listener=()=>{if(run.floor===13)states.push(capture("floor-start event"))};window.addEventListener("ccg:floor-start",listener);
run.floor=13;run.deepest=13;run.modifier=PGR.chooseFloorModifier(run);startWorld(PGR.floorSeed(run),false,true,false);
states.push(capture("after startWorld"));window.removeEventListener("ccg:floor-start",listener);return states},seed);
rows.push({seed,states});console.log(JSON.stringify({seed,states}));}const bad=rows.filter(row=>row.states.length!==2||row.states.some(state=>state.actors.length!==3||state.actors.some(a=>a.missing||!a.alive||!a.champion||a.depth<=1||!a.name||!Number.isInteger(a.index))||new Set(state.actors.map(a=>a.room)).size!==3));console.log("CENSUS "+JSON.stringify({total:rows.length,failures:bad.map(x=>x.seed)}));assert.deepEqual(bad,[]);await context.close();
}finally{await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
