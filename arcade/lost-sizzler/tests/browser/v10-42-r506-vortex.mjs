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
 for(const viewport of [{width:844,height:390}]){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
  await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
  try{
    await page.goto(origin+"/arcade/c64-dungeon-carnage/",{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.body.dataset.releaseReady==="true",null,{timeout:90000});
    assert.equal(await page.evaluate(()=>beginRun({seed:"r491-orphan-journal-native"})),true);
    await page.waitForFunction(()=>mode==="playing"&&!run.tutorialSandbox);
    await page.waitForTimeout(350);


    // Use real generated rooms, then assist alignment to isolate the actual
    // attack, forced movement, hazard death and achievement listeners.
    const floors=[];
    for(let i=0;i<8;i++){
      const result=await page.evaluate(i=>{
        const env=window.CCGLostSizzlerEnvironmentalV121,api=window.CCGLostSizzlerAchievementsV129;
        run=PGR.makeRun({seed:"pit-506-"+i});run.modifier=PGR.chooseFloorModifier(run);
        for(const floor of [3,4,5]){
          run.floor=floor;startWorld(PGR.floorSeed(run));
          const pit=host.rareVortexPit;
          if(!pit)continue;
          if(!pit.lane||pit.training||[world.startRoomId,world.exitRoomId].includes(pit.roomId))throw Error("unsafe campaign pit");
          const q=pit.cells[0],{dx,dy}=pit.lane;
          const e=host.enemies.find(e=>e.alive&&!e.guardian&&!e.passiveNpc&&!e.exitWarden&&!e.deathStalker&&W.roomAt(world,e.x,e.y)===pit.roomId);
          if(!e)throw Error("no ordinary enemy in the room for seed "+i);
          Object.assign(e,{x:q.x+dx,y:q.y+dy,armor:0,hp:20});
          Object.assign(p1,{x:q.x+dx*2,y:q.y+dy*2,dir:{x:-dx,y:-dy},mana:0,hitStunMs:0});
          mode="playing";fire1=0;
          const before=run.stats.kills;
          firePlayer(p1,p1.dir);
          const killed=!e.alive&&e.x===q.x&&e.y===q.y&&run.stats.kills===before+1;
          const earned=api.earned("LS_VORTEX_KILL")&&api.earned("LS_HAZARD_KILL");
          run.floor=floor+1;
          const unique=env.designatedPitFloor()===floor;
          return {floor,killed,earned,unique};
        }
        throw Error("no safe placement on floors 3–5 for seed "+i);
      },i);
      assert.ok(result.killed&&result.earned&&result.unique,JSON.stringify(result));
      floors.push(result.floor);
    }
    assert.ok(floors.includes(3)&&floors.some(f=>f>3),"exercise both first choice and safe fallback");
    assert.deepEqual(errors,[]);
    console.log("PASS Solo vortex floors, melee knock-in, unique placement and achievement",floors);
  }finally{await context.close()}
 }
}finally{await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
