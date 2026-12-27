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


// Actual tutorial resume, real inventory actions, mobile touch and gait.
try{
 for(const spec of [{width:320,height:568,touch:true},{width:390,height:844,touch:true},{width:1280,height:800,touch:false}]){
  const context=await browser.newContext({viewport:{width:spec.width,height:spec.height},isMobile:spec.touch,hasTouch:spec.touch,deviceScaleFactor:1});
  await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
  await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
  const press=async l=>{await l.scrollIntoViewIfNeeded();await(spec.touch?l.tap():l.click())};
  const coach=page.locator(".r493-equipment-coach"),lead=coach.locator(".r493-practice-next");
  const status=async (n,next)=>{
   await page.waitForFunction(n=>host?.trainingFixture&&r493EquipmentPracticeStatus(host.trainingFixture).completed===n,n,{timeout:10000});
   assert.match(await coach.locator('[role="status"]').innerText(),new RegExp(n+"/4 complete"));
   assert.equal(await coach.locator("li.done").count(),n);
   assert.equal(await coach.locator('li[aria-current="step"]').count(),n===4?0:1);
   assert.match(await lead.innerText(),next);
   assert.equal(await lead.isEnabled(),true);
   const geom=await coach.evaluate(el=>{let r=el.getBoundingClientRect();return{width:innerWidth,left:r.left,right:r.right,scroll:el.scrollWidth,client:el.clientWidth,bottom:r.bottom,loadoutTop:document.getElementById("inventory-loadout").getBoundingClientRect().top}});
   assert.ok(geom.left>=-1&&geom.right<=geom.width+1&&geom.scroll<=geom.client+1&&geom.bottom<=geom.loadoutTop+1,JSON.stringify(geom));
  };
  const carried=async id=>page.locator('#inventory-list [data-r80-equip="'+await page.evaluate(id=>p1.inventory.findIndex(i=>i.trainingGearId===id),id)+'"]');
  const openInventory=async()=>{if(spec.touch)await press(page.locator('#v104-touch-controls [data-action="inventory"]'));else await page.keyboard.press("Tab");await page.waitForFunction(()=>mode==="inventory")};
  try{
   await page.goto(origin+"/arcade/c64-dungeon-carnage/",{waitUntil:"domcontentloaded"});
   await page.waitForFunction(()=>document.body.dataset.releaseReady==="true",null,{timeout:90000});
   // Seed only the existing session retry pointer; use the actual visible
   // Tutorial button and automatic guided-course transition.
   await page.evaluate(()=>{r491CourseRetryIndex=1});
   await press(page.locator("#tutorial-zone-btn"));await page.waitForSelector("#r491-training-dialogue");assert.match(await page.locator("#r491-training-dialogue").innerText(),/Lesson 2 of 21/);
   await press(page.getByRole("button",{name:"Begin practice",exact:true}));await page.waitForFunction(()=>mode==="playing"&&run.trainingChamber==="equipment-basics");
   assert.match(await page.evaluate(()=>UI.mission.textContent),/0\/4.*ITEMS.*Rare Scavenger Jacket/i);
   await openInventory();
   assert.equal(await coach.count(),1,"equipment checklist exists in real inventory");
   await status(0,/Equip Rare Scavenger Jacket/);
   assert.match(await page.locator('#r80-wearable-strip [data-r80-equip-slot="body"]').innerText(),/EQUIP JACKET/);
   assert.equal(await (await carried("rare-body")).evaluate(e=>e.classList.contains("r493-practice-action")),true);
   const drop=await page.evaluate(()=>{const ix=p1.inventory.findIndex(i=>i.trainingGearId==="rare-body"),before=p1.inventory.length;dropInventorySlot(p1,ix);return{before,after:p1.inventory.length,has:p1.inventory.some(i=>i.trainingGearId==="rare-body")}});assert.equal(drop.before,drop.after);assert.equal(drop.has,true);
   // Wrong order does not falsely credit a swap nor make the lesson impossible.
   await press(await carried("superior-body"));await status(0,/Equip Rare Scavenger Jacket/);
   await press(lead);await status(1,/Upgrade to Superior Archive Cuirass/);assert.equal(await page.evaluate(()=>p1.wearables.body.trainingGearId),"rare-body");
   await press(page.locator('#r80-wearable-strip [data-r80-unequip="body"]'));await status(0,/Equip Rare Scavenger Jacket/);
   await press(page.locator('#r80-wearable-strip [data-r80-equip-slot="body"]'));await status(1,/Upgrade to Superior Archive Cuirass/);
   assert.equal(await (await carried("superior-body")).evaluate(e=>e.classList.contains("r493-practice-action")),true);
   await press(await carried("superior-body"));await status(2,/Unequip Superior Archive Cuirass/);
   assert.equal(await page.locator('#r80-wearable-strip [data-r80-unequip="body"]').evaluate(e=>e.classList.contains("r493-practice-action")),true);
   await press(await carried("rare-body"));await status(1,/Upgrade to Superior Archive Cuirass/);
   await press(lead);await status(2,/Unequip Superior Archive Cuirass/);
   await press(lead);await status(3,/Use a Restoration Potion/);assert.equal(await page.evaluate(()=>p1.wearables.body),null);
   const n=await page.evaluate(()=>PGR.inventoryKindCount(p1,"potion"));await press(lead);await status(4,/Back to Game/);
   assert.equal(await page.evaluate(()=>PGR.inventoryKindCount(p1,"potion")),n-1);
   await press(lead);await page.waitForFunction(()=>mode==="questdialogue"&&run.trainingChamber==="merchant-basics"&&r491Course.index===2,null,{timeout:20000});
   console.log("EQUIPMENT LESSON actual UI 0–4/4, out-of-order recovery, next lesson PASS",spec);
   await page.evaluate(()=>quitToMenu());await press(page.locator("#solo-btn"));await page.waitForFunction(()=>mode==="playing"&&!run.tutorialSandbox);
   await openInventory();assert.equal(await coach.count(),0);assert.equal(await page.locator(".r493-practice-action").count(),0);assert.equal(await page.locator("#r492-quest-journal-toggle").isVisible(),true);
   await press(page.locator("#inventory-close-top"));await page.waitForFunction(()=>mode==="playing");
   // Actual installed renderer + actual frame art. Force quality/reduced-motion
   // states and exercise drawing a moving actor without changing game position.
   const frames=await page.evaluate(async()=>{
    const art=window.CCGDungeonPlayerFrameArt,quality=dungeonRenderQuality,reduced=dungeonReducedMotion,original={rx:p1.rx,ry:p1.ry,torchMs:p1.torchMs,dir:p1.dir};
    const rows=[];let active="",sample=null;
    window.CCGDungeonPlayerFrameArt={...art,draw(ctx,p,opts){
      const result=art.draw(ctx,p,opts);
      if(sample&&p===p1&&result&&opts.pose.state==="move"){
        Object.assign(sample,{active,key:result.key,now:opts.now,frame:opts.pose.frame,still:opts.still,x:opts.pose.x,y:opts.pose.y,flame:result.flame,freezeFlame:Boolean(opts.freezeFlame),expired:art.lastTorchOrigin(p,opts.now+101,C.tile)});
      }
      return result
    },lastTorchOrigin(p,now,tile){
      const origin=art.lastTorchOrigin(p,now,tile);
      if(sample&&p===p1)sample.lighting=origin;
      return origin
    }};
    try{
     for(const q of ["rich","reduced","severe","accessible"]){
      active=q;dungeonRenderQuality=()=>q==="accessible"?"severe":q;dungeonReducedMotion=()=>q==="accessible";
      for(let i=0;i<4;i++){
        // Sample both actual 125ms compact gait phases for each direction.
        // Fixed sleeps can alias when rendering/CI scheduling adds latency.
        // Use the real renderer clock and retain every sample for assertions.
        const compact=q==="reduced"||q==="severe",observed=new Set();
        for(let attempt=0;attempt<(compact?12:1);attempt++){
          sample={direction:i};p1.torchMs=120000;p1.dir=[{x:1,y:0},{x:0,y:1},{x:-1,y:0},{x:0,y:-1}][i];
          p1.rx=p1.x-.5;p1.ry=p1.y;drawPlayer(p1);drawDynamicLighting();
          rows.push(sample);if(Number.isFinite(sample.frame))observed.add(sample.frame);
          sample=null;p1.rx=original.rx;p1.ry=original.ry;
          if(compact&&observed.has(0)&&observed.has(4))break;
          await new Promise(r=>setTimeout(r,compact?Math.max(12,125-(performance.now()%125)+12):132));
        }
      }
     }
    }finally{dungeonRenderQuality=quality;dungeonReducedMotion=reduced;window.CCGDungeonPlayerFrameArt=art;Object.assign(p1,original)}
    return rows;
   });
   for(const quality of ["reduced","severe"]){
     const rows=frames.filter(r=>r.active===quality&&!r.still);
     assert.ok(rows.every(r=>Number.isFinite(r.now)&&r.frame===(Math.floor(r.now/125)%2?4:0)&&r.x===0&&r.y===0),JSON.stringify(rows));
     for(let direction=0;direction<4;direction++){
       const samples=rows.filter(r=>r.direction===direction);
       assert.deepEqual([...new Set(samples.map(r=>r.frame))].sort(),[0,4],quality+" direction "+direction+": "+JSON.stringify(samples));
       assert.ok(new Set(samples.map(r=>r.key)).size>=2,"distinct actor art for both gait phases");
     }
   }
   assert.ok(frames.length>=24&&frames.length<=104);
   for(const quality of ["rich","accessible"])assert.deepEqual(frames.filter(r=>r.active===quality).map(r=>r.direction),[0,1,2,3]);
   for(const row of frames){
     assert.ok(row.flame&&row.lighting,"actual dynamic lighting must use a fresh rendered torch anchor: "+JSON.stringify(row));
     assert.deepEqual(row.lighting,{flameX:row.flame.x,flameY:row.flame.y});
     assert.equal(row.expired,null,"stale flame position still expires");
     assert.equal(row.freezeFlame,["reduced","severe"].includes(row.active));
   }
   const accessible=frames.filter(r=>r.active==="accessible");assert.ok(accessible.length>=4&&accessible.every(r=>r.still&&r.frame===0));
   assert.deepEqual(errors,[]);console.log("CAMPAIGN ISOLATION + adaptive gait and reduced motion PASS",spec);
  }finally{await context.close()}
 }
}finally{await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
