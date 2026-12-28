// Exercise the real console, fit function, verified WebP and mobile presentation.
// No ROM or authenticated service is needed for this layout regression.
import assert from "node:assert/strict";
import fs from "node:fs";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
const {chromium}=createRequire(import.meta.url)(process.env.CCG_BROWSER_MODULE||"playwright");
const html=fs.readFileSync("emulator/c64/index.html","utf8").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"");
const app=fs.readFileSync("js/ccg-c64/app.js","utf8");
const fit=app.match(/function fitScreenToStage\(\) \{[\s\S]*?\n\}(?=\s*function applyScreenSize)/)[0];
const row=JSON.parse(fs.readFileSync("emulator/c64/desktop-cabinets.json")).entries.find(x=>x.slug==="1942");
const entry={id:row.entryId,title:"1942",approved:true,format:row.mediaFormat,sha256:createHash("sha256").update(new Uint8Array([1,2,3])).digest("hex")};
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--no-sandbox","--disable-dev-shm-usage"]});
const errors=[];
try {
 for(const mobile of [true,false]){
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile});
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",async route=>{
    const url=new URL(route.request().url()),path=url.pathname;
    if(url.origin!=="http://localhost")return route.abort();
    if(path==="/")return route.fulfill({contentType:"text/html",body:html});
    if(path==="/emulator/c64/desktop-cabinets.json")return route.fulfill({json:{version:1,entries:[{...row,sha256:entry.sha256}]}});
    if(!/^\/(js\/ccg-c64|resources\/(css|images))\//.test(path)||!fs.existsSync("."+path))return route.abort();
    return route.fulfill({path:"."+path,...(path.endsWith(".mjs")?{contentType:"text/javascript"}:{})});
  });
  await page.goto("http://localhost/");
  await page.addScriptTag({content:'const screenStage=document.querySelector(".ccg-c64-screen-stage"),screenBezel=document.querySelector(".ccg-c64-screen-bezel"),mobilePlayActive='+mobile+';'+fit});
  await page.evaluate(async({entry,mobile})=>{
    const cabinet=screenStage.closest(".ccg-c64-console");
    window.stage=screenStage;
    window.game={entry,bytes:new Uint8Array([1,2,3])};
    if(!mobile){
      const {mountDesktopCabinet}=await import("/js/ccg-c64/artwork/desktop-cabinet.mjs");
      window.handle=await mountDesktopCabinet({...game,stage,isCurrent:()=>true});
      return;
    }
    document.body.classList.add("is-mobile-playing");
    cabinet.classList.add("is-mobile-playing");
    const controls=[...cabinet.querySelectorAll("[data-mobile-playbar],[data-mobile-game-actions],.ccg-c64-touch-controls,.ccg-c64-touch-options,.ccg-c64-mobile-keyboard,.ccg-c64-mobile-vault")];
    controls[0].hidden=controls[1].hidden=false;
    window.boxes=()=>[screenBezel,...controls].map(n=>n.getBoundingClientRect().toJSON());
    fitScreenToStage();
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    await Promise.all(screenBezel.getAnimations().map(a=>a.finished));
    window.before=boxes();
    const {mountMobileCabinet}=await import("/js/ccg-c64/artwork/mobile-cabinet.mjs");
    window.handle=mountMobileCabinet({stage,screen:screenBezel,controls,current:s=>s===game});
    handle.select(game);
  },{entry,mobile});
  const image=async name=>{
    if(process.env.CCG_BEZEL_SHOTS)await page.screenshot({path:process.env.CCG_BEZEL_SHOTS+"/"+name+".png"});
  };
  if(!mobile){
    await page.waitForSelector("[data-ccg-desktop-cabinet]",{timeout:3000});
    assert.match(await page.evaluate(()=>stage.style.getPropertyValue("--cabinet-light")),/^hsl/);
    await image("desktop");
    await page.evaluate(()=>handle.dispose());
    assert.equal(await page.evaluate(()=>stage.style.getPropertyValue("--cabinet-light")),"");
    await page.close();continue;
  }
  const visible=".ccg-c64-mobile-bezel-panel[data-cabinet]:visible";
  const check=async(minimum=0)=>{
    await page.evaluate(async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      await Promise.all(screenBezel.getAnimations().map(a=>a.finished.catch(()=>{})));});
    if(minimum)await page.locator(visible).nth(minimum-1).waitFor({timeout:4500});
    const panels=await page.locator(visible).evaluateAll(nodes=>nodes.map(n=>{
      const b=n.getBoundingClientRect(), stageRect=stage.getBoundingClientRect();
      const clear=boxes().every(r=>!r.width||!r.height||r.bottom<=b.top||r.top>=b.bottom);
      return {height:b.height,clear,inside:b.top>=stageRect.top&&b.bottom<=stageRect.bottom,
        inert:getComputedStyle(n).pointerEvents==="none",art:getComputedStyle(n,"::after").backgroundImage.includes("url(")};
    }));
    console.log(page.viewportSize(),panels.map(n=>n.height));

    assert.ok(panels.length>=minimum && panels.every(p=>p.clear&&p.inside&&p.inert&&p.art),JSON.stringify(panels));
  };
  await page.waitForSelector(visible,{timeout:4000});
  await check(2);
  assert.equal(await page.evaluate(()=>JSON.stringify(before)===JSON.stringify(boxes())),true);
  await image("portrait");
  // A floating keyboard may use the lower strip. Never draw over it.
  await page.evaluate(()=>{
    const keyboard=document.querySelector(".ccg-c64-mobile-keyboard");
    keyboard.hidden=false;
    keyboard.style.cssText="display:block!important;position:fixed!important;inset:508px 0 0!important;height:auto!important";
  });
  await page.locator('[data-mobile-bezel-position="lower"]').waitFor({state:"hidden",timeout:3000});
  await page.evaluate(()=>{
    const keyboard=document.querySelector(".ccg-c64-mobile-keyboard");
    keyboard.hidden=true;
    keyboard.removeAttribute("style");
  });
  await check(2);
  for(const [width,height] of [[320,568],[360,740],[412,915],[430,932],[768,1024],[844,390],[390,844]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>{stage.closest(".ccg-c64-console").classList.toggle("is-mobile-zoomed");fitScreenToStage();});
    await check(height>width?2:0);
    if(width>height)assert.equal(await page.locator(visible).count(),0);
    if(width===320) await image("phone-"+width);
  }
  await page.evaluate(()=>handle.select(null));
  assert.equal(await page.locator(visible).count(),0);
  for(const frame of ["crossfire","aztec-challenge","paradroid","dropzone"]){
    const name=["crossfire","dropzone"].includes(frame)?frame==="dropzone"?"dropzone":"preview":"future-cabinets";
    await page.addStyleTag({content:fs.readFileSync("resources/css/ccg-high-score-arena-"+name+".css","utf8")});
    await page.evaluate(frame=>{stage.dataset.ccgArenaFrame=frame;fitScreenToStage();},frame);
    await check(2);
    await image(frame);
  }
  await page.evaluate(async()=>{
    const {renderArenaCompactRows}=await import("/js/ccg-c64/arena/view/arena-board.mjs");
    const board=document.createElement("div");
    board.className="ccg-arena-cabinet-board";board.hidden=true;stage.append(board);
    const member=document.createElement("section");
    member.dataset.ccgArenaEntry="Dropzone";member.ccgPersonalBest=300;member.hidden=true;
    stage.before(member);
    window.render=privateBoard=>renderArenaCompactRows(document,board,{status:"ranked",rows:[1,2,3,4].map(rank=>({rank,score:4000-rank,name:"Player "+rank}))},{privateBoard});
    render(false);
  });
  await page.waitForSelector(".ccg-c64-mobile-bezel-scores",{timeout:2000});
  assert.equal(await page.locator('[data-mobile-bezel-position="lower"] .ccg-c64-mobile-bezel-scores > div').count(),3);
  assert.match(await page.locator('[data-mobile-bezel-position="upper"]').innerText(),/PERSONAL BEST[\s\S]*300/);
  await image("board");
  await page.evaluate(()=>{
    document.querySelector("[data-ccg-arena-entry]").ccgPersonalBest=null;
    stage.dispatchEvent(new Event("ccg-board-paint"));
  });
  assert.equal(await page.locator('[data-mobile-bezel-position="upper"] .ccg-c64-mobile-bezel-scores').count(),0);
  await page.evaluate(()=>render(true));
  assert.equal(await page.locator(".ccg-c64-mobile-bezel-scores").count(),0);
  await page.evaluate(()=>{delete stage.dataset.ccgArenaFrame;handle.select(game);handle.select(null);});
  await page.waitForTimeout(200);
  assert.equal(await page.locator(visible).count(),0);
  await page.evaluate(()=>handle.dispose());
  assert.equal(await page.locator(".ccg-c64-mobile-bezel-panel").count(),0);
  await page.close();
 }
 assert.deepEqual(errors,[]);
} finally {await browser.close();}
