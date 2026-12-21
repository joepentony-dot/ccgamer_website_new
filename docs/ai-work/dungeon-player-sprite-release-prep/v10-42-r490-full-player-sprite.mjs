// PREPARED HOSTED BROWSER CONTRACT; not executed in this local environment.
// Move into arcade/lost-sizzler/tests/browser only with fresh successor runtime.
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
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage","--disable-background-networking","--autoplay-policy=no-user-gesture-required"]});
async function setup(route,viewport,reduce=false){
  const context=await browser.newContext({viewport,reducedMotion:reduce?"reduce":"no-preference"});
  const page=await context.newPage();page.setDefaultTimeout(45000);
  const errors=[];page.on("pageerror",err=>errors.push(String(err.stack||err)));
  await page.goto(origin+route,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&Boolean(window.CCGDungeonPlayerFrameArt)&&Boolean(document.getElementById("solo-btn")),null,{timeout:90000});
  await page.click("#solo-btn");
  await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&typeof mode!=="undefined"&&mode==="playing"&&Boolean(p1)&&Boolean(host)&&window.CCGDungeonPlayerFrameArt.diagnostics().draws>0,null,{timeout:25000});
  // Actual generated playable floor, before introducing any fixture objects.
  const placement=await page.evaluate(()=>{
    const forbidden=SYS.lootForbiddenCells(host),doorKeys=new Set((host.doors||[]).map(d=>d.x+","+d.y));
    const pickups=(host.items||[]).filter(i=>i.active!==false&&(doorKeys.has(i.x+","+i.y)||forbidden.has(i.x+","+i.y)));
    const missingWind=(host.spiderNest?.corridorCells||[]).filter(q=>!forbidden.has(q.x+","+q.y));
    const syntheticWindReserved=SYS.lootForbiddenCells({spiderNest:{corridorCells:[{x:987,y:654}]}}).has("987,654");
    let clearanceViolations=0;
    for(const h of host.hazardRooms||[])for(const q of h.cells||[])for(const d of host.doors||[])if(Math.abs(q.x-d.x)+Math.abs(q.y-d.y)<=2)clearanceViolations++;
    return{owner:typeof SYS.r490RepairDoorwayPickups==="function"&&typeof SYS.r490EnsureSafeEmergencyGallery==="function",pickups:pickups.map(i=>i.id),unresolved:host.r490DoorwayPickupRepair?.unresolved||[],clearanceViolations,missingWind,syntheticWindReserved};
  });
  assert.equal(placement.owner,true,"combined placement owners installed");
  assert.deepEqual(placement.pickups,[],"actual generated floor pickup safety");
  assert.deepEqual(placement.unresolved,[],"actual generated floor unresolved doorway safety");
  assert.equal(placement.clearanceViolations,0,"actual generated floor gallery threshold clearance");
  assert.deepEqual(placement.missingWind,[],"all generated wind cells reserved");
  assert.equal(placement.syntheticWindReserved,true,"wind exclusion installed even on floors without a wind tunnel");
  await page.evaluate(()=>{
    const actual=window.CCGDungeonPlayerFrameArt,proof={rows:[],oldOverlays:0};window.__ccgSpriteBrowserProof=proof;
    window.CCGDungeonPlayerFrameArt={...actual,draw(ctx,p,options){
      const result=actual.draw(ctx,p,options);
      if(p===p1&&result){proof.rows.push({key:result.key,pose:options.pose.state,phase:options.pose.frame,still:options.still,flame:result.flame,muzzle:result.muzzle,torch:p.torchMs,armor:p.armor,at:performance.now()});if(proof.rows.length>160)proof.rows.shift()}
      return result
    }};
    const overlay=drawPlayerEquipmentOverlay;drawPlayerEquipmentOverlay=function(p,...args){if(p===p1)proof.oldOverlays++;return overlay(p,...args)};
    // Test-only isolated run state, never production or a user's save.
    p1.inventory=[];p1.wearables={};p1.armor=0;p1.torchMs=0;p1.firearmUnlocked=false;
  });
  await page.waitForFunction(()=>window.__ccgSpriteBrowserProof.rows.some(x=>x.key.split("|")[0]==="00000"&&!x.flame));
  return{page,context,errors};
}
async function collectAndEquip(page){
  const result=await page.evaluate(()=>{
    const api=window.CCGLostSizzlerV142R80WearableEquipment;
    const item={kind:"wearable",slot:"body",rarity:"SIZZLER",name:"SUPERIOR ARCHIVE CUIRASS",qty:1,...api.effectValues("body","SIZZLER")};
    const spawn=(kind,extra={})=>{const i={id:"r490-"+kind+"-"+host.revision,x:p1.x,y:p1.y,active:true,kind,...extra};host.items.push(i);return i};
    const protective=spawn("armour"),armorBefore=p1.armor;requestCollect(protective,p1);
    const gear=spawn("armour",{carriedItem:item}),gearCollected=requestCollect(gear,p1),index=p1.inventory.findIndex(x=>x.name===item.name);
    return{armorBefore,armorAfter:p1.armor,protectionCollected:!protective.active,gearCollected,index,gearInactive:!gear.active,stillCarried:!p1.wearables.body};
  });
  assert.ok(result.protectionCollected&&result.armorAfter>result.armorBefore&&result.gearCollected&&result.gearInactive&&result.index>=0&&result.stillCarried,JSON.stringify(result));
  await page.waitForFunction(()=>window.__ccgSpriteBrowserProof.rows.some(x=>x.armor>0&&x.key.split("|")[0]==="00000"&&Number(x.key.split("|").at(-1))>0));
  const equip=await page.evaluate(()=>{const api=window.CCGLostSizzlerV142R80WearableEquipment,index=p1.inventory.findIndex(x=>x.name==="SUPERIOR ARCHIVE CUIRASS");return api.equipWearable(p1,index)});
  assert.equal(equip,true);
  await page.waitForFunction(()=>window.__ccgSpriteBrowserProof.rows.some(x=>x.key.split("|")[0]==="03000"&&x.key.split("|").at(-1)==="0"));
  const torch=await page.evaluate(()=>{const i={id:"r490-torch",x:p1.x,y:p1.y,kind:"torch",active:true};host.items.push(i);const before=p1.inventory.length;return{collected:requestCollect(i,p1),inactive:!i.active,lit:p1.torchMs>0,before,after:p1.inventory.length}});
  assert.ok(torch.collected&&torch.inactive&&torch.lit&&torch.before===torch.after,JSON.stringify(torch));
  await page.waitForFunction(()=>window.__ccgSpriteBrowserProof.rows.some(x=>x.key.split("|")[0]==="03000"&&x.flame&&x.torch>0));
  // Simulated final countdown value; the real simulation owns timer expiry.
  await page.evaluate(()=>{p1.torchMs=1});
  await page.waitForFunction(()=>p1.torchMs===0&&window.__ccgSpriteBrowserProof.rows.at(-1)?.flame===null);
  await page.evaluate(()=>{PGR.inventoryAdd(p1,{kind:"torch",name:"Reserve Torch",qty:1});useUtility(p1)});
  await page.waitForFunction(()=>p1.torchMs>0&&window.__ccgSpriteBrowserProof.rows.at(-1)?.flame);
  assert.equal(await page.evaluate(()=>window.CCGLostSizzlerV142R80WearableEquipment.unequipWearable(p1,"body")),true);
  await page.waitForFunction(()=>window.__ccgSpriteBrowserProof.rows.at(-1)?.key.split("|")[0]==="00000");
}
try{
  const desktop=await setup("/arcade/lost-sizzler/",{width:1560,height:800});
  await collectAndEquip(desktop.page);
  // Actual movement and attack owners in the running generated dungeon.
  const move=await desktop.page.evaluate(()=>{
    const before={x:p1.x,y:p1.y};
    for(const d of [{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}]){
      if(!W.playerWalkable(world.map,p1.x+d.x,p1.y+d.y,host))continue;
      movePlayer(p1,d.x,d.y,false);
      if(p1.x!==before.x||p1.y!==before.y)return true;
    }
    return false;
  });
  assert.equal(move,true,"generated starting room needs a legal movement");
  await desktop.page.waitForFunction(()=>window.__ccgSpriteBrowserProof.rows.some(x=>x.pose==="move"));
  await desktop.page.evaluate(()=>{p1.firearmUnlocked=false;queueAttack(p1)});
  await desktop.page.waitForFunction(()=>window.__ccgSpriteBrowserProof.rows.some(x=>x.pose==="melee"&&x.key.includes("archive-sword")));
  // Controlled firearm fixture; actual queued attack consumes ammo and draws firing frames.
  await desktop.page.waitForTimeout(350);
  const ammo=await desktop.page.evaluate(()=>{p1.firearmUnlocked=true;p1.weapon=baseWeapon();p1.mana=20;const ammo=p1.mana;const dir=[{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}].find(d=>!breakableFurnitureAhead(p1,d)&&W.playerWalkable(world.map,p1.x+d.x,p1.y+d.y,host));if(!dir)throw Error("No clear firing direction");queueAttack(p1,dir);return ammo});
  await desktop.page.waitForFunction(ammo=>p1.mana<ammo&&window.__ccgSpriteBrowserProof.rows.some(x=>x.pose==="fire"&&x.muzzle),ammo);
  const proof=await desktop.page.evaluate(()=>({old:window.__ccgSpriteBrowserProof.oldOverlays,diagnostics:window.CCGDungeonPlayerFrameArt.diagnostics()}));
  assert.equal(proof.old,0);assert.equal(proof.diagnostics.failures,0);assert.ok(proof.diagnostics.cacheSize<=proof.diagnostics.cacheLimit);assert.equal(proof.diagnostics.prefetchLimit,4);assert.ok(proof.diagnostics.prefetchPending<=proof.diagnostics.prefetchLimit);
  assert.deepEqual(desktop.errors,[]);await desktop.context.close();
  const mobile=await setup("/arcade/c64-dungeon-carnage/",{width:873,height:393},true);
  await collectAndEquip(mobile.page);
  await mobile.page.waitForFunction(()=>window.__ccgSpriteBrowserProof.rows.some(x=>x.still));
  const compact=await mobile.page.evaluate(()=>({old:window.__ccgSpriteBrowserProof.oldOverlays,diagnostics:window.CCGDungeonPlayerFrameArt.diagnostics()}));
  assert.equal(compact.old,0);assert.equal(compact.diagnostics.failures,0);assert.equal(compact.diagnostics.prefetchLimit,4);assert.ok(compact.diagnostics.prefetchPending<=compact.diagnostics.prefetchLimit);assert.deepEqual(mobile.errors,[]);await mobile.context.close();
  console.log("Whole player sprite: actual generated Solo, armour pickup/equip/unequip, torch collection/expiry/reserve, movement, melee/fire, alternate route compact/reduced motion passed.");
}finally{await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
