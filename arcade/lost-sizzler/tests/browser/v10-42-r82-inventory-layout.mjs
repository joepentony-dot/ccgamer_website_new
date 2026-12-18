import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(here,"../../../..");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",".wav":"audio/wav",".mp3":"audio/mpeg",".ogg":"audio/ogg"};
const sockets=new Set();
const server=http.createServer((req,res)=>{
  try{
    const url=new URL(req.url,"http://local"),pathname=decodeURIComponent(url.pathname),relative=pathname.endsWith("/")?`${pathname}index.html`:pathname,file=path.resolve(repo,`.${relative}`);
    if(!file.startsWith(`${repo}${path.sep}`)&&file!==repo){res.writeHead(403).end("forbidden");return}
    fs.readFile(file,(error,data)=>{if(error){res.writeHead(404,{connection:"close"}).end("not found");return}res.writeHead(200,{"content-type":mime[path.extname(file).toLowerCase()]||"application/octet-stream","cache-control":"no-store",connection:"close"});res.end(data)});
  }catch(error){res.writeHead(500,{connection:"close"}).end(String(error))}
});
server.on("connection",socket=>{sockets.add(socket);socket.on("close",()=>sockets.delete(socket))});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage","--disable-background-networking","--autoplay-policy=no-user-gesture-required"]});

const before=(a,b,tolerance=2)=>a&&b&&a.bottom<=b.top+tolerance;
const inside=(child,parent,tolerance=2)=>child&&parent&&child.left>=parent.left-tolerance&&child.right<=parent.right+tolerance&&child.top>=parent.top-tolerance&&child.bottom<=parent.bottom+tolerance;

