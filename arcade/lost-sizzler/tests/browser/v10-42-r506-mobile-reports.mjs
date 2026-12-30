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
 for(const viewport of [{width:390,height:844},{width:320,height:568},{width:844,height:390},{width:568,height:320},{width:540,height:320}]){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
  await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
  try{
    await page.goto(origin+"/arcade/c64-dungeon-carnage/",{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.body.dataset.releaseReady==="true",null,{timeout:90000});
    await page.waitForSelector("#lost-sizzler-achievements-btn");
    await page.locator("#lost-sizzler-achievements-btn").tap();
    const panel=page.locator("#lost-sizzler-achievements");
    assert.match(await panel.innerText(),/DUNGEON CARNAGE/);
    assert.equal(await panel.locator("article").count(),84);
    assert.equal(await panel.locator("article.earned").count(),1);
    assert.match(await panel.locator("article.earned").innerText(),/Training Archive Graduate/i);
    assert.doesNotMatch(await page.locator("body").textContent(),/\blost\s+sizzler\b/i);
    await panel.locator("[data-achievements-close]").tap();
    assert.match(await page.locator("#ccg-mobile-pc-notice").textContent(),/DUNGEON CARNAGE/);
    assert.equal(await page.evaluate(()=>beginRun({seed:"r491-orphan-journal-native"})),true);
    await page.waitForFunction(()=>mode==="playing"&&!run.tutorialSandbox);
    await page.waitForTimeout(350);
    const controls=page.locator("#v104-touch-controls"),before=await controls.boundingBox();
    const geometry=await page.evaluate(()=>{
      const bounds=s=>document.querySelector(s).getBoundingClientRect();
      const field=bounds("#game"),map=bounds(".tactical-zone"),hub=bounds(".player-hub");
      const overlaps=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
      const buttons=[...document.querySelectorAll("#v104-touch-controls button")];
      const blocked=buttons.filter(b=>{
        const r=b.getBoundingClientRect();
        return r.width<35||r.height<35||r.top<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth||
          !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))||
          [map,field,hub,...buttons.filter(x=>x!==b).map(x=>x.getBoundingClientRect())].some(a=>overlaps(a,r));
      }).map(b=>b.dataset.dir||b.dataset.action);
      return {buttons:buttons.length,blocked,clear:!overlaps(field,map)&&hub.bottom<=innerHeight+1};
    });
    assert.deepEqual(geometry,{buttons:14,blocked:[],clear:true});
    await page.waitForFunction(expected=>window.__ccgDungeonCamera?.zoom===expected,viewport.width>viewport.height?1.44:1.6);
    if(viewport.width>viewport.height){
      const report=await page.evaluate(()=>{
        const priorScore=score,priorGold=run.gold,priorWeapon=p1.weapon,priorUnlocked=p1.firearmUnlocked,priorAmmo=p1.mana;
        try{
          score=123456789;run.gold=987654;
          // Exercise the real HUD formatting owner with a long weapon display name.
          p1.firearmUnlocked=true;p1.mana=1;
          p1.weapon={...(priorWeapon||baseWeapon()),displayName:"Tier 15 · Rapid Repeater"};sync();
          const ids=["hud-health","hud-p2","hud-mana","hud-weapon","hud-score","hud-gold"];
          const hub=document.querySelector(".player-hub").getBoundingClientRect();
          const values=ids.map(id=>document.getElementById(id));
          const cards=values.map(el=>el.parentElement.getBoundingClientRect());
          const visible=values.every((el,i)=>{
            const box=el.getBoundingClientRect(),card=cards[i];
            return box.width>0&&box.height>0&&box.left>=card.left-1&&box.right<=card.right+1&&
              box.top>=hub.top&&box.bottom<=hub.bottom+1&&card.left>=0&&card.right<=innerWidth+1&&
              el.scrollWidth<=el.clientWidth+1&&(!i||card.left>=cards[i-1].right-1);
          });
          return {visible,tallies:values.slice(-2).map(el=>el.innerText),weapon:values[3].innerText,fullName:values[3].title};
        }finally{score=priorScore;run.gold=priorGold;p1.weapon=priorWeapon;p1.firearmUnlocked=priorUnlocked;p1.mana=priorAmmo;sync()}
      });
      assert.equal(report.visible,true,JSON.stringify(report));
      assert.deepEqual(report.tallies,["123456789","987654"]);
      assert.equal(report.weapon,"L15 RAPID REPEATER");
      assert.match(report.fullName,/Rapid Repeater/);
    }
    async function aboveMap(id){
      const result=await page.locator(id).evaluate(panel=>{
        const map=document.querySelector(".tactical-zone"),r=panel.getBoundingClientRect(),m=map.getBoundingClientRect();
        const x=(Math.max(r.left,m.left)+Math.min(r.right,m.right))/2,y=(Math.max(r.top,m.top)+Math.min(r.bottom,m.bottom))/2;
        const transparent=getComputedStyle(panel).pointerEvents==="none";
        const sidePads=getComputedStyle(panel).getPropertyValue("--dc-left");
        const clear=!sidePads||(r.left>=m.right&&r.right<=document.querySelector(".v104-touch-actions").getBoundingClientRect().left);
        // Test actual paint order, including ancestors that form stacking contexts.
        panel.style.pointerEvents="auto";
        const front=clear&&panel.contains(document.elementFromPoint(sidePads?r.x+r.width/2:x,sidePads?r.y+r.height/2:y));
        panel.style.removeProperty("pointer-events");
        return {front,transparent,above:Number(getComputedStyle(panel).zIndex)===Number(getComputedStyle(map).zIndex)+1,
          fits:r.left>=0&&r.right<=innerWidth&&r.top>=document.querySelector(".mission").getBoundingClientRect().bottom&&
            r.bottom<=document.querySelector(sidePads?"#game":".v104-touch-pad").getBoundingClientRect()[sidePads?"bottom":"top"]+1&&panel.scrollWidth<=panel.clientWidth};
      });
      assert.deepEqual(result,{front:true,transparent:true,above:true,fits:true});
      assert.deepEqual(await controls.boundingBox(),before);
    }
    const quest="#r492-quest-complete",important="#r506-important";
    await page.evaluate(()=>r492NotifyQuestComplete({title:"FLOOR CHALLENGE — SURVEY THE THRESHOLD",detail:"Explore at least half the floor before confronting the Guardian. +350 score. Side quests do not add pickup XP."}));
    await aboveMap(quest);
    if(viewport.width===320){
      await page.waitForTimeout(5000);
      await aboveMap(quest);
    }
    if(viewport.width===390){
      // Exercise the real penalty, confirmation and notification path.
      const death=await page.evaluate(()=>{
        p1.invuln=0;p1.xp=p1.totalXp=1000;score=7640;
        hurtPlayer(p1,9999);
        const pending=mode==="respawning";
        return {pending,confirmed:finishPendingDeathRespawn(),score};
      });
      assert.deepEqual(death,{pending:true,confirmed:true,score:3820});
      assert.match(await page.locator(important).innerText(),/RESPAWNS — SCORE HALVED/i);
    }else await page.evaluate(()=>showToast("CCG PLAYER RESPAWNS — SCORE HALVED","OBJECTIVE: Explore the Threshold 56% / 70% and defeat its guardian. 300 XP moved to the death box. Your current level was retained. Your death box holds 3,820 score, 300 XP and dropped loot. Recover it before another death or the whole cache is destroyed.","red",10000));
    await aboveMap(important);
    assert.equal(await page.locator(quest).isVisible(),false);
    if(viewport.width===320){
      assert.match(await page.locator(important).getAttribute("data-page"),/^1 \/ [2-9]/);
      await page.evaluate(()=>pause());
      await page.waitForSelector(important,{state:"hidden",timeout:3000});
      await page.evaluate(()=>pause());
      await page.waitForSelector(important);
      // Start observing before page two can expire on a slower runner.
      // Independently require the report to remain readable after 10.3 s.
      await Promise.all([
        page.waitForFunction(()=>{
          const c=document.querySelector("#r506-important>div");
          return c&&c.scrollTop>0&&c.scrollTop+c.clientHeight>=c.scrollHeight-1;
        }),
        page.waitForTimeout(10300).then(()=>aboveMap(important))
      ]);
      await page.waitForSelector(quest,{state:"visible"});
      await aboveMap(quest);
      await page.waitForSelector(quest,{state:"detached"});
    }
    await page.evaluate(()=>showToast("FLOOR MUTATION","A new floor effect is active.","gold",6500));
    await aboveMap(important);
    if(viewport.width===390){
      await page.setViewportSize({width:844,height:390});
      await page.waitForFunction(()=>document.querySelector(".v104-touch-actions").getBoundingClientRect().left>=document.querySelector("#game").getBoundingClientRect().right-1);
      await aboveMapAfterRotation();
      async function aboveMapAfterRotation(){
        await page.waitForFunction(()=>document.querySelector("#r506-important")?.getBoundingClientRect().left>=document.querySelector(".tactical-zone").getBoundingClientRect().right);
        await page.locator('#v104-touch-controls [data-action="inventory"]').tap();
        await page.waitForSelector("#inventory-panel:not(.hidden)");
        await page.locator("#inventory-close-top").tap();
        await page.waitForFunction(()=>mode==="playing");
        await page.setViewportSize(viewport);
        await page.waitForFunction(()=>document.querySelector(".v104-touch-actions").getBoundingClientRect().top>=document.querySelector("#game").getBoundingClientRect().bottom-1);
      }
    }
    if(viewport.width===844){
      await page.evaluate(()=>{p1.mana=0;fire1=0;p1.hitStunMs=0});
      await page.locator('#v104-touch-controls [data-action="fire"]').tap();
      await page.waitForFunction(()=>window.CCGLostSizzlerAchievementsV129.earned("LS_EMPTY_AMMO_BLADE"),null,{timeout:3000});
      assert.equal(await page.evaluate(()=>run.badgeProgress.meleeSwings),1);
    }
    await page.evaluate(()=>quitToMenu());
    await page.waitForSelector(".r506-report",{state:"detached",timeout:3000});
    assert.deepEqual(errors,[]);
    console.log("Readable quest, respawn and major reports PASS",viewport);
  }finally{await context.close()}
 }
}finally{await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
