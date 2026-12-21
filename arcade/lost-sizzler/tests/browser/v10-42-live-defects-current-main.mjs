import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(here,"../../../..");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".ogg":"audio/ogg",".mp3":"audio/mpeg",".wav":"audio/wav"};
const sockets=new Set();
const server=http.createServer((req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://local").pathname),relative=pathname.endsWith("/")?`${pathname}index.html`:pathname,file=path.resolve(repo,`.${relative}`);
    if(!file.startsWith(`${repo}${path.sep}`)&&file!==repo){res.writeHead(403).end("forbidden");return}
    fs.readFile(file,(error,data)=>{if(error){res.writeHead(404,{connection:"close"}).end("not found");return}res.writeHead(200,{"content-type":mime[path.extname(file).toLowerCase()]||"application/octet-stream","cache-control":"no-store",connection:"close"});res.end(data)});
  }catch(error){res.writeHead(500,{connection:"close"}).end(String(error))}
});
server.on("connection",socket=>{sockets.add(socket);socket.on("close",()=>sockets.delete(socket))});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage","--disable-background-networking","--autoplay-policy=no-user-gesture-required"]});

async function prepareFire(page){
  return page.evaluate(()=>{
    p1.firearmUnlocked=true;p1.weapon=baseWeapon();p1.maxMana=Math.max(120,Number(p1.maxMana)||0);p1.mana=120;p1.hitStunMs=0;
    fire1=0;fireBuffer1=0;projectileCD=0;bullets.length=0;input.clear();
    return Number(p1.mana);
  });
}

async function sustainedFire(page,key,holdMs=900){
  const before=await prepareFire(page);
  await page.keyboard.down(key);
  await page.waitForTimeout(holdMs);
  await page.keyboard.up(key);
  await page.waitForTimeout(100);
  const after=await page.evaluate(()=>({mana:Number(p1.mana),held:Boolean(input.has("Space")),mode:String(mode),active:document.body.dataset.runActive}));
  assert.ok(after.mana<=before-2,`${key} hold must continue firing through the frame cadence, not stop after one direct keydown shot`);
  assert.equal(after.held,false,`${key} release must clear the canonical held-fire input`);
  assert.equal(after.mode,"playing",`${key} firing must leave gameplay active`);
  assert.equal(after.active,"true",`${key} firing must not deactivate the run`);
}

async function fullscreenKeyDoesNotFire(page){
  const beforeMana=await prepareFire(page);
  const before=await page.evaluate(()=>({
    fullscreen:Boolean(document.fullscreenElement),
    attackIntents:Number(window.CCGLostSizzlerV142R20LiveRegressionStability?.diagnostics?.attackIntents||0)
  }));
  assert.equal(before.fullscreen,true,"active Dungeon gameplay must already be fullscreen");
  await page.keyboard.press("f");
  await page.waitForTimeout(250);
  const after=await page.evaluate(()=>({
    mana:Number(p1.mana),
    fullscreen:Boolean(document.fullscreenElement),
    held:Boolean(input.has("Space")),
    keyFHeld:Boolean(window.CCGLostSizzlerV142AttackHoldLiveness?.held?.has?.("KeyF")),
    attackIntents:Number(window.CCGLostSizzlerV142R20LiveRegressionStability?.diagnostics?.attackIntents||0),
    mode:String(mode),
    active:String(document.body.dataset.runActive||"")
  }));
  assert.equal(after.fullscreen,true,"F must not deliberately drop an active run out of fullscreen");
  assert.equal(after.mana,beforeMana,"F fullscreen control must not spend ammunition");
  assert.equal(after.attackIntents,before.attackIntents,"F fullscreen control must not increment attack intents");
  assert.equal(after.held,false,"F fullscreen control must not hold canonical Space");
  assert.equal(after.keyFHeld,false,"F fullscreen control must not enter held-attack ownership");
  assert.equal(after.mode,"playing","F fullscreen control must leave gameplay active");
  assert.equal(after.active,"true","F fullscreen control must not deactivate the run");
}