async function audit(viewport,label){
  const context=await browser.newContext({viewport});
  await context.addInitScript(()=>{try{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true")}catch(_){}});
  const page=await context.newPage();
  page.setDefaultTimeout(60000);
  const errors=[];
  page.on("pageerror",error=>errors.push(String(error?.stack||error)));

  await page.goto(`${origin}/arcade/lost-sizzler/?r82-inventory-layout=${label}`,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.body.dataset.releaseReady==="true");
  await page.click("#solo-btn");
  await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&mode==="playing"&&Boolean(p1),null,{timeout:20000});
  await page.keyboard.press("Tab");
  await page.waitForFunction(()=>mode==="inventory"&&!document.getElementById("inventory-panel")?.classList.contains("hidden"));
  await page.waitForFunction(()=>Boolean(document.getElementById("r80-wearable-strip")));
  await page.waitForTimeout(100);

  // R145: the actual live TAB inventory must derive the sack count and
  // resulting stack capacities from the same player state as pickup/Continue.
  for(const tier of [0,1,2,3]){
    const sacks=await page.evaluate(value=>{
      p1.magicSacks=value;
      renderInventoryPanel();
      const readout=document.querySelector("#inventory-loadout [data-r71-magic-sacks]");
      return{
        tier:window.CCGProgression.magicSackTier(p1),
        text:readout?.textContent||"",
        aria:readout?.getAttribute("aria-label")||"",
        attribute:readout?.getAttribute("data-r71-magic-sacks"),
        potionCap:window.CCGProgression.stackLimit({kind:"potion"},p1),
        torchCap:window.CCGProgression.stackLimit({kind:"torch"},p1)
      };
    },tier);
    assert.equal(sacks.tier,tier,`${label} sack tier ${tier} must be canonical`);
    assert.equal(sacks.attribute,String(tier),`${label} tier ${tier} must be exposed in live DOM`);
    assert.ok(sacks.text.includes(`MAGIC SACKS ${tier}/3`),`${label} live inventory must show tier ${tier}`);
    assert.ok(sacks.text.includes("MAP "),`${label} live utility must retain visible map progress`);
    assert.ok(sacks.aria.includes(`Potions ${sacks.potionCap} per stack`),`${label} accessible potion stack must reflect tier ${tier}`);
    assert.ok(sacks.aria.includes(`Torches ${sacks.torchCap}`),`${label} accessible torch stack must reflect tier ${tier}`);
    assert.ok(sacks.aria.includes("Ward-Break Charges remain limited to one carried charge"),`${label} must not misrepresent Ward-Break charge stacking`);
  }
  await page.evaluate(()=>{p1.magicSacks=0;renderInventoryPanel()});

  assert.equal(await page.locator("#inventory-loadout .r345-xp-track").count(),1);
  assert.equal(await page.locator("#r80-wearable-strip .r345-gear-icon").count(),5);
  const layout=await page.evaluate(()=>{
    const rect=selector=>{
      const node=document.querySelector(selector),r=node?.getBoundingClientRect();
      return r?{left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}:null;
    };
    const metrics=selector=>{
      const node=document.querySelector(selector);
      if(!node)return null;
      const style=getComputedStyle(node);
      return{scrollHeight:node.scrollHeight,clientHeight:node.clientHeight,scrollWidth:node.scrollWidth,clientWidth:node.clientWidth,overflowY:style.overflowY,overflowX:style.overflowX};
    };
    return{
      viewport:{width:document.documentElement.clientWidth,height:document.documentElement.clientHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight},
      overlay:rect("#inventory-panel"),
      panel:rect("#inventory-panel .inventory-panel.r71-inventory-panel"),
      layout:rect("#inventory-panel .r71-inventory-layout"),
      objective:rect("#inventory-objective"),
      loadout:rect("#inventory-loadout"),
      list:rect("#inventory-list"),
      head:rect("#inventory-loadout .r71-loadout-head"),
      board:rect("#inventory-loadout .r71-equipment-board"),
      wearables:rect("#r80-wearable-strip"),
      stats:rect("#inventory-loadout .r71-stat-strip"),
      relics:rect("#inventory-loadout .r71-relic-strip"),
      panelMetrics:metrics("#inventory-panel .inventory-panel.r71-inventory-panel"),
      loadoutMetrics:metrics("#inventory-loadout"),
      listMetrics:metrics("#inventory-list")
    };
  });

  assert.deepEqual(errors,[],`${label} inventory launch must have no uncaught browser errors: ${errors.join("\n")}`);
  for(const key of ["panel","layout","objective","loadout","list","head","board","wearables","stats","relics"])assert.ok(layout[key],`${label} ${key} must exist: ${JSON.stringify(layout)}`);

  assert.ok(inside(layout.panel,{left:0,top:0,right:layout.viewport.width,bottom:layout.viewport.height},2),`${label} inventory panel must fit inside the viewport: ${JSON.stringify(layout)}`);
  assert.ok(before(layout.objective,layout.loadout),`${label} objective must finish above loadout: ${JSON.stringify(layout)}`);
  assert.ok(before(layout.objective,layout.list),`${label} objective must finish above carried inventory: ${JSON.stringify(layout)}`);
  assert.ok(layout.loadout.right<=layout.list.left+2,`${label} loadout and carried inventory columns must not overlap: ${JSON.stringify(layout)}`);
  assert.ok(layout.loadout.bottom<=layout.layout.bottom+2,`${label} loadout must remain inside inventory layout: ${JSON.stringify(layout)}`);
  assert.ok(layout.list.bottom<=layout.layout.bottom+2,`${label} carried inventory must remain inside inventory layout: ${JSON.stringify(layout)}`);

  const ordered=[layout.head,layout.board,layout.wearables,layout.stats,layout.relics];
  for(let i=0;i<ordered.length-1;i++)assert.ok(before(ordered[i],ordered[i+1],3),`${label} loadout sections ${i} and ${i+1} overlap: ${JSON.stringify(layout)}`);

  for(const [name,metrics] of [["panel",layout.panelMetrics],["loadout",layout.loadoutMetrics],["inventory",layout.listMetrics]]){
    assert.ok(metrics,`${label} ${name} metrics must exist`);
    assert.ok(metrics.scrollHeight<=metrics.clientHeight+2,`${label} ${name} must not need a vertical scrollbar: ${JSON.stringify(metrics)}`);
    assert.ok(metrics.scrollWidth<=metrics.clientWidth+2,`${label} ${name} must not need a horizontal scrollbar: ${JSON.stringify(metrics)}`);
  }
  assert.ok(layout.viewport.scrollWidth<=layout.viewport.width+2&&layout.viewport.scrollHeight<=layout.viewport.height+2,`${label} inventory overlay must not create page scrollbars: ${JSON.stringify(layout.viewport)}`);

  // R219: verify the actual starting and fully expanded capacity, including
  // both final slots with real item art and the original modal action owner.
  const expanded=await page.evaluate(()=>{
    const starting=CCGProgression.inventoryCapacity(p1);
    const locked=document.querySelectorAll("#inventory-list .inventory-slot.locked").length;
    p1.inventoryCapacityVersion=2;
    p1.inventorySlots=C.player.inventorySlots;
    p1.inventory=Array.from({length:8},(_,i)=>({kind:"wearable",slot:"head",name:"TEST GEAR "+(i+1),rarity:"COMMON",qty:1}));
    renderInventoryPanel();sync();
    const list=document.querySelector("#inventory-list");
    const nodes=[...list.querySelectorAll(".inventory-slot")];
    return {starting,locked,capacity:CCGProgression.inventoryCapacity(p1),count:nodes.length,
      filled:nodes.filter(n=>n.classList.contains("filled")).length,
      last:nodes.at(-1)?.querySelector(".inventory-slot-copy>span")?.textContent,
      lastActions:!!nodes.at(-1)?.querySelector('[data-info="7"]')&&!!nodes.at(-1)?.querySelector('[data-drop="7"]'),
      lastEquipmentAction:!!nodes.at(-1)?.querySelector('[data-r80-equip="7"]'),
      quickCount:document.querySelectorAll("#quick-slots .quick-slot").length};
  });
  assert.equal(expanded.starting,5,`${label} new run starts with five slots`);
  assert.equal(expanded.locked,3,`${label} three purchasable positions must remain locked`);
  assert.equal(expanded.capacity,8,`${label} full expansion opens eight slots`);
  assert.equal(expanded.count,8,`${label} modal must show eight positions`);
  assert.equal(expanded.filled,8,`${label} modal must show all eight carried items`);
  assert.match(expanded.last||"",/TEST GEAR 8/i,`${label} eighth item label must survive presentation`);
  assert.equal(expanded.lastActions,true,`${label} eighth slot must retain inspect and drop actions`);
  assert.equal(expanded.lastEquipmentAction,true,`${label} eighth wearable must be equippable`);
  assert.equal(expanded.quickCount,8,`${label} full capacity must reach quick belt`);
  await page.evaluate(()=>{p1.inventory=[];p1.inventorySlots=C.player.startingInventorySlots;renderInventoryPanel();sync()});

  // Real browser interaction: R147 lets a player equip and replace armour
  // from the loadout slot, not just from the carried-item action row.
  await page.evaluate(()=>{
    p1.inventory=[{kind:"wearable",slot:"head",name:"COMMON SCOUT HOOD",rarity:"COMMON",armourBonus:0}];
    p1.wearables={head:null,hands:null,feet:null};
    renderInventoryPanel()
  });
  const firstEquip=page.locator('[data-r80-equip-slot="head"]');
  await firstEquip.waitFor({state:"visible"});
  assert.match(await firstEquip.getAttribute("aria-label"),/COMMON SCOUT HOOD/,`${label} action must name the carried item`);
  await firstEquip.click();
  const equipped=await page.evaluate(()=>({name:p1.wearables?.head?.name,inventory:p1.inventory.map(item=>item.name),slotLabel:document.querySelector('[data-r80-slot="head"] b')?.textContent}));
  assert.equal(equipped.name,"COMMON SCOUT HOOD",`${label} direct Head equip must change canonical state`);
  assert.equal(equipped.slotLabel,"COMMON SCOUT HOOD",`${label} equipment panel must update after equip`);
  assert.equal(equipped.inventory.length,0,`${label} equipped item must leave carried inventory`);
  await page.evaluate(()=>{
    p1.inventory=[{kind:"wearable",slot:"head",name:"ENCHANTED WARDEN CIRCLET",rarity:"GOLD MEDAL",armourBonus:3,sightBonus:1}];
    renderInventoryPanel()
  });
  await page.locator('[data-r80-equip-slot="head"]').click();
  const swapped=await page.evaluate(()=>({name:p1.wearables?.head?.name,inventory:p1.inventory.map(item=>item.name),cap:CCGProgression.armourCap(p1)}));
  assert.equal(swapped.name,"ENCHANTED WARDEN CIRCLET",`${label} direct slot swap must equip selected higher-tier gear`);
  assert.deepEqual(swapped.inventory,["COMMON SCOUT HOOD"],`${label} replaced item must return exactly once`);
  assert.ok(swapped.cap>=15,`${label} enchanted gear must increase armour capacity`);
  assert.deepEqual(errors,[],`${label} direct wearable interaction must not throw browser errors`);

  await context.close();
}

async function auditMobileWearable(){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  // Match the desktop inventory checks: disable the unrelated first-run
  // tutorial before navigation, while retaining a real touch-driven equip.
  await context.addInitScript(()=>{try{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true")}catch(_){}});
  const page=await context.newPage();page.setDefaultTimeout(60000);
  await page.goto(`${origin}/arcade/lost-sizzler/?r147-mobile-wearable`,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.body.dataset.releaseReady==="true");
  await page.locator("#solo-btn").click();
  await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&mode==="playing"&&Boolean(p1),null,{timeout:20000});
  await page.evaluate(()=>{
    p1.inventory=[{kind:"wearable",slot:"feet",name:"MOBILE RUNNER BOOTS",rarity:"SIZZLER",armourBonus:2,moveFactor:.95}];
    renderInventoryPanel();
    document.getElementById("inventory-panel").classList.remove("hidden");
    mode="inventory"
  });
  const button=page.locator('[data-r80-equip-slot="feet"]');
  await button.waitFor({state:"visible"});
  await button.tap();
  const result=await page.evaluate(()=>({name:p1.wearables?.feet?.name,inventory:p1.inventory.length,button:document.querySelector('[data-r80-unequip="feet"]')?.textContent}));
  assert.equal(result.name,"MOBILE RUNNER BOOTS","mobile touch action must equip canonical Feet gear");
  assert.equal(result.inventory,0,"mobile equip must remove carried item");
  assert.equal(result.button,"UNEQUIP","mobile loadout must offer a reversible action");
  await context.close();
}

async function auditKeyboardWearable(){
  const context=await browser.newContext({viewport:{width:1366,height:768}});
  await context.addInitScript(()=>{try{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true")}catch(_){}});
  const page=await context.newPage();page.setDefaultTimeout(60000);
  const errors=[];page.on("pageerror",error=>errors.push(String(error?.stack||error)));
  await page.goto(`${origin}/arcade/lost-sizzler/?r147-keyboard-wearable`,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.body.dataset.releaseReady==="true");
  await page.locator("#solo-btn").click();
  await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&mode==="playing"&&Boolean(p1),null,{timeout:20000});
  await page.evaluate(()=>{
    p1.inventory=[{kind:"wearable",slot:"head",name:"KEYBOARD SCOUT HOOD",rarity:"COMMON",armourBonus:0}];
    p1.wearables={head:null,hands:null,feet:null};
    renderInventoryPanel()
  });
  // All interaction from this point is through real physical keyboard events.
  // No test-side focus(), click(), synthetic key dispatch or DOM activation.
  await page.keyboard.press("Tab");
  await page.waitForFunction(()=>mode==="inventory"&&!document.getElementById("inventory-panel").classList.contains("hidden"));
  assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute("data-r80-equip-slot")),"head","opening TAB must focus a genuine wearable slot action");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(()=>p1.wearables?.head?.name),"KEYBOARD SCOUT HOOD","physical Enter must equip carried Head wearable");
  assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute("data-r80-unequip")),"head","loadout rerender must preserve keyboard focus after equip");
  await page.evaluate(()=>{
    p1.inventory=[{kind:"wearable",slot:"head",name:"KEYBOARD WARDEN CIRCLET",rarity:"GOLD MEDAL",armourBonus:3,sightBonus:1}];
    renderInventoryPanel()
  });
  assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute("data-r80-equip-slot")),"head","a carried upgrade must remain keyboard reachable after rerender");
  await page.keyboard.press("Enter");
  const swapped=await page.evaluate(()=>({name:p1.wearables?.head?.name,carried:p1.inventory.map(item=>item.name),cap:CCGProgression.armourCap(p1)}));
  assert.equal(swapped.name,"KEYBOARD WARDEN CIRCLET","physical Enter must swap to stronger Head wearable");
  assert.deepEqual(swapped.carried,["KEYBOARD SCOUT HOOD"],"keyboard swap must return previous wearable exactly once");
  assert.ok(swapped.cap>=15,"keyboard swap must update canonical armour cap");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(()=>mode),"inventory","Tab must navigate the inventory rather than closing it");
  assert.equal(await page.evaluate(()=>document.getElementById("inventory-panel").contains(document.activeElement)),true,"Tab must keep keyboard focus inside inventory");
  await page.keyboard.press("Shift+Tab");
  assert.equal(await page.evaluate(()=>mode),"inventory","Shift+Tab must navigate without leaving inventory");
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(()=>mode),"playing","Escape must close the keyboard inventory and return to play");
  assert.deepEqual(errors,[],"physical keyboard equip/swap must not throw browser errors");
  await context.close();
}

try{
  await audit({width:1664,height:936},"standard-desktop");
  await audit({width:1366,height:768},"short-desktop");
  await audit({width:1280,height:720},"low-height-desktop");
  await auditMobileWearable();
  await auditKeyboardWearable();
  console.log("Dungeon Carnage R82 inventory viewport-fit and R147 desktop/mobile/physical-keyboard equip/swap passed.");
}finally{
  await browser.close();
  for(const socket of sockets)socket.destroy();
  await new Promise(resolve=>server.close(()=>resolve()));
}
