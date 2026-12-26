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
    const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},isMobile:profile.isMobile,hasTouch:profile.isMobile,deviceScaleFactor:1,reducedMotion:profile.isMobile?"reduce":"no-preference"});
    try{
      await context.route("https://*.supabase.co/**",route=>route.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
      await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
      const page=await context.newPage(),errors=[];
      page.on("pageerror",error=>errors.push(String(error?.stack||error)));
      await page.goto(origin+"/arcade/lost-sizzler/?r286-native-scenery=1",{waitUntil:"domcontentloaded"});
      await page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&window.CCGLostSizzlerV142Bootstrap?.ready,null,{timeout:90000});
      await page.locator("#solo-btn").click({noWaitAfter:true});
      await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&mode==="playing",null,{timeout:30000});
      // All operations happen within one JS task in the actual late-loaded
      // game, preventing unrelated enemy AI ticks from affecting the fixture.
      const result=await page.evaluate(()=>{
        const assert=(condition,detail)=>{if(!condition)throw Error(detail)};
        const dirs=[{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}];
        // R454 retires synthetic R286 copies of R8 scenery. Ordinary native
        // ceramic pots are now generated directly by the furniture owner.
        const candidates=()=> (host.blockingDecor||[]).filter(d=>d.type==="pot"&&!d.structural&&!d.v286SceneryOnly&&d.hp===1&&world.decor.some(q=>q.id===d.id&&q.blocking&&!q.destroyed&&q.hp===d.hp));
        const findLane=d=>dirs.find(v=>[1,2].every(k=>{
          const x=d.x-v.x*k,y=d.y-v.y*k;
          return r417PlayerWalkable(world.map,x,y,host)&&!SYS.lootForbiddenCells(host).has(x+","+y)&&!host.enemies.some(e=>e.alive&&e.x===x&&e.y===y)&&!(host.chests||[]).some(e=>e.active&&e.x===x&&e.y===y)&&!(host.switches||[]).some(e=>e.active&&e.x===x&&e.y===y);
        }));
        let selected=null,dir=null,attempts=0;
        // Do not insert furniture or call the adoption helper directly.
        // Select from real startWorld-generated native records.
        for(const floor of [2,3,4,5,6,7,8,9,10,11,12,13,14,15]){
          for(let i=0;i<3;i++){
            attempts++;
            assert(beginRun({seed:"r286-props-"+i}),"seeded run");
            run.floor=floor;run.deepest=Math.max(floor,Number(run.deepest||1));run.modifier=PGR.chooseFloorModifier(run);
            startWorld(PGR.floorSeed(run),false,true,false);mode="playing";
            selected=candidates().find(d=>d.type==="pot"&&findLane(d));
            if(selected){dir=findLane(selected);break}
          }
          if(selected)break;
        }
        assert(selected&&dir,"No generated native ceramic prop with two-cell firing lane after "+attempts+" actual floor starts");
        const identity={id:selected.id,x:selected.x,y:selected.y,type:selected.type,hp:selected.hp};
        const decor=()=>world.decor.find(d=>d.id===identity.id);
        const blocker=()=>host.blockingDecor.find(d=>d.id===identity.id);
        const balance=()=>({score,gold:p1.gold,xp:p1.xp,items:host.items.map(i=>i.id),enemies:host.enemies.length,lootCount:host.v131FurnitureItems||0});
        const assertBreakEconomy=(before,label)=>{
          const after=balance(),newItems=host.items.filter(i=>!before.items.includes(i.id));
          // A native pot may now produce one ordinary furniture drop. It
          // cannot directly award score, gold or XP, or spawn an ambusher.
          assert(after.score===before.score&&after.gold===before.gold&&after.xp===before.xp&&after.enemies===before.enemies,label+" no unsolicited economy or enemy");
          assert(before.items.every(id=>after.items.includes(id))&&newItems.length<=1&&after.lootCount-before.lootCount===newItems.length,label+" at most one legitimate native drop");
          for(const item of newItems)assert(item.furnitureDrop&&item.active&&W.walkable(world.map,item.x,item.y,host)&&!SYS.lootForbiddenCells(host).has(item.x+","+item.y),label+" legal furniture drop");
          assert(damageFurnitureAt(identity.x,identity.y,1,p1)===false,label+" destroyed prop cannot be hit a second time");
          assert(JSON.stringify(balance())===JSON.stringify(after),label+" no repeat reward");
        };
        const place=k=>{Object.assign(p1,{x:identity.x-dir.x*k,y:identity.y-dir.y*k,rx:identity.x-dir.x*k,ry:identity.y-dir.y*k,dir:{...dir},hitStunMs:0,controlLocked:false,controlsLocked:false});fire1=0;fire2=0;bullets.length=0;enemyBullets.length=0;mode="playing"};
        assert(!W.walkable(world.map,identity.x,identity.y,host),"intact collision");
        assert(identity.hp===1,"native pot durability");
        assert(typeof window.CCGLostSizzlerMeleeAmmoV125?.meleeAttack==="function","late-loaded melee owner");
        // Use existing real player weapon progression data; no combat function mocks.
        p1.firearmUnlocked=true;p1.weapon={id:"pulse",power:1,delay:1,shots:1,pierce:0,ttl:18,element:"energy"};p1.mana=20;
        const checkpoint=captureFloorEntryCheckpoint();
        assert(checkpoint&&saveFloorCheckpoint(false),"save actual floor-entry checkpoint");
        place(1);const initialAmmo=p1.mana,beforeMelee=balance();
        assert(firePlayer(p1,dir)===true,"canonical FIRE delegates adjacent scenery to melee");
        assert(!blocker()&&decor()?.destroyed&&decor().hp===0,"melee destroyed real native prop");
        assert(p1.mana===initialAmmo&&bullets.length===0,"melee no ammo or bullet");
        assert(W.walkable(world.map,identity.x,identity.y,host),"melee collision released");
        assertBreakEconomy(beforeMelee,"melee");
        const saved=PGR.loadCheckpoint();assert(saved?.floor===run.floor,"saved floor entry");
        run=saved.run;p1=saved.player;score=saved.score;playMode="solo";mode="playing";
        startWorld(PGR.floorSeed(run),false,true,true);mode="playing";
        assert(blocker()?.hp===identity.hp&&decor()&&!decor().destroyed,"restored entrance regenerates intact scenery");
        assert(blocker().x===identity.x&&blocker().y===identity.y,"deterministic regenerated placement");
        assert(!W.walkable(world.map,identity.x,identity.y,host),"restored collision");
        place(2);const beforeFire=balance(),ammo=p1.mana;
        assert(firePlayer(p1,dir)===true,"canonical ranged FIRE");
        assert(p1.mana===ammo-1&&bullets.length===1,"one round and actual projectile");
        stepProjectiles();stepProjectiles();
        assert(!blocker()&&decor()?.destroyed&&decor().hp===0,"actual projectile destroyed native prop");
        assert(bullets.length===0&&W.walkable(world.map,identity.x,identity.y,host),"projectile consumed and collision released");
        assertBreakEconomy(beforeFire,"projectile");
        PGR.clearCheckpoint();
        return {floor:run.floor,attempts,identity,melee:true,projectile:true,restoration:true};
      });
      assert.ok(result.melee&&result.projectile&&result.restoration,JSON.stringify(result));
      assert.deepEqual(errors,[],profile.name+" page exceptions");
      console.log("PASS R286 "+profile.name+" generated native scenery real combat and floor-entry restoration "+JSON.stringify(result));
    }finally{await context.close()}
  }
}finally{
  await browser.close();
  for(const socket of sockets)socket.destroy();
  await new Promise(resolve=>server.close(resolve));
}