try{
  const context=await browser.newContext({viewport:{width:1440,height:900}});
  await context.addInitScript(()=>{try{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true")}catch(_){}});
  const page=await context.newPage();
  page.setDefaultTimeout(60000);
  const errors=[];page.on("pageerror",error=>errors.push(String(error?.stack||error)));

  await page.goto(`${origin}/arcade/lost-sizzler/?live-defects-current-main=1`,{waitUntil:"domcontentloaded"});
  try{
    await page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&window.CCGLostSizzlerV142Bootstrap?.ready===true&&window.CCGLostSizzlerV142R58AuthoritativeFireCore?.gameplayOwnership===true&&window.CCGDungeonProgressionFoundation?.ready===true&&window.CCGLostSizzlerV142ArtefactShopStability?.isInstalled?.()===true,null,{timeout:90000});
  }catch(error){
    const readiness=await page.evaluate(()=>({
      releaseReady:String(document.body.dataset.releaseReady||""),
      gameReady:String(document.body.dataset.gameReady||""),
      bootstrap:{
        present:Boolean(window.CCGLostSizzlerV142Bootstrap),
        ready:Boolean(window.CCGLostSizzlerV142Bootstrap?.ready),
        failed:Boolean(window.CCGLostSizzlerV142Bootstrap?.failed),
        error:String(window.CCGLostSizzlerV142Bootstrap?.error||""),
        currentModule:String(window.CCGLostSizzlerV142Bootstrap?.currentModule||""),
        currentIndex:Number(window.CCGLostSizzlerV142Bootstrap?.currentIndex||0),
        loaded:Number(window.CCGLostSizzlerV142Bootstrap?.loaded?.length||0),
        totalModules:Number(window.CCGLostSizzlerV142Bootstrap?.totalModules||0)
      },
      authoritativeFire:{present:Boolean(window.CCGLostSizzlerV142R58AuthoritativeFireCore),gameplayOwnership:Boolean(window.CCGLostSizzlerV142R58AuthoritativeFireCore?.gameplayOwnership)},
      progressionFoundation:{
        present:Boolean(window.CCGDungeonProgressionFoundation),
        ready:Boolean(window.CCGDungeonProgressionFoundation?.ready)
      },
      artefactShop:{
        present:Boolean(window.CCGLostSizzlerV142ArtefactShopStability),
        installed:Boolean(window.CCGLostSizzlerV142ArtefactShopStability?.isInstalled?.())
      }
    }));
    console.error("DUNGEON_LIVE_DEFECT_READINESS_TIMEOUT "+JSON.stringify(readiness));
    throw error;
  }
  await page.waitForTimeout(1900);
  assert.equal(await page.locator(".v102-brand p").textContent(),"C64 DUNGEON CARNAGE — V10.42","late bootstrap restamps must retain the C64 Dungeon Carnage identity");

  await page.click("#solo-btn");
  await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&mode==="playing"&&Boolean(p1),null,{timeout:20000});

  await sustainedFire(page,"Space");
  await fullscreenKeyDoesNotFire(page);
  await sustainedFire(page,"Numpad0");

  await page.keyboard.press("KeyP");
  await page.waitForFunction(()=>mode==="paused");
  await page.keyboard.press("KeyP");
  await page.waitForFunction(()=>mode==="playing");
  await sustainedFire(page,"Space");

  const trade=await page.evaluate(()=>{
    const PGR=window.CCGProgression;
    p1.inventorySlots=5;p1.inventoryCapacityVersion=2;
    delete p1.banishmentEssence;
    p1.inventory=[
      {kind:"artefact",name:"CCG Artefact",short:"ARTEFACT",qty:3},
      {kind:"potion",name:"Restoration Potion",short:"POTION",qty:1},
      {kind:"torch",name:"Flaming Torch",short:"TORCH",qty:1}
    ];
    run.gold=10;score=10000;
    activeShop={id:"artefact-regression-shop",active:true,shopType:"hidden",v142Alchemist:true,goldPurchases:0,sold:{},title:"BANISHMENT ALCHEMIST"};
    const result=buyShopItem("banishment");
    return{
      result,
      artefacts:PGR.inventoryKindCount(p1,"artefact"),
      flasks:PGR.inventoryKindCount(p1,"banishment"),
      count:PGR.inventoryCount(p1),
      capacity:PGR.inventoryCapacity(p1),
      gold:Number(run.gold),
      score:Number(score),
      trades:Number(window.CCGLostSizzlerV142ArtefactShopStability?.diagnostics?.trades||0),
      installs:Number(window.CCGLostSizzlerV142ArtefactShopStability?.diagnostics?.installs||0)
    };
  });
  assert.ok(trade.installs>=1,"Artefact stability wrapper must own the live shop boundary before the exchange is tested");
  assert.equal(trade.result,true,"three legacy physical Artefacts must be spendable for one Banishment Flask");
  assert.equal(trade.artefacts,0,"the three traded physical Artefacts must be consumed exactly once");
  assert.equal(trade.flasks,1,"the physical Artefact exchange must add exactly one Banishment Flask");
  assert.ok(trade.count<=trade.capacity,"the physical exchange must remain within inventory capacity");
  assert.equal(trade.gold,10,"physical Artefact exchange must not spend Gold");
  assert.equal(trade.score,10000,"physical Artefact exchange must not spend Score");
  assert.ok(trade.trades>=1,"Artefact stability layer must record the successful physical trade");

  const essenceTrade=await page.evaluate(()=>{
    const PGR=window.CCGProgression;
    p1.inventorySlots=5;p1.inventoryCapacityVersion=2;
    p1.inventory=[
      {kind:"potion",name:"Restoration Potion",short:"POTION",qty:1},
      {kind:"torch",name:"Flaming Torch",short:"TORCH",qty:1}
    ];
    p1.banishmentEssence=3;
    run.gold=10;score=10000;
    activeShop={id:"artefact-essence-regression-shop",active:true,shopType:"hidden",v142Alchemist:true,goldPurchases:0,sold:{},title:"BANISHMENT ALCHEMIST"};
    const result=buyShopItem("banishment");
    return{
      result,
      essence:Number(p1.banishmentEssence),
      artefacts:PGR.inventoryKindCount(p1,"artefact"),
      flasks:PGR.inventoryKindCount(p1,"banishment"),
      count:PGR.inventoryCount(p1),
      capacity:PGR.inventoryCapacity(p1),
      gold:Number(run.gold),
      score:Number(score),
      trades:Number(window.CCGLostSizzlerV142ArtefactShopStability?.diagnostics?.trades||0)
    };
  });
  assert.equal(essenceTrade.result,true,"three current V10.42 Banishment Essence must be spendable for one Banishment Flask");
  assert.equal(essenceTrade.essence,0,"the three traded Banishment Essence points must be consumed exactly once");
  assert.equal(essenceTrade.artefacts,0,"the live Artefact counter must report zero after the essence exchange");
  assert.equal(essenceTrade.flasks,1,"the essence exchange must add exactly one Banishment Flask");
  assert.ok(essenceTrade.count<=essenceTrade.capacity,"the essence exchange must remain within inventory capacity");
  assert.equal(essenceTrade.gold,10,"Essence exchange must not spend Gold");
  assert.equal(essenceTrade.score,10000,"Essence exchange must not spend Score");
  assert.ok(essenceTrade.trades>=2,"Artefact stability layer must record both successful compatibility and live-store trades");

  const reducedEssenceTrade=await page.evaluate(()=>{
    const PGR=window.CCGProgression;
    p1.inventorySlots=5;p1.inventoryCapacityVersion=2;
    p1.inventory=[];
    p1.banishmentEssenceCost=2;
    p1.banishmentEssence=2;
    run.gold=10;score=10000;
    activeShop={id:"r77-reduced-essence-cost",active:true,shopType:"hidden",v142Alchemist:true,goldPurchases:0,sold:{},title:"BANISHMENT ALCHEMIST"};
    renderShop();
    const card=String(document.querySelector('[data-shop-buy="banishment"]')?.closest("article")?.textContent||"");
    const result=buyShopItem("banishment");
    return{
      result,card,
      essence:Number(p1.banishmentEssence),
      flasks:PGR.inventoryKindCount(p1,"banishment"),
      gold:Number(run.gold),score:Number(score)
    };
  });
  assert.match(reducedEssenceTrade.card,/2 ESSENCE/i,"Arcana-adjusted Alchemist card must advertise the reduced two-Essence cost");
  assert.equal(reducedEssenceTrade.result,true,"a two-Essence Arcana-adjusted Flask must distil successfully");
  assert.equal(reducedEssenceTrade.essence,0,"the reduced Flask route must consume exactly the displayed two Essence");
  assert.equal(reducedEssenceTrade.flasks,1,"the reduced-cost route must create exactly one Flask");
  assert.equal(reducedEssenceTrade.gold,10,"reduced-cost distillation must not spend Gold");
  assert.equal(reducedEssenceTrade.score,10000,"reduced-cost distillation must not spend Score");

  const shopUi=await page.evaluate(()=>{
    activeShop={id:"ordinary-supply",active:true,shopType:"entrance",sold:{},title:"FLOOR SUPPLY DESK",scorePurchases:0};
    renderShop();
    const ordinary={
      flask:Boolean(document.querySelector('[data-shop-buy="banishment"]')),
      scoreFlask:Boolean(document.querySelector('[data-shop-buy="banishmentScore"]'))
    };
    activeShop={id:"r76-alchemist",active:true,shopType:"hidden",v142Alchemist:true,sold:{},title:"BANISHMENT ALCHEMIST",scorePurchases:0};
    p1.banishmentEssence=3;
    renderShop();
    const flask=document.querySelector('[data-shop-buy="banishment"]');
    const alchemist={
      flask:Boolean(flask),
      scoreFlask:Boolean(document.querySelector('[data-shop-buy="banishmentScore"]')),
      label:String(flask?.textContent||""),
      article:String(flask?.closest("article")?.textContent||""),
      wallet:String(document.querySelector("#shop-panel .shop-wallet")?.textContent||"")
    };
    return{ordinary,alchemist};
  });
  assert.deepEqual(shopUi.ordinary,{flask:false,scoreFlask:false},"ordinary supply desks must not expose any Banishment Flask purchase route");
  assert.equal(shopUi.alchemist.flask,true,"Banishment Alchemist must expose the Essence distillation action");
  assert.equal(shopUi.alchemist.scoreFlask,false,"Alchemist must not expose the retired score-purchase Flask route");
  assert.match(shopUi.alchemist.article,/DISTIL BANISHMENT FLASK|ESSENCE/i,"Alchemist Flask card must explain Essence distillation");
  assert.match(shopUi.alchemist.wallet,/ESSENCE/i,"shop wallet must label the live currency as Essence");

  const legacyScoreRoute=await page.evaluate(()=>{
    const PGR=window.CCGProgression;
    p1.inventory=[];
    p1.banishmentEssence=3;
    run.gold=10;score=10000;
    activeShop={id:"r76-score-route",active:true,shopType:"hidden",v142Alchemist:true,sold:{},title:"BANISHMENT ALCHEMIST",scorePurchases:0};
    const before={score:Number(score),gold:Number(run.gold),essence:Number(p1.banishmentEssence),flasks:PGR.inventoryKindCount(p1,"banishment")};
    const result=buyShopItem("banishmentScore");
    return{result,before,after:{score:Number(score),gold:Number(run.gold),essence:Number(p1.banishmentEssence),flasks:PGR.inventoryKindCount(p1,"banishment")}};
  });
  assert.equal(legacyScoreRoute.result,false,"direct calls to the retired score Flask route must be rejected");
  assert.deepEqual(legacyScoreRoute.after,legacyScoreRoute.before,"rejected score Flask route must change no currency, Essence or inventory");

  const insufficient=await page.evaluate(()=>{
    const PGR=window.CCGProgression;
    p1.inventory=[];
    p1.banishmentEssenceCost=3;
    p1.banishmentEssence=2;
    run.gold=10;score=10000;
    activeShop={id:"r76-insufficient",active:true,shopType:"hidden",v142Alchemist:true,sold:{},title:"BANISHMENT ALCHEMIST"};
    const before={score:Number(score),gold:Number(run.gold),essence:Number(p1.banishmentEssence),flasks:PGR.inventoryKindCount(p1,"banishment")};
    const result=buyShopItem("banishment");
    return{result,before,after:{score:Number(score),gold:Number(run.gold),essence:Number(p1.banishmentEssence),flasks:PGR.inventoryKindCount(p1,"banishment")}};
  });
  assert.equal(insufficient.result,false,"insufficient Banishment Essence must refuse distillation");
  assert.deepEqual(insufficient.after,insufficient.before,"insufficient-Essence refusal must spend nothing and create no Flask");

  const rollback=await page.evaluate(()=>{
    const PGR=window.CCGProgression;
    p1.inventorySlots=5;p1.inventoryCapacityVersion=2;p1.magicSacks=0;
    const torchCap=PGR.stackLimit({kind:"torch"},p1);
    p1.inventory=[
      {kind:"torch",name:"Torch A",short:"TORCH",qty:torchCap},
      {kind:"torch",name:"Torch B",short:"TORCH",qty:torchCap},
      {kind:"torch",name:"Torch C",short:"TORCH",qty:torchCap},{kind:"wearable",slot:"head",name:"TEST HELM",qty:1},{kind:"wearable",slot:"body",name:"TEST VEST",qty:1}
    ];
    p1.banishmentEssence=3;
    PGR.compactInventory(p1);
    if(PGR.inventoryCanAdd(p1,{kind:"banishment",qty:1}))throw new Error("Full Alchemist fixture has spare capacity");
    run.gold=10;score=10000;
    activeShop={id:"r76-full-inventory",active:true,shopType:"hidden",v142Alchemist:true,sold:{},title:"BANISHMENT ALCHEMIST"};
    const before={score:Number(score),gold:Number(run.gold),essence:Number(p1.banishmentEssence),flasks:PGR.inventoryKindCount(p1,"banishment"),inventory:JSON.stringify(p1.inventory)};
    const result=buyShopItem("banishment");
    return{result,before,after:{score:Number(score),gold:Number(run.gold),essence:Number(p1.banishmentEssence),flasks:PGR.inventoryKindCount(p1,"banishment"),inventory:JSON.stringify(p1.inventory)}};
  });
  assert.equal(rollback.result,false,"full inventory must refuse Flask distillation when no Banishment stack exists");
  assert.deepEqual(rollback.after,rollback.before,"failed full-inventory distillation must restore Essence and inventory exactly");

  assert.deepEqual(errors,[],`live-defect regression must not produce uncaught page errors: ${errors.join("\n")}`);
  console.log("Dungeon Carnage current-main firing hold, physical/Essence exchange and runtime identity regression passed.");
  await context.close();
}finally{
  await browser.close();for(const socket of sockets)socket.destroy();await new Promise(resolve=>server.close(()=>resolve()));
}
