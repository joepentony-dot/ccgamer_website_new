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
// Real full-runtime generated-floor census. This is not a continuous campaign.
const rows=[];
try{
  for(const [label,route,viewport,reducedMotion] of [["desktop","/arcade/lost-sizzler/",{width:1560,height:800},"no-preference"],["compact","/arcade/c64-dungeon-carnage/",{width:873,height:393},"reduce"]]){
    const context=await browser.newContext({viewport,reducedMotion});
    try{
      await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
      await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
      const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
      await page.goto(origin+route,{waitUntil:"domcontentloaded"});
      await page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&window.CCGLostSizzlerV142Bootstrap?.ready,null,{timeout:90000});
      await page.locator("#solo-btn").click({noWaitAfter:true});
      await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&mode==="playing"&&document.body.dataset.tutorialActive!=="true",null,{timeout:20000});
      assert.equal(await page.evaluate(seed=>Boolean(beginRun({seed})),"R490-native-all-floors-"+label),true);
      for(let floor=1;floor<=15;floor++){
        const row=await page.evaluate(({floor,label})=>{
          run.floor=floor;run.deepest=Math.max(Number(run.deepest||1),floor);run.floorComplete=false;run.modifier=PGR.chooseFloorModifier(run);
          startWorld(PGR.floorSeed(run),false,true,false);mode="playing";setRunPresentation(true);
          const forbidden=SYS.lootForbiddenCells(host),doors=new Set((host.doors||[]).map(q=>q.x+","+q.y));
          const items=(host.items||[]).filter(i=>i.active!==false),bad=items.filter(i=>forbidden.has(i.x+","+i.y)||doors.has(i.x+","+i.y));
          const halls=host.hazardRooms||[],tooClose=halls.flatMap(h=>(h.cells||[]).filter(q=>(host.doors||[]).some(d=>Math.abs(q.x-d.x)+Math.abs(q.y-d.y)<=2))).length;
          const wind=host.spiderNest?.corridorCells||[],galleryDepths=halls.map(h=>Number(world.rooms[h.roomId]?.depth||0));
          return{label,floor:run.floor,seed:PGR.floorSeed(run),items:items.length,doors:doors.size,galleries:halls.length,galleryDepths,types:[...new Set(halls.map(h=>h.type))],windCells:wind.length,unreservedWind:wind.filter(q=>!forbidden.has(q.x+","+q.y)).length,invalidItems:bad.map(i=>({id:i.id,kind:i.kind,x:i.x,y:i.y})),unresolved:host.r490DoorwayPickupRepair?.unresolved||[],doorClearanceViolations:tooClose,controller:window.CCGLostSizzlerModeRuntime?.detect?.(),playerWalkable:r417PlayerWalkable(world.map,p1.x,p1.y,host)};
        },{floor,label});
        rows.push(row);console.log("FLOOR "+JSON.stringify(row));
        const expected=floor>=12?4:floor>=8?3:floor>=3?2:1;
        assert.equal(row.floor,floor);assert.equal(row.galleries,expected);assert.equal(row.types.length,expected);assert(row.galleryDepths.every(d=>d>(floor===1?2:1)), "gallery outside gentle opening");
        assert.deepEqual(row.invalidItems,[]);assert.deepEqual(row.unresolved,[]);assert.equal(row.unreservedWind,0);assert.equal(row.doorClearanceViolations,0);assert.equal(row.controller,"dungeon-solo");assert.equal(row.playerWalkable,true);
      }
      // Full runtime, not just the generator: the old gentle-opening owner
      // removes shallow hordes after decoration. The featured Floor 7
      // challenge must survive all late owners across varied room layouts.
      for(const seed of ["R491-native-variation-20261221",...Array.from({length:10},(_,i)=>"R490-horde-placement-"+i)]){
        const horde=await page.evaluate(seed=>{
          if(!beginRun({seed}))throw Error("seeded run refused");
          run.floor=7;run.deepest=7;run.floorComplete=false;run.modifier=PGR.chooseFloorModifier(run);
          startWorld(PGR.floorSeed(run),false,true,false);mode="playing";setRunPresentation(true);
          const encounter=host.skeletonHorde,room=world.rooms.find(r=>r.id===encounter?.roomId);
          const actors=(encounter?.enemyIds||[]).map(id=>host.enemies.find(e=>e.id===id));
          const supplies=(host.items||[]).filter(i=>i.active!==false&&i.r115TrialSupply),badSupplies=supplies.filter(i=>r417NpcAt(host,i.x,i.y)||!r417PlayerWalkable(world.map,i.x,i.y,host)||world.rooms[W.roomAt(world,i.x,i.y)]?.optional);
          return {seed,id:encounter?.id,depth:room?.depth,sanctuary:!!room?.sanctuary,gallery:!!room?.dedicatedHazard,actors:actors.length,supplies:supplies.length,badSupplies:badSupplies.map(i=>i.id),valid:actors.every(e=>e?.alive&&e.skeletonHordeId===encounter.id)};
        },seed);
        assert.ok(horde.id&&horde.depth>1&&!horde.sanctuary&&!horde.gallery&&horde.actors>0&&horde.valid&&horde.supplies>0&&horde.badSupplies.length===0,"Floor 7 live horde missing or unsafe: "+JSON.stringify(horde));
        console.log("HORDE "+JSON.stringify({label,...horde}));
      }
      assert.deepEqual(errors,[]);
    }finally{await context.close()}
  }
  assert.equal(rows.length,30);
  console.log("R490 actual full-runtime generated floors passed "+JSON.stringify({worlds:rows.length,items:rows.reduce((n,r)=>n+r.items,0),doors:rows.reduce((n,r)=>n+r.doors,0),galleries:rows.reduce((n,r)=>n+r.galleries,0),windCells:rows.reduce((n,r)=>n+r.windCells,0),distinctGalleryTypes:[...new Set(rows.flatMap(r=>r.types))]}));
}finally{await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
