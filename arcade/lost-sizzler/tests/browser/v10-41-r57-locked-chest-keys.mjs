import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(here,"../../../..");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".ogg":"audio/ogg",".mp3":"audio/mpeg"};
const sockets=new Set();
const server=http.createServer((req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://local").pathname);
    const relative=pathname.endsWith("/")?`${pathname}index.html`:pathname;
    const file=path.resolve(repo,`.${relative}`);
    if(!file.startsWith(`${repo}${path.sep}`)&&file!==repo){res.writeHead(403).end("forbidden");return;}
    fs.readFile(file,(error,data)=>{
      if(error){res.writeHead(404,{connection:"close"}).end("not found");return;}
      res.writeHead(200,{"content-type":mime[path.extname(file).toLowerCase()]||"application/octet-stream","cache-control":"no-store",connection:"close"});
      res.end(data);
    });
  }catch(error){res.writeHead(500,{connection:"close"}).end(String(error));}
});
server.on("connection",socket=>{sockets.add(socket);socket.on("close",()=>sockets.delete(socket));});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage","--disable-background-networking","--autoplay-policy=no-user-gesture-required"]});

try{
  const context=await browser.newContext({viewport:{width:1560,height:800}});
  // This contract exercises the returning player's campaign, not first-run training.
  await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
  const page=await context.newPage();
  page.setDefaultTimeout(45000);
  const pageErrors=[];
  page.on("pageerror",error=>pageErrors.push(String(error?.stack||error)));

  await page.goto(`${origin}/arcade/lost-sizzler/`,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&Boolean(window.CCGLostSizzlerV141R56PlaytestCompletion)&&Boolean(document.getElementById("solo-btn")),null,{timeout:90000});
  await page.click("#solo-btn");
  await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&typeof mode!=="undefined"&&mode==="playing"&&Boolean(p1)&&Boolean(host)&&typeof tryChest==="function",null,{timeout:20000});

  // R144 browser acceptance: use the real running game, not a copied chest
  // handler. Foreground actors must own their visible tile before the hidden
  // chest's locked-key feedback can run; an uncovered chest must still warn.
  const chestVisibility=await page.evaluate(()=>{
    const original={
      chests:host.chests,enemies:host.enemies,stalker:host.stalker,
      guardian:host.guardian,blockingDecor:host.blockingDecor,
      deathCaches:host.deathCaches,shops:host.shops,
      trader:host.trader,startShop:host.startShop,rescue:host.rescue
    };
    const originalKeys=p1.bronzeKeys;
    const x=p1.x+1,y=p1.y;
    const chest={id:"r144-browser-visible-ownership",x,y,active:true,opened:false,locked:true,mimic:false,
      loot:{kind:"potion",amount:1,qty:1,rarity:"COMMON",name:"R144 Test Potion"}};
    const observations=[];
    try{
      host.chests=[chest];host.enemies=[];host.stalker=null;host.guardian=null;
      host.blockingDecor=[];host.deathCaches=[];host.shops=[];
      host.trader=null;host.startShop=null;host.rescue=null;
      p1.bronzeKeys=0;
      const inView=tileInRenderView(x,y,2);
      host.chests=[];
      const noChest=tryChest(p1,x,y);
      host.chests=[chest];
      const blockers=[
        ["ordinary enemy","enemies",[{x,y,alive:true}],[]],
        ["Count Loadula","stalker",{x,y,awake:true},null],
        ["Guardian","guardian",{x,y,alive:true},null],
        ["blocking furniture","blockingDecor",[{x,y,hp:2}],[]],
        ["death cache","deathCaches",[{x,y,active:true}],[]],
        ["merchant","shops",[{x,y,active:true}],[]],
        ["rescue NPC","rescue",{x,y,active:true},null]
      ];
      for(const [name,field,occupant,empty] of blockers){
        host[field]=occupant;
        const result=tryChest(p1,x,y);
        observations.push({name,result,feedback:chest._lockedFeedbackAt??null,
          opened:chest.opened,active:chest.active,keys:p1.bronzeKeys});
        host[field]=empty;
      }
      const uncovered=tryChest(p1,x,y);
      return{inView,noChest,observations,uncovered,
        warningAt:chest._lockedFeedbackAt??null,active:chest.active,
        opened:chest.opened,keys:p1.bronzeKeys};
    }finally{
      Object.assign(host,original);
      p1.bronzeKeys=originalKeys;
    }
  });
  assert.equal(chestVisibility.inView,true,"R144 browser chest must be within the actual camera");
  assert.equal(chestVisibility.noChest,true,"No chest at the target must not cause a key warning");
  for(const row of chestVisibility.observations){
    assert.equal(row.result,true,row.name+" must defer hidden chest interaction");
    assert.equal(row.feedback,null,row.name+" must not emit an invisible locked-key warning");
    assert.equal(row.active,true,row.name+" must preserve the chest for later");
    assert.equal(row.opened,false,row.name+" must not open an obscured chest");
    assert.equal(row.keys,0,row.name+" must not spend a key");
  }
  assert.equal(chestVisibility.uncovered,false,"A real adjacent uncovered locked chest must still refuse without a key");
  assert.ok(chestVisibility.warningAt>0,"The real uncovered locked chest must record its key warning");
  assert.equal(chestVisibility.active,true,"The warned chest must remain available to unlock");
  assert.equal(chestVisibility.opened,false,"A keyless attempt must not open the chest");

  const keyed=await page.evaluate(()=>{
    p1.bronzeKeys=2;
    p1.inventorySlots=6;
    p1.inventory=[];
    const row={id:"r57-locked-keyed",x:p1.x,y:p1.y,active:true,opened:false,locked:true,mimic:false,depth:4,loot:{kind:"potion",amount:1,qty:1,rarity:"SIZZLER",name:"SIZZLER Restoration Potion"}};
    host.chests=[row];
    const result=tryChest(p1,row.x,row.y);
    const count=(p1.inventory||[]).filter(item=>item.kind==="potion").reduce((n,item)=>n+Math.max(1,Number(item.qty)||1),0);
    return{result,opened:Boolean(row.opened),active:Boolean(row.active),keys:Number(p1.bronzeKeys||0),count};
  });
  assert.equal(keyed.result,true,`a locked chest with bronze keys and inventory space must open: ${JSON.stringify(keyed)}`);
  assert.equal(keyed.opened,true,`the keyed chest must be marked opened: ${JSON.stringify(keyed)}`);
  assert.equal(keyed.active,false,`the keyed chest must stop blocking the tile after opening: ${JSON.stringify(keyed)}`);
  assert.equal(keyed.keys,1,`a locked chest must consume exactly one bronze key: ${JSON.stringify(keyed)}`);
  assert.equal(keyed.count,1,`the keyed chest must deliver its reward exactly once immediately: ${JSON.stringify(keyed)}`);

  await page.waitForTimeout(700);
  const repeat=await page.evaluate(()=>{
    const row=host.chests[0];
    const beforeKeys=Number(p1.bronzeKeys||0);
    const beforeCount=(p1.inventory||[]).filter(item=>item.kind==="potion").reduce((n,item)=>n+Math.max(1,Number(item.qty)||1),0);
    const result=tryChest(p1,row.x,row.y);
    const afterCount=(p1.inventory||[]).filter(item=>item.kind==="potion").reduce((n,item)=>n+Math.max(1,Number(item.qty)||1),0);
    return{result,beforeKeys,afterKeys:Number(p1.bronzeKeys||0),beforeCount,afterCount,opened:Boolean(row.opened),active:Boolean(row.active)};
  });
  assert.equal(repeat.beforeCount,1,`the legacy delayed callback must not duplicate keyed chest loot: ${JSON.stringify(repeat)}`);
  assert.equal(repeat.afterCount,1,`revisiting an opened chest must not duplicate its loot: ${JSON.stringify(repeat)}`);
  assert.equal(repeat.afterKeys,repeat.beforeKeys,`revisiting an opened chest must not consume another bronze key: ${JSON.stringify(repeat)}`);
  assert.equal(repeat.opened,true);
  assert.equal(repeat.active,false);

  const held=await page.evaluate(()=>{
    p1.bronzeKeys=1;
    p1.inventorySlots=5;p1.inventoryCapacityVersion=2;p1.magicSacks=0;
    p1.inventory=Array.from({length:PGR.inventoryCapacity(p1)},(_,index)=>({kind:"torch",name:"Reserve Torch "+(index+1),qty:PGR.stackLimit({kind:"torch"},p1)}));
    if(PGR.inventoryCanAdd(p1,{kind:"potion",qty:1}))throw new Error("Full chest fixture has spare capacity");
    const row={id:"r57-locked-full",x:p1.x,y:p1.y,active:true,opened:false,locked:true,mimic:false,depth:2,loot:{kind:"potion",amount:1,qty:1,rarity:"COMMON",name:"COMMON Restoration Potion"}};
    host.chests=[row];
    const beforeQueue=toastQueue.length, retainedBefore=Boolean(retainedToast&&toastTimer>0);
    const result=tryChest(p1,row.x,row.y);
    return{result,opened:Boolean(row.opened),active:Boolean(row.active),keys:Number(p1.bronzeKeys||0),toast:String(document.getElementById("pickup-title")?.textContent||""),retained:Boolean(retainedToast),key:activeToastKey,retainedBefore,queued:toastQueue.slice(beforeQueue).map(entry=>({title:String(entry.title),text:String(entry.text),retain:Boolean(entry.retain)}))};
  });
  assert.equal(held.result,false,`a full Quick Inventory must hold the chest rather than lose its reward: ${JSON.stringify(held)}`);
  assert.equal(held.opened,false,`a held locked chest must remain unopened: ${JSON.stringify(held)}`);
  assert.equal(held.active,true,`a held locked chest must remain available for retry: ${JSON.stringify(held)}`);
  assert.equal(held.keys,1,`a held locked chest must not consume its bronze key before the reward can be collected: ${JSON.stringify(held)}`);
  const refusal=/INVENTORY FULL|CHEST HELD/i;
  // A retained earlier confirmation owns the actual banner until expiry.
  // Require a newly queued refusal, not a stale title, in that case, and
  // still require the actual player-visible message before the retry.
  if(!refusal.test(held.toast)){
    assert.equal(held.retainedBefore,true,`only a retained banner may defer the refusal: ${JSON.stringify(held)}`);
    assert.ok(held.queued.some(entry=>refusal.test(entry.title)&&entry.retain&&/Free a Quick Inventory slot|Free enough space/i.test(entry.text)),`the refusal must be newly queued with actionable feedback: ${JSON.stringify(held)}`);
  }else{
    assert.equal(held.retained,true,`an immediately displayed refusal must retain its own timing: ${JSON.stringify(held)}`);
    assert.match(held.key,/^chest-held:/);
  }
  // The actionable refusal must survive actual animation frames, not simply
  // appear synchronously during the chest call and be replaced next tick.
  const visiblyRetained=()=>{
    const rail=UI.toast,style=rail&&getComputedStyle(rail);
    return /INVENTORY FULL|CHEST HELD/i.test(UI.toastTitle?.textContent||"")&&
      retainedToast===true&&rail?.classList.contains("show")&&
      style.display!=="none"&&style.visibility!=="hidden"&&Number(style.opacity)>0;
  };
  try{await page.waitForFunction(visiblyRetained,null,{timeout:30000});}
  catch(error){
    const state=await page.evaluate(()=>({title:UI.toastTitle?.textContent,timer:toastTimer,
      retained:retainedToast,key:activeToastKey,major:document.body.dataset.ccgMajorNotification,
      queue:toastQueue.map(({title,retain,key})=>({title,retain,key})),className:UI.toast?.className,
      display:getComputedStyle(UI.toast).display,visibility:getComputedStyle(UI.toast).visibility}));
    throw new Error("R57 real retained refusal never became visible: "+JSON.stringify(state),{cause:error});
  }
  const feedback=await page.evaluate(()=>{
    showToast("R57 ORDINARY FOLLOW-UP","The retained refusal should own the banner.","cyan",6000);
    return{title:String(UI.toastTitle?.textContent||""),text:String(UI.toastText?.textContent||""),retained:retainedToast,queued:toastQueue.some(entry=>entry.title==="R57 ORDINARY FOLLOW-UP")};
  });
  assert.match(feedback.title,refusal,`ordinary feedback must not replace the retained chest refusal: ${JSON.stringify(feedback)}`);
  assert.match(feedback.text,/Free a Quick Inventory slot|Free enough space/i);
  assert.equal(feedback.retained,true);
  assert.equal(feedback.queued,true);
  await page.waitForTimeout(250);
  const visibleRefusal=await page.evaluate(()=>({title:String(UI.toastTitle?.textContent||""),shown:UI.toast?.classList.contains("show")&&getComputedStyle(UI.toast).display!=="none"&&getComputedStyle(UI.toast).visibility!=="hidden"&&Number(getComputedStyle(UI.toast).opacity)>0,retained:retainedToast}));
  assert.match(visibleRefusal.title,refusal,`the refusal must explain why the keyed chest did not open: ${JSON.stringify({held,visibleRefusal})}`);
  assert.equal(visibleRefusal.shown,true);assert.equal(visibleRefusal.retained,true);

  // Independent review reproduced a queued refusal lost behind ordinary
  // feedback. Recreate that ordering using the real still-locked chest,
  // then advance precisely to the original retained banner's expiry.
  const interruption=await page.evaluate(()=>{
    const row=host.chests[0],beforeKeys=p1.bronzeKeys;
    // Finish the already verified refusal before starting a separate queue-order case.
    updateToast(toastTimer+1);
    showToast("R57 PRIOR RETAINED CONFIRMATION","An earlier reward owns the banner.","gold",6000,{retain:true});
    showToast("R57 COLLISION","Ordinary feedback is already queued.","cyan",6000);
    const result=tryChest(p1,row.x,row.y);
    const before=toastQueue.map(entry=>({title:entry.title,retain:entry.retain}));
    const prior=UI.toastTitle.textContent;
    updateToast(toastTimer+1);
    const afterExpiry=UI.toastTitle.textContent;
    showToast("R57 DOOR CLOSED","An ordinary interruption must not discard the refusal.","cyan",6000);
    return {result,beforeKeys,keys:p1.bronzeKeys,opened:row.opened,active:row.active,
      prior,before,afterExpiry,afterInterrupt:UI.toastTitle.textContent,
      retained:retainedToast,queued:toastQueue.map(entry=>entry.title)};
  });
  assert.equal(interruption.result,false);
  assert.equal(interruption.beforeKeys,interruption.keys);
  assert.equal(interruption.opened,false);assert.equal(interruption.active,true);
  assert.equal(interruption.prior,"R57 PRIOR RETAINED CONFIRMATION");
  assert.equal(interruption.before[0]?.title,"R57 COLLISION");
  assert.ok(interruption.before.slice(1).some(entry=>refusal.test(entry.title)&&entry.retain),
    `held refusal must have been queued after ordinary feedback: ${JSON.stringify(interruption)}`);
  assert.match(interruption.afterExpiry,refusal,`required feedback takes priority at expiry: ${JSON.stringify(interruption)}`);
  assert.match(interruption.afterInterrupt,refusal);
  assert.equal(interruption.retained,true);
  assert.ok(interruption.queued.includes("R57 DOOR CLOSED"));
  await page.waitForFunction(visiblyRetained,null,{timeout:30000});
  await page.waitForTimeout(250);
  assert.match(await page.locator("#pickup-title").textContent(),refusal);

  const retry=await page.evaluate(()=>{
    p1.inventory.pop();
    const row=host.chests[0];
    const result=tryChest(p1,row.x,row.y);
    const count=(p1.inventory||[]).filter(item=>item.kind==="potion").reduce((n,item)=>n+Math.max(1,Number(item.qty)||1),0);
    return{result,opened:Boolean(row.opened),active:Boolean(row.active),keys:Number(p1.bronzeKeys||0),count,staleAction:activeToastKey.includes(row.id)||toastQueue.some(entry=>entry.key?.includes(row.id))};
  });
  assert.equal(retry.staleAction,false,"a successful retry must retire only this chest warning");
  assert.equal(retry.result,true,`freeing one Quick Inventory slot must allow the same keyed chest to open: ${JSON.stringify(retry)}`);
  assert.equal(retry.opened,true);
  assert.equal(retry.active,false);
  assert.equal(retry.keys,0,`the successful retry must consume exactly the one retained bronze key: ${JSON.stringify(retry)}`);
  assert.equal(retry.count,1,`the successful retry must deliver the held reward once: ${JSON.stringify(retry)}`);

  await page.waitForTimeout(700);
  const retryAfterDelay=await page.evaluate(()=>(p1.inventory||[]).filter(item=>item.kind==="potion").reduce((n,item)=>n+Math.max(1,Number(item.qty)||1),0));
  assert.equal(retryAfterDelay,1,"the delayed legacy callback must not duplicate a retried keyed chest reward");
  assert.deepEqual(pageErrors,[],`locked bronze-key chest browser regression produced page errors: ${pageErrors.join("\n")}`);

  await context.close();
  console.log("Locked bronze-key chest open, key retention, full-inventory hold and retry browser regression passed.");
}finally{
  await browser.close();
  for(const socket of sockets)socket.destroy();
  await new Promise(resolve=>server.close(()=>resolve()));
}
