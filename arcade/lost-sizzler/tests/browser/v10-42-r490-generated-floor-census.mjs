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
      // A real late-decorated floor reserves many more rooms than the
      // isolated generator. Confirm each fight remains available and optional.
      for(const [floor,type,sample] of [[4,"briar"],[7,"tide"],[13,"reaper"],
        [3,"emberback",0],[6,"glasswing",0],[8,"marshal",0],[11,"oracle",0],[14,"stormhart",4]]){
        const result=await page.evaluate(({floor,sample})=>{
          // Pin incidental scatter only for the new fixtures. Sample 4 on
          // floor 14 placed sanctuary overflow inside the challenge chamber.
          const random=Math.random;
          try{
            if(sample!=null){
              let n=100*sample+floor;
              Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
            }
            beginRun({seed:sample==null?"R500-3":"R502-"+sample});
            run.floor=floor;run.deepest=floor;run.floorComplete=false;run.modifier=PGR.chooseFloorModifier(run);
            startWorld(PGR.floorSeed(run),false,true,false);
          }finally{Math.random=random}
          const opponents=host.enemies.filter(e=>e.r500Miniboss);
          const e=opponents[0];if(!e)return {missing:true,floor};
          const room=world.rooms[e.r500Room],edge=world.edges.find(edge=>edge.b===room.id);
          const trial=host.floorTrial;
          const avoid=SYS.lootForbiddenCells(host);
          const before=JSON.stringify([host.objective,trial,host.doors]);
          const extra=SYS.r500PrepareMiniboss(world,host,run);
          return {type:e.r500Miniboss,count:opponents.length,extra,
            valid:!host.enemies.some(o=>o!==e&&(o.r492Bellkeeper||o.r492AshenDuelist||
              (o.alive&&W.roomAt(world,o.x,o.y)===room.id)))&&room.r500Challenge===true&&room.optional===true&&room.id===W.roomAt(world,e.x,e.y)&&
              !avoid.has(e.x+","+e.y)&&!SYS.inSanctuary(world,e.x,e.y)&&edge?.path.every(p=>W.playerWalkable(world.map,p.x,p.y,host)),
            unchanged:before===JSON.stringify([host.objective,trial,host.doors]),
            trialSafe:!(trial?.roomIds||[]).includes(room.id)&&
              (floor!==7||(trial?.kind==="crypt-braziers"&&trial.nodes.length===10&&
                trial.nodes.every(q=>Math.abs(q.x-edge.path[0].x)+Math.abs(q.y-edge.path[0].y)>3)))};
        },{floor,sample});
        assert.deepEqual(result,{type,count:1,extra:null,valid:true,unchanged:true,trialSafe:true},label+" floor "+floor+" "+JSON.stringify(result));
        // Approach with the real cooldowns, rather than forcing an instant
        // attack. Keep the host's normal damage scaling and loot placement.
        const combat=await page.evaluate(()=>{
          const e=host.enemies.find(enemy=>enemy.r500Miniboss);
          p1.x=e.x+2;p1.y=e.y;
          for(let i=0;i<100&&!e.r484WindupMs;i++)hostEnemyStep(50);
          const marked=e.r484Cells?.some(q=>q.x===p1.x&&q.y===p1.y);
          const start=run.stats.kills,champions=run.stats.champions||0;
          damageEnemy(e,1000,e.weakness,p1);
          damageEnemy(e,1000,e.weakness,p1);
          const loot=host.items.filter(q=>q.id==="r500-cache-"+e.id);
          return {marked,dead:!e.alive,kills:run.stats.kills-start,champions:run.stats.champions-champions,
            safe:loot.length===1&&loot[0].active&&!SYS.lootForbiddenCells(host).has(loot[0].x+","+loot[0].y)};
        });
        assert.deepEqual(combat,{marked:true,dead:true,kills:1,champions:1,safe:true},label+" "+type+" "+JSON.stringify(combat));
        console.log(sample==null?"R500 optional chamber, attack and reward PASS":"R502 optional chamber, attack and reward PASS",label,floor,type);
      }
      // Exercise real pickup and movement with a full bag on generated late floors.
      assert.equal(await page.evaluate(seed=>Boolean(beginRun({seed})),"R490-native-all-floors-"+label),true);
      for(const floor of [13,14,15]){
        const result=await page.evaluate(floor=>{
          run.floor=floor;run.deepest=floor;run.floorComplete=false;run.modifier=PGR.chooseFloorModifier(run);
          startWorld(PGR.floorSeed(run),false,true,false);mode="playing";setRunPresentation(true);
          const room=W.roomAt(world,p1.x,p1.y);
          host.enteredRoomIds=[room];
          const id="r514-wayfarer-cache-"+floor;
          p1.torchMs=0;
          p1.inventory=Array.from({length:PGR.inventoryCapacity?.(p1)||8},()=>({kind:"potion",qty:10}));
          const bag=JSON.stringify(p1.inventory);
          const expected=C.player.torchMs+(p1.torchBonusMs||0)+PGR.wearableTorchBonus(p1);
          const spawned=r514WayfarerCache([p1]);
          const item=host.items.find(i=>i.id===id);
          if(!item)return {floor,room,spawned};
          const safe=W.roomAt(world,item.x,item.y)===room&&!SYS.lootForbiddenCells(host).has(item.x+","+item.y);
          const approach=[[1,0],[-1,0],[0,1],[0,-1]].find(([dx,dy])=>r417PlayerWalkable(world.map,item.x-dx,item.y-dy,host));
          if(!approach||p1.torchMs!==0)return {floor,approach};
          const [dx,dy]=approach;
          p1.x=item.x-dx;p1.y=item.y-dy;
          movePlayer(p1,dx,dy);
          const automatic=p1.x===item.x&&p1.y===item.y&&p1.torchMs===expected;
          const unchanged=bag===JSON.stringify(p1.inventory);
          const once=!item.active&&!requestCollect(item,p1)&&p1.torchMs===expected;
          p1.torchMs=0;
          const exhausted=!r514WayfarerCache([p1])&&host.items.filter(i=>i.id===id).length===1;
          return {floor,spawned,safe,automatic,unchanged,once,exhausted};
        },floor);
        console.log("Wayfarer torch",label,result);
        assert.deepEqual(result,{floor,spawned:true,safe:true,automatic:true,unchanged:true,once:true,exhausted:true});
      }
      assert.deepEqual(errors,[]);
    }finally{await context.close()}
  }
  assert.equal(rows.length,30);
  console.log("R490 actual full-runtime generated floors passed "+JSON.stringify({worlds:rows.length,items:rows.reduce((n,r)=>n+r.items,0),doors:rows.reduce((n,r)=>n+r.doors,0),galleries:rows.reduce((n,r)=>n+r.galleries,0),windCells:rows.reduce((n,r)=>n+r.windCells,0),distinctGalleryTypes:[...new Set(rows.flatMap(r=>r.types))]}));
}finally{await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
