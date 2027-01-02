#!/usr/bin/env node
"use strict";

// Rendered C64 screen checks in GitHub runner Chromium (no external dependencies).
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const host = "127.0.0.1", driverPort = 19751;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const screenshotDir = process.env.CCG_C64_RENDERED_SCREENSHOTS;
async function screenshot(id, name) {
  if (!screenshotDir) return;
  fs.mkdirSync(screenshotDir, {recursive:true});
  const png = await wd("GET", "/session/" + id + "/screenshot");
  fs.writeFileSync(path.join(screenshotDir, name + ".png"), Buffer.from(png, "base64"));
}
const mime = { ".html":"text/html", ".css":"text/css", ".js":"text/javascript", ".mjs":"text/javascript",
  ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png",
  ".webp":"image/webp", ".woff2":"font/woff2", ".ico":"image/x-icon" };

async function wd(method, url, data) {
  const res = await fetch("http://" + host + ":" + driverPort + url, {
    method, headers: data ? { "content-type":"application/json" } : {},
    body: data ? JSON.stringify(data) : undefined, signal: AbortSignal.timeout(90000),
  });
  const raw = await res.text(), payload = raw ? JSON.parse(raw) : {};
  if (!res.ok || payload.value?.error) throw Error(raw.slice(0,1200));
  return payload.value;
}
async function evaluate(id, expression) {
  return wd("POST", "/session/"+id+"/execute/sync", { script:expression, args:[] });
}
async function emulate(id,width,height,touch) {
  await wd("POST", "/session/"+id+"/goog/cdp/execute", {
    cmd:"Emulation.setDeviceMetricsOverride",
    params: { width,height,deviceScaleFactor:1,mobile:touch,
      screenWidth:width,screenHeight:height,
      screenOrientation:{type:width>height?"landscapePrimary":"portraitPrimary",
        angle:width>height?90:0} },
  });
  await wd("POST", "/session/"+id+"/goog/cdp/execute", {
    cmd:"Emulation.setTouchEmulationEnabled", params:{enabled:touch,maxTouchPoints:5},
  });
  await sleep(250);
}

const measure = [
 'var e=s=>document.querySelector(s);',
 'var box=s=>{var r=e(s).getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height};};',
 'var show=s=>{var v=e(s);return v && getComputedStyle(v).display!=="none" && v.getBoundingClientRect().height>1;};',
 'return { vw:document.documentElement.clientWidth, sw:document.documentElement.scrollWidth,',
 'layout:getComputedStyle(e(".ccg-c64-workspace")).display,',
 'touch:matchMedia("(pointer: coarse)").matches, stage:box(".ccg-c64-screen-stage"),',
 'bezel:box(".ccg-c64-screen-bezel"), console:box(".ccg-c64-console"),',
 'deck:box(".ccg-c64-control-stack"), vault:box(".ccg-c64-panel--vault"),', 
 'advanced:box(".ccg-c64-advanced"), joy:show(".ccg-c64-touch-controls"),',
 'keys:show(".ccg-c64-touch-fkeys"), libraryInConsole:e(".ccg-c64-panel--library").parentElement===e(".ccg-c64-console"),',
 'romTransfer:e("[data-rom-import]")!==null,',
 'font:parseFloat(getComputedStyle(e("#ccg-c64-library-search")).fontSize)};'
].join("\n");

let delaySierraStyle=false;
const server = http.createServer((req,res) => {
  const pathname = decodeURIComponent(new URL(req.url,"http://local").pathname);
  if (pathname === "/__test/history-target") {
    res.writeHead(200, {"Content-Type":"text/html"});
    res.end("<!doctype html><title>C64 history test</title>");
    return;
  }
  // GitHub Pages strips repository tooling from its published artifact.
  if (/^\/(scripts|tests|docs)(\/|$)/.test(pathname)) {
    res.writeHead(404);
    res.end("not published");
    return;
  }
  let f = path.resolve(root,pathname.replace(/^\/+/,""));
  if (!f.startsWith(root+path.sep)) {res.writeHead(403);res.end();return;}
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f=path.join(f,"index.html");
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) {
    res.writeHead(404);res.end("not found");return;
  }
  res.writeHead(200,{"Content-Type":mime[path.extname(f)]||"application/octet-stream",
    "Cache-Control": pathname === "/emulator/c64/" ? "no-cache" : "no-store"});
  // Deliberately hold the lazy Arena stylesheet on the phone cold-load case.
  if(delaySierraStyle && pathname==="/resources/css/ccg-high-score-arena-preview.css") {
    setTimeout(()=>res.end(fs.readFileSync(f)),1200);
  }else res.end(fs.readFileSync(f));
});
let child, session;
try {
  const driver=spawnSync("bash",["-lc","command -v chromedriver"],{encoding:"utf8"}).stdout.trim();
  assert(driver,"ChromeDriver not found");
  await new Promise((resolve,reject)=>{
    server.once("error",reject);server.listen(0,host,resolve);
  });
  const port=server.address().port;
  child=spawn(driver,["--port="+driverPort,"--allowed-ips="+host],{stdio:"ignore"});
  for(let i=0;i<80;i++){
    try{if((await fetch("http://"+host+":"+driverPort+"/status")).ok)break;}catch{}
    await sleep(100);
  }
  const created=await wd("POST","/session",{capabilities:{alwaysMatch:{
    browserName:"chrome",pageLoadStrategy:"eager",
    "goog:chromeOptions":{args:["--headless=new","--no-sandbox","--disable-gpu",
      "--disable-extensions","--disable-renderer-backgrounding",
      "--disable-dev-shm-usage","--no-first-run","--disable-background-networking"]}
  }}});
  session=created.sessionId;
  console.log("Chromium session established for mobile/desktop layout test.");
  assert(session,"ChromeDriver did not provide a session");
  await emulate(session,390,844,true);
  await wd("POST","/session/"+session+"/url",{url:"http://"+host+":"+port+"/emulator/c64/"});
  await sleep(1900);

  for(const [width,height,touch] of [[320,680,true],[360,780,true],[390,844,true],
    [760,900,true],[844,390,true],[959,900,false],[960,900,false],
    [1000,900,false],[1100,900,false],[1101,900,false],[1280,900,false],
    [1440,900,false],[1620,900,false],
    [960,900,true],[1000,900,true],[1100,900,true],[1000,600,true]]){
    await emulate(session,width,height,touch);
    const r=await evaluate(session,measure);
    assert(r.vw>0 && r.sw-r.vw<5,
      "C64 document horizontal overflow at "+width+"x"+height+": "+(r.sw-r.vw));
    // The later min-width:960 desktop rules used to undo max-width:1100's
    // block layout, squeezing the picture beside a fixed 500px control deck.
    if(width<=1100){
      assert.equal(r.layout,"block","Constrained workspace must stack at "+width);
      assert(r.deck.top>=r.console.bottom-2,
        "Controls must follow the console at "+width+"x"+height);
      assert(Math.abs(r.deck.left-r.console.left)<=2 &&
        Math.abs(r.deck.width-r.console.width)<=2,
        "Stacked console and controls must share the full row at "+width);
    }else{
      assert.equal(r.layout,"grid","Wide desktop must retain its grid at "+width);
      assert(r.deck.left>=r.console.right-2,"Desktop Omega columns changed");
    }
    if(touch){
      assert(r.libraryInConsole, "Mobile game library must sit directly below the C64 display");
      assert(r.touch && r.joy && r.keys && r.romTransfer,
        "Missing mobile joystick / extra keys / fullscreen button at "+width+"x"+height);
      assert(r.font>=16,"Search font would zoom iOS page at "+width+"x"+height);
      assert(r.bezel.width <= r.stage.width+3 &&
        r.bezel.height <= r.stage.height+3,
        "C64 game screen is clipped at "+width+"x"+height);
      assert(r.deck.top>=r.console.bottom-2,
        "Control panels must stack below mobile console at "+width+"x"+height);
    }else{
      assert(!r.libraryInConsole, "Desktop library must remain in its original control deck");
      assert(!r.joy&&!r.keys&&!r.libraryInConsole,"Desktop layout unexpectedly gained mobile buttons");
      // The former CSS grid-column:auto bug squeezed Game Vault to ~1/6
      // of this deck and stretched the page into a huge blank column.
      // Below 960px the existing three-column deck gives the vault two columns.
      const minimumVaultWidth = width>=960 ? r.deck.width : r.deck.width*0.65;
      assert(r.vault.width >= minimumVaultWidth - 6,
        "Save / Resume collapsed into a narrow desktop grid column at " +
        width + "x" + height + " (vault=" + r.vault.width + " deck=" + r.deck.width + ")");
      assert(Math.abs(r.vault.left - r.deck.left) <= 5,
        "Save / Resume must align with the left edge of the desktop control deck");
      assert(r.vault.height < 420,
        "Save / Resume text is vertically stretched at " + width + "x" + height);
      assert(r.advanced.top >= r.vault.bottom - 4,
        "Advanced media tools must follow the Save / Resume panel rather than overlap it");
    }
    console.log("PASS C64 viewport "+width+"x"+height+(touch?" touch":" desktop"));
  }

  for(const width of [960,1000,1100,1101,1440]){
    await emulate(session,width,900,false);
    await evaluate(session,'document.querySelector("[data-size-toggle]").click();return true;');
    await sleep(250);
    const expanded=await evaluate(session,measure);
    assert.equal(expanded.layout,"block","Expanded display must use its own row at "+width);
    assert(expanded.deck.top>=expanded.console.bottom-2,
      "Expanded display must remain above controls at "+width);
    assert(expanded.bezel.width<=expanded.stage.width+3 &&
      expanded.bezel.height<=expanded.stage.height+3,
      "Expanded display must fit its stage at "+width);
    await evaluate(session,'document.querySelector("[data-size-toggle]").click();return true;');
    await sleep(250);
    const normal=await evaluate(session,measure);
    assert.equal(normal.layout,width<=1100?"block":"grid",
      "Normal display must restore the responsive layout at "+width);
    console.log("PASS C64 expanded/normal display at "+width);
  }


  // Exercise the immersive layout rather than only the library. Geometry
  // is measured in real Chromium at small portrait and landscape viewports.
  for (const [width, height] of [[320, 680], [360, 780], [390, 844], [412, 915], [844, 390]]) {
    await emulate(session, width, height, true);
    const v = await evaluate(session, [
      'var e=s=>document.querySelector(s);',
      'var shell=e(".ccg-c64-console");shell.classList.add("is-mobile-playing");',
      'document.body.classList.add("is-mobile-playing");',
      'e("[data-mobile-playbar]").hidden=false;',
      'e("[data-mobile-game-actions]").hidden=false;',
      'e(".ccg-c64-touch-jump").hidden=false;',
      'var rect=s=>{var r=e(s).getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height};};',
      'var control=rect("[data-mobile-game-actions]"), bar=rect("[data-mobile-playbar]"),',
      'screen=rect(".ccg-c64-screen-stage"), touch=rect(".ccg-c64-touch-controls"),',
      'opts=rect(".ccg-c64-touch-options"), body=rect(".ccg-c64-console");',
      'return {bar,control,screen,touch,opts,body,sw:document.documentElement.scrollWidth,',
      'vw:document.documentElement.clientWidth,',
      'pause:rect("[data-mobile-pause]"), save:rect("[data-mobile-save-state]"),',
      'load:rect("[data-mobile-load-state]"), jump:rect(".ccg-c64-touch-jump"),',
      'fire:rect(".ccg-c64-touch-fire"),crt:rect("[data-mobile-crt-mode]"),',
      'jumpToggle:document.querySelector("[data-jump-toggle]")!==null};',
    ].join("\n"));
    assert(v.sw-v.vw<5, "Immersive C64 horizontal overflow at "+width+"x"+height);
    assert(v.control.width > width * .80 && v.control.height >= 30,
      "Mobile pause/save/load row is missing at "+width+"x"+height);
    assert(v.pause.width >= 70 && v.save.width >= 70 && v.load.width >= 70,
      "Mobile save controls are too narrow at "+width+"x"+height);
    assert(v.jump.width >= 60 && v.fire.width >= 60,
      "FIRE and JUMP must both remain touch-sized");
    assert(v.crt.width >= 55 && !v.jumpToggle, "CRT must replace JUMP toggle");
    assert(v.control.top >= v.bar.bottom-3 && v.screen.top >= v.control.bottom-3,
      "Controls must appear above the game screen");
    assert(v.touch.top >= v.screen.bottom-3 && v.opts.top >= v.touch.bottom-3,
      "Touch controls and bottom selector must appear after game screen");
    assert(v.opts.bottom <= height+4 && v.screen.height >= 35,
      "Immersive game screen or bottom buttons fall outside mobile viewport");
    // Both controller modes must occupy exactly the same physical footprint.
    const padMode = await evaluate(session, [
      'var pad=document.querySelector(".ccg-c64-touch-dpad"),toggle=document.querySelector("[data-touch-pad-mode]");',
      'var rect=e=>{var r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height];};',
      'if(toggle.getAttribute("aria-pressed")==="true")toggle.click();',
      'var before=rect(pad),screen=rect(document.querySelector(".ccg-c64-screen-stage")),button=rect(toggle);',
      'toggle.click();var mode=pad.dataset.mode,pressed=toggle.getAttribute("aria-pressed"),after=rect(pad),screenAfter=rect(document.querySelector(".ccg-c64-screen-stage"));',
      'var hidden=getComputedStyle(pad.querySelector("button")).visibility,ball=getComputedStyle(pad,"::after").content;',
      'toggle.click();return {before,after,screen,screenAfter,button,mode,pressed,hidden,ball,restored:pad.dataset.mode};'
    ].join("\n"));
    assert.equal(padMode.mode,"stick");
    assert.equal(padMode.pressed,"true");
    assert.equal(padMode.hidden,"hidden");
    assert.notEqual(padMode.ball,"none");
    assert.deepEqual(padMode.after,padMode.before,"Thumbstick must not resize or move directional controls");
    assert.deepEqual(padMode.screenAfter,padMode.screen,"Controller choice must not move the C64 screen");
    assert(padMode.button[2]>=44 && padMode.button[3]>=36,"Controller selector must be reachable");
    assert.equal(padMode.restored,"dpad");
    console.log("PASS C64 immersive mobile controls and optional thumbstick "+width+"x"+height);
    await evaluate(session, [
      'document.querySelector(".ccg-c64-console").classList.remove("is-mobile-playing");',
      'document.body.classList.remove("is-mobile-playing");',
      'document.querySelector("[data-mobile-playbar]").hidden=true;',
      'document.querySelector("[data-mobile-game-actions]").hidden=true;',
      'return true;'
    ].join("\n"));
  }
  await emulate(session,390,844,true);
  const drop=await evaluate(session,[
    'var l=document.querySelector(".ccg-c64-panel--library");l.hidden=false;',
    'var n=l.nextElementSibling,b=n.getBoundingClientRect().top;',
    'document.querySelector("[data-online-library-suggestions]").hidden=false;',
    'return {before:b,after:n.getBoundingClientRect().top,',
    'position:getComputedStyle(document.querySelector("[data-online-library-suggestions]")).position};',
  ].join("\n"));
  assert.equal(drop.position,"absolute");
  assert(Math.abs(drop.before-drop.after)<1,"Autocomplete pushed the mobile panels down");

  // Boot the SHA-pinned Sierra CRT through the real game-page launch path.
  await emulate(session, 1440, 900, false);
  const crossfireUrl = "http://" + host + ":" + port + "/emulator/c64/?game=archive-02121&autoplay=1";
  await wd("POST", "/session/"+session+"/url", {url:crossfireUrl + "&ccg_arena_preview=crossfire"});
  let framed;
  for (let attempt = 0; attempt < 100; attempt++) {
    framed = await evaluate(session, `
      const stage = document.querySelector('[data-ccg-arena-frame="crossfire"]');
      if (!stage || !getComputedStyle(stage).backgroundImage.includes("crossfire-original-frame.webp")) return null;
      const canvas = stage.querySelector("canvas").getBoundingClientRect();
      const frame = stage.getBoundingClientRect();
      return {
        ratio: canvas.width / canvas.height,
        left: (canvas.left - frame.left) / frame.width,
        right: (canvas.right - frame.left) / frame.width,
        top: (canvas.top - frame.top) / frame.height,
        bottom: (canvas.bottom - frame.top) / frame.height,
        board: Boolean(document.querySelector('[data-ccg-arena-preview="crossfire"]'))
      };
    `);
    if (framed) break;
    await sleep(250);
  }
  assert(framed?.board, "Verified Crossfire must start with its preview and artwork");
  await screenshot(session, "sierra-desktop");
  async function checkCompactDesktopBoard(id,lowerSelector,bezelSelector){
    let result;
    for(let attempt=0;attempt<40;attempt++){
      result=await evaluate(session,`
      const stage=document.querySelector('[data-ccg-arena-frame="${id}"]');
      const lower=document.querySelector(${JSON.stringify(lowerSelector)});
      const list=lower?.querySelector('.ccg-arena-compact-rows');
      const rows=list?[...list.children]:[];
      const bezel=stage?.querySelector(${JSON.stringify(bezelSelector)});
      const canvas=stage?.querySelector('canvas')?.getBoundingClientRect();
      const r=bezel?.getBoundingClientRect(),f=stage?.getBoundingClientRect();
      const bezelRows=[...(bezel?.querySelectorAll('.ccg-arena-compact-rows li')??[])];
      const last=bezelRows.at(-1)?.getBoundingClientRect();
      return {count:rows.length,compact:rows.every(x=>x.getBoundingClientRect().height<=32&&x.getBoundingClientRect().height>=18),
        numeric:rows.every(x=>x.querySelector('.ccg-arena-compact-points')&&getComputedStyle(x.querySelector('.ccg-arena-compact-points')).fontFamily.includes('monospace')),
        bezelCount:bezelRows.length,
        bezelTenthVisible:!!(r&&last&&last.height>0&&last.bottom<=r.bottom+1),
        bezelCompact:!!(r&&f&&f.height>0&&r.height/f.height<=0.36),
        bezelOutside:!!(r&&f&&canvas&&r.width>0&&r.height>0&&r.left>=f.left-1&&r.right<=f.right+1&&r.top>=f.top-1&&r.bottom<=f.bottom+1&&(r.left>=canvas.right||r.right<=canvas.left||r.top>=canvas.bottom||r.bottom<=canvas.top))};
    `);
      if(result.count===10&&result.compact&&result.numeric&&result.bezelCount===10&&result.bezelTenthVisible&&result.bezelOutside&&result.bezelCompact)break;
      await sleep(100);
    }
    assert(result.count===10&&result.compact&&result.numeric&&result.bezelCount===10&&result.bezelTenthVisible&&result.bezelOutside&&result.bezelCompact,
      `${id} uses the same compact ten-row layout and keeps the board outside the CRT: ${JSON.stringify(result)}`);
  }
  await checkCompactDesktopBoard("crossfire",".ccg-arena-preview__board",".ccg-arena-cabinet-board");
  assert(Math.abs(framed.ratio - 4 / 3) < 0.01, "Crossfire artwork must frame a 4:3 canvas");
  assert(framed.left > .18 && framed.right < .82 && framed.top > .19 && framed.bottom < .86,
    "The gameplay canvas must fit in the artwork opening: " + JSON.stringify(framed));
  await evaluate(session, `
    document.querySelector('.ccg-arena-preview__modes button:last-child').click();
    return true;
  `);
  assert.equal(await evaluate(session, `
    return document.querySelector('.ccg-arena-preview__modes button:last-child').getAttribute('aria-pressed');
  `), "true", "The Top 10 board remains selectable during gameplay");
  assert.equal(await evaluate(session, `
    const buttons=document.querySelectorAll('.ccg-arena-preview__modes button');
    return buttons.length===1&&buttons[0].textContent==="TOP 10";
  `), true, "Default-off preview must offer only the Top 10 board");
  // Old Crossfire PRG bookmarks now redirect to the verified Sierra CRT.
  // Without ANY special query parameter, that ordinary LOAD must auto-mount
  // the Arena, retaining the original artwork and empty (unranked) slots.
  await wd("POST", "/session/"+session+"/url", {url:crossfireUrl.replace("archive-02121", "blast-0448")});
  let automaticallyFramed = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    automaticallyFramed = await evaluate(session, `
      return document.querySelector('[data-online-library-status]')?.textContent === "GAME STARTED" &&
        document.querySelector('[data-ccg-arena-frame="crossfire"]') !== null &&
        document.querySelector('[data-ccg-arena-preview="crossfire"]') !== null;
    `);
    if (automaticallyFramed) break;
    await sleep(250);
  }
  assert(automaticallyFramed,
    "An ordinary verified Sierra CRT LOAD must automatically mount its Arena, without URL opt-in");
  const sierraScoresDisabled = await evaluate(session, `
    return document.querySelector('[data-ccg-arena-preview="crossfire"]')?.textContent.includes("SCORE SUBMISSIONS DISABLED");
  `);
  assert.equal(sierraScoresDisabled,true,
    "Unverified Sierra cartridge runs must never claim real score recording");

  // Launch the pinned cartridge on a coarse-pointer device. Exercise the
  // actual mobile controls and measure what paints, including rotated phones.
  await emulate(session, 390, 844, true);
  const sierraUrl = crossfireUrl.replace("archive-02121", "owner-crt-more-crossfiresierraonline-0c60e852f438") + "&start=1";
  delaySierraStyle=true;
  await wd("POST","/session/"+session+"/goog/cdp/execute",{
    cmd:"Network.setCacheDisabled",params:{cacheDisabled:true}
  });
  const startupProbe=await wd("POST","/session/"+session+"/goog/cdp/execute",{
    cmd:"Page.addScriptToEvaluateOnNewDocument",params:{source:`
      window.__sierraStartupProbe={frames:0,insertions:0,visibleFrames:0,visibleInsertions:0,artworkFrames:0,stop:false};
      const probe=window.__sierraStartupProbe;
      const sample=()=>{
        if(probe.stop)return;
        const panel=document.querySelector('[data-ccg-arena-preview="crossfire"]');
        if(panel){
          probe.frames++;
          if(getComputedStyle(panel).display!=="none" && panel.getClientRects().length)probe.visibleFrames++;
        }
        const stage=document.querySelector(".ccg-c64-screen-stage");
        if(stage && getComputedStyle(stage).backgroundImage.includes("crossfire-original-frame.webp"))probe.artworkFrames++;
        requestAnimationFrame(sample);
      };
      const observer=new MutationObserver(records=>{
        for(const record of records)for(const node of record.addedNodes){
          if(node.nodeType===1 && node.matches('[data-ccg-arena-preview="crossfire"]')){
            probe.insertions++;
            if(!node.hidden)probe.visibleInsertions++;
          }
        }
      });
      observer.observe(document,{childList:true,subtree:true});
      requestAnimationFrame(sample);
    `}
  });
  await wd("POST", "/session/" + session + "/url", { url: sierraUrl });
  let mobileStarted = false;
  for (let attempt = 0; attempt < 120; attempt++) {
    mobileStarted = await evaluate(session, `
      const console = document.querySelector(".ccg-c64-console.is-mobile-playing");
      const run = console?.querySelector('[data-local-run-phase="running"][data-one-click-phase="done"]');
      return Boolean(run?.querySelector(".ccg-arena-preview__run strong")?.textContent.match(/^\\d{6}$/)
        && console.querySelector("[data-mobile-joystick-swap]")?.textContent.includes("PORT 2")
        && !console.querySelector("[data-mobile-arena-toggle]").hidden
        && getComputedStyle(console.querySelector(".ccg-c64-screen-stage")).backgroundImage === "none"
        && getComputedStyle(console.querySelector('[data-ccg-arena-preview="crossfire"]')).display === "none");
    `);
    if (mobileStarted) break;
    await sleep(250);
  }
  assert(mobileStarted, "One-click Sierra phone boot must retain local scoring and port 2 while hiding decorative artwork and score strip");
  const startupTrace=await evaluate(session,"window.__sierraStartupProbe.stop=true;return window.__sierraStartupProbe;");
  assert(startupTrace.frames>0 && startupTrace.insertions>0,"Startup probe must observe actual Sierra panel insertion: "+JSON.stringify(startupTrace));
  assert.equal(startupTrace.visibleInsertions,0,"Sierra scoreboard was not hidden at insertion");
  assert.equal(startupTrace.visibleFrames,0,"Sierra scoreboard flashed during phone loading");
  assert.equal(startupTrace.artworkFrames,0,"Sierra desktop artwork flashed during phone loading");
  await wd("POST","/session/"+session+"/goog/cdp/execute",{
    cmd:"Page.removeScriptToEvaluateOnNewDocument",params:{identifier:startupProbe.identifier}
  });
  await wd("POST","/session/"+session+"/goog/cdp/execute",{
    cmd:"Network.setCacheDisabled",params:{cacheDisabled:false}
  });
  delaySierraStyle=false;

  // Actual Chromium touch events, not synthetic DOM pointer handlers:
  // start inside the controller, steer beyond its edge, then lift.
  const touchCommand = (type, points) => wd("POST","/session/"+session+"/goog/cdp/execute",{
    cmd:"Input.dispatchTouchEvent",params:{type,touchPoints:points}
  });
  const padGeometry=await evaluate(session,`
    const p=document.querySelector(".ccg-c64-touch-dpad"), b=document.querySelector("[data-touch-pad-mode]");
    if(b.getAttribute("aria-pressed")==="true")b.click();
    const r=p.getBoundingClientRect();
    return {x:r.x+r.width/2,y:r.y+r.height/2,right:r.right,width:r.width,vw:innerWidth};
  `);
  const inside={x:Math.round(padGeometry.x+padGeometry.width/3),y:Math.round(padGeometry.y),id:1};
  const outside={x:Math.round(Math.min(padGeometry.right+12,padGeometry.vw-2)),y:inside.y,id:1};
  assert(outside.x>padGeometry.right,"Test needs real off-edge touch space");
  const directionPressed=()=>evaluate(session,`
    return document.querySelector('.ccg-c64-touch-dpad button[data-joy-mask="8"]').getAttribute("aria-pressed")==="true";
  `);
  for(const mode of ["dpad","stick"]){
    if(mode==="stick")await evaluate(session,'document.querySelector("[data-touch-pad-mode]").click();');
    try {
      await touchCommand("touchStart",[inside]);
      await sleep(80);
      assert.equal(await directionPressed(),true,mode+" must steer right");
      await touchCommand("touchMove",[outside]);
      await sleep(80);
      assert.equal(await directionPressed(),true,mode+" must retain right beyond the visible pad");
    } finally {
      await touchCommand("touchEnd",[]);
    }
    await sleep(80);
    assert.equal(await directionPressed(),false,mode+" must release on finger lift");
    if(mode==="stick"){
      const centered=await evaluate(session,`
        const s=document.querySelector(".ccg-c64-touch-dpad").style;
        return s.getPropertyValue("--ccg-stick-x")==="0%" && s.getPropertyValue("--ccg-stick-y")==="0%";
      `);
      assert(centered,"Thumbstick must visually centre on release");
    }
  }
  await evaluate(session,'document.querySelector("[data-touch-pad-mode]").click();');
  console.log("PASS real Chromium touch capture beyond the D-pad and thumbstick");

  const mobileArenaLayout = `
    const rect = el => el.getBoundingClientRect();
    const node = selector => document.querySelector(selector);
    const panel = node("[data-ccg-arena-preview]");
    const board = panel.querySelector(".ccg-arena-preview__board");
    const viewport = rect(node(".ccg-c64-console"));
    const bounds = rect(panel);
    const bezel = rect(node(".ccg-c64-screen-bezel"));
    const screen = rect(node(".ccg-c64-screen-stage"));
    const touch = rect(node(".ccg-c64-touch-controls"));
    // SCORE overlays the game and lower controls, but never the phone playbar.
    const protectedSelectors = ["[data-mobile-playbar]"];
    const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1
      && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    const fits = box => box.width > 0 && box.height > 0 && box.top >= viewport.top - 1
      && box.bottom <= viewport.bottom + 1 && box.left >= viewport.left - 1 && box.right <= viewport.right + 1;
    const toggle = node("[data-mobile-arena-toggle]");
    const blocked = ["[data-mobile-exit-game]", "[data-mobile-zoom-toggle]", "[data-mobile-arena-toggle]",
      "[data-mobile-keyboard-toggle]"].filter(selector => {
      const element = node(selector);
      const box = rect(element);
      return !element.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
    });
    return {
      blocked,
      expanded: toggle.getAttribute("aria-expanded"),
      toggleText: toggle.textContent.trim(),
      jumpHidden: node(".ccg-c64-touch-jump:not(.ccg-c64-touch-start)").hidden,
      startVisible: !node(".ccg-c64-touch-start").hidden,
      startKey: node(".ccg-c64-touch-start").getAttribute("data-c64-fkey"),
      boardVisible: getComputedStyle(panel).display !== "none" && getComputedStyle(board).display !== "none",
      boardOnly: getComputedStyle(panel).display === "none" ||
        (getComputedStyle(panel.querySelector(".ccg-arena-preview__intro")).display === "none" &&
         getComputedStyle(panel.querySelector(".ccg-arena-preview__start")).display === "none" &&
         getComputedStyle(panel.querySelector(".ccg-arena-preview__run")).display === "none" &&
         getComputedStyle(panel.querySelector(".ccg-arena-preview__modes")).display !== "none"),
      artworkRemoved: getComputedStyle(node(".ccg-c64-screen-stage")).backgroundImage === "none",
      scoreStripVisible: panel.querySelector(".ccg-arena-preview__run").getClientRects().length > 0,
      panelFits: fits(bounds),
      gameSize: {width: bezel.width, height: bezel.height, stageHeight: screen.height},
      screenFits: bezel.top >= screen.top - 1 && bezel.bottom <= screen.bottom + 1 && fits(bezel) && bezel.width >= 48 && Math.abs(bezel.width / bezel.height - 4 / 3) < 0.03,
      controlsFit: [toggle, node(".ccg-c64-touch-fire"), node(".ccg-c64-touch-start")].every(el => fits(rect(el))),
      panelOverlaps: protectedSelectors.filter(selector => overlap(bounds, rect(node(selector)))),
      touchTop: touch.top,
      zoomed: node("[data-mobile-zoom-toggle]").getAttribute("aria-pressed")
    };
  `;
  for (const [width, height] of [[320,680], [360,780], [390,844], [680,320], [780,360], [844,390]]) {
    await emulate(session, width, height, true);
    const compact = await evaluate(session, mobileArenaLayout);
    for (const [open, zoom] of [[false,false], [true,false], [true,true], [false,true]]) {
      if (open !== (await evaluate(session, mobileArenaLayout)).boardVisible) {
        await evaluate(session, 'document.querySelector("[data-mobile-arena-toggle]").click();');
      }
      if (zoom !== ((await evaluate(session, mobileArenaLayout)).zoomed === "true")) {
        await evaluate(session, 'document.querySelector("[data-mobile-zoom-toggle]").click();');
      }
      const layout = await evaluate(session, mobileArenaLayout);
      const state = `${width}x${height} Arena=${open} Zoom=${zoom}: ${JSON.stringify(layout)}`;
      if (!zoom) await screenshot(session, `sierra-${width}x${height}-${open ? "leaderboard" : "gameplay-only"}`);
      assert.equal(layout.expanded, String(open), state);
      assert.equal(layout.zoomed, String(zoom), state);
      assert.equal(layout.boardVisible, open, state);
      assert.equal(layout.toggleText, open ? "CLOSE SCORE" : "SCORE", state);
      assert(layout.jumpHidden && layout.startVisible && layout.startKey === "F1",
        "Verified Sierra mobile must show F1 START instead of joystick JUMP: " + state);
      assert(layout.screenFits && layout.controlsFit, state);
      assert(!layout.scoreStripVisible && layout.boardOnly && layout.artworkRemoved, state);
      if (open) assert(layout.panelFits, state);
      assert.deepEqual(layout.panelOverlaps, [], state);
      assert.deepEqual(layout.blocked, [], state);
      assert(Math.abs(layout.touchTop - compact.touchTop) < 1, state);
    }
    await evaluate(session, 'document.querySelector("[data-mobile-zoom-toggle]").click();');
    console.log("PASS Sierra mobile Arena geometry " + width + "x" + height);
  }

  const waitFor = async (script, message) => {
    for (let attempt = 0; attempt < 40; attempt++) {
      if (await evaluate(session, script)) return;
      await sleep(100);
    }
    assert.fail(message);
  };
  const tap = async selector => {
    const point = await evaluate(session, `
      const button = document.querySelector(${JSON.stringify(selector)});
      const box = button.getBoundingClientRect();
      const x = Math.round(box.x + box.width / 2), y = Math.round(box.y + box.height / 2);
      return button.contains(document.elementFromPoint(x, y)) ? {x, y} : null;
    `);
    assert(point, `${selector} must be reachable by touch`);
    await touchCommand("touchStart", [{...point, id:1}]);
    await touchCommand("touchEnd", []);
  };
  await evaluate(session, `
    window.__fullscreenErrors = [];
    window.addEventListener("error", event => window.__fullscreenErrors.push(event.message));
  `);
  for (const [width, height] of [[390,844], [844,390]]) {
    await emulate(session, width, height, true);
    // The normal Full Screen button is behind the immersive console. Activate
    // its real handler during a trusted touch event on the visible playbar.
    await evaluate(session, `
      document.querySelector("[data-mobile-zoom-toggle]").addEventListener("click", event => {
        event.stopImmediatePropagation();
        document.querySelector("[data-fullscreen]").click();
      }, {capture:true, once:true});
    `);
    await tap("[data-mobile-zoom-toggle]");
    await waitFor(`return document.fullscreenElement?.matches(".ccg-c64-console")`,
      `Phone fullscreen must include the console at ${width}x${height}`);
    const layout = await evaluate(session, `
      const options = document.querySelector(".ccg-c64-touch-options");
      const buttons = [...options.querySelectorAll("button")].filter(button => button.getClientRects().length);
      const rows = new Set(buttons.map(button => Math.round(button.getBoundingClientRect().top)));
      return {buttons:buttons.length, rows:rows.size, display:getComputedStyle(options).display};
    `);
    assert(layout.buttons > 1 && layout.rows === 1 && layout.display === "grid",
      `Fullscreen options must fit one row at ${width}x${height}: ${JSON.stringify(layout)}`);
    await tap("[data-mobile-arena-toggle]");
    assert.equal((await evaluate(session, mobileArenaLayout)).boardVisible, true);
    await tap("[data-mobile-arena-toggle]");
    assert.equal((await evaluate(session, mobileArenaLayout)).boardVisible, false);
    if (width < height) {
      await evaluate(session, "void document.exitFullscreen();");
      await waitFor("return !document.fullscreenElement", "Native fullscreen must exit before rotation");
    }
  }
  await tap("[data-mobile-exit-game]");
  await waitFor(`return !document.fullscreenElement && !document.querySelector(".ccg-c64-console.is-mobile-playing")`,
    "EXIT GAME must leave fullscreen and return to the library");
  assert.deepEqual(await evaluate(session, "return window.__fullscreenErrors;"), []);
  console.log("PASS native mobile fullscreen, SCORE, EXIT GAME and SID event errors");
  await emulate(session, 1440, 900, false);


  // Dropzone is a separate exact-ROM local-only Arena. On phones the original
  // game occupies the play area with NO decorative artwork or score strip.
  // SCORE must expose only a leaderboard, with no server submissions.
  const dropzoneUrl = "http://" + host + ":" + port +
    "/emulator/c64/?game=owner-crt-more-dropzone&autoplay=1";
  await emulate(session,390,844,true);
  await wd("POST", "/session/" + session + "/url", {url:dropzoneUrl});
  let dropzoneMounted=false;
  for(let attempt=0;attempt<100;attempt++){
    dropzoneMounted=await evaluate(session,`
      const game=document.querySelector('.ccg-c64-console.is-mobile-playing');
      const stage=game?.querySelector('[data-ccg-arena-frame="dropzone"]');
      const panel=game?.querySelector('[data-ccg-arena-preview="dropzone"]');
      const toggle=game?.querySelector('[data-mobile-arena-toggle]');
      return Boolean(stage&&panel&&toggle&&!toggle.hidden&&
        getComputedStyle(stage).backgroundImage==="none"&&
        getComputedStyle(panel).display==="none"&&
        game.querySelector('[data-mobile-joystick-swap]')?.textContent.includes("PORT 2"));
    `);
    if(dropzoneMounted)break;
    await sleep(250);
  }
  assert(dropzoneMounted,
    "Dropzone phone gameplay must have no decorative frame/score strip and retain port 2");
  const inspectDropzone=()=>evaluate(session,`
    const game=document.querySelector(".ccg-c64-console.is-mobile-playing");
    const panel=game.querySelector('[data-ccg-arena-preview="dropzone"]');
    const stage=game.querySelector('[data-ccg-arena-frame="dropzone"]');
    const show=e=>getComputedStyle(e).display!=="none"&&e.getClientRects().length>0;
    const view=show(panel);
    return {view,artwork:getComputedStyle(stage).backgroundImage,
      board:show(panel.querySelector(".ccg-arena-preview__board")),
      modes:show(panel.querySelector(".ccg-arena-preview__modes")),
      intro:show(panel.querySelector(".ccg-arena-preview__intro")),
      start:show(panel.querySelector(".ccg-arena-preview__start")),
      run:show(panel.querySelector(".ccg-arena-preview__run")),
      expanded:game.querySelector('[data-mobile-arena-toggle]').getAttribute("aria-expanded"),
      text:game.querySelector('[data-mobile-arena-toggle]').textContent.trim()};
  `);
  for(const [width,height] of [[390,844],[844,390]]){
    await emulate(session,width,height,true);
    const before=await inspectDropzone();
    assert.equal(before.view,false,"Dropzone must hide the score strip in phone gameplay");
    assert.equal(before.artwork,"none","Dropzone phone artwork must be absent");
    const actions=await evaluate(session,`
      const screen=document.querySelector("#ccg-c64-screen").getBoundingClientRect();
      const buttons=document.querySelectorAll(".ccg-c64-touch-actions button:not([hidden])");
      return {
        screenHeight:screen.height,
        inputs:Array.from(buttons,button=>{
          const r=button.getBoundingClientRect();
          const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
          return [button.textContent,button.dataset.gameAction||button.dataset.joyMask,
            r.width>=44 && r.height>=44 && button.contains(hit)];
        })
      };
    `);
    assert(actions.screenHeight>180, "Dropzone play area must survive landscape controls");
    // Published pages insert this sibling outside the emulator. A pointer
    // hit check alone misses its opaque background over EXIT and SCORE.
    const stripHidden = await evaluate(session,`
      const strip=document.createElement('aside');
      strip.className='ccg-mode-identity';
      strip.textContent='COMMODORE 64 MODE';
      strip.style.cssText='height:32px;pointer-events:none;display:block';
      document.body.prepend(strip);
      try { return strip.getClientRects().length===0; }
      finally { strip.remove(); }
    `);
    assert(stripHidden, "The site mode strip must not cover mobile gameplay");
    assert.deepEqual(actions.inputs,[["FIRE","16",true],["BOMB","Space",true],["CLOAK","KeyC",true]]);

    await evaluate(session,'document.querySelector("[data-mobile-arena-toggle]").click();');
    const open=await inspectDropzone();
    assert(open.view&&open.board&&open.modes&&!open.intro&&!open.start&&!open.run,
      "Dropzone SCORE must show ONLY the leaderboard: "+JSON.stringify(open));
    assert.equal(open.expanded,"true");
    assert.equal(open.text,"CLOSE SCORE");
    await screenshot(session,"dropzone-"+width+"x"+height+"-leaderboard");
    await evaluate(session,'document.querySelector("[data-mobile-arena-toggle]").click();');
    const closed=await inspectDropzone();
    assert.equal(closed.view,false,"Closing Dropzone SCORE must restore gameplay");
    assert.equal(closed.text,"SCORE");
  }
  // Set a key, close the keyboard, then restore the built-in controls.
  await tap("[data-mobile-keyboard-toggle]");
  await tap("[data-edit-buttons]");
  await evaluate(session, `
    const row=document.querySelector("[data-button-fields] > div");
    row.querySelector("select").value="KeyP";
    row.querySelector("input").value="Pause";
  `);
  await tap("[data-button-editor] [data-save]");
  assert.equal(await evaluate(session,'return document.querySelector("[data-game-action=KeyP]").textContent;'),"PAUSE");
  await tap("[data-mobile-keyboard-toggle]");
  await tap("[data-edit-buttons]");
  await tap("[data-button-editor] [data-defaults]");
  assert.deepEqual(await evaluate(session,'return Array.from(document.querySelectorAll("[data-game-action]"), b=>b.textContent);'),["BOMB","CLOAK"]);
  await tap("[data-mobile-arena-toggle]");
  assert.equal((await inspectDropzone()).expanded, "true");
  await emulate(session, 1000, 600, true);
  await emulate(session, 390, 844, true);
  const afterRotation = await inspectDropzone();
  assert.equal(afterRotation.expanded, "false", "Dropzone must close SCORE when crossing the phone breakpoint");
  assert.equal(afterRotation.view, false, "Returning to the phone layout must hide Dropzone's scoreboard");
  // The fix must hide the injected identity strip only while playing.
  // Use the real EXIT action, not a synthetic removal of the body class.
  await evaluate(session,`
    const strip=document.createElement('aside');
    strip.id='ccg-test-mode-identity';
    strip.className='ccg-mode-identity';
    strip.textContent='COMMODORE 64 MODE';
    strip.style.cssText='height:32px;pointer-events:none;display:block';
    document.body.prepend(strip);
  `);
  try {
    assert(await evaluate(session,"return document.querySelector('#ccg-test-mode-identity').getClientRects().length===0;"),
      "The injected mode strip must stay hidden during phone play");
    await tap("[data-mobile-exit-game]");
    await waitFor("return !document.body.classList.contains('is-mobile-playing') && document.querySelector('#ccg-test-mode-identity').getBoundingClientRect().height===32", "EXIT must restore the mode identity strip");
  } finally {
    await evaluate(session,"document.querySelector('#ccg-test-mode-identity')?.remove();");
  }
  await emulate(session,1440,900,false);
  await wd("POST","/session/"+session+"/url",{url:dropzoneUrl});
  let dropzoneDesktop=false;
  for(let attempt=0;attempt<100;attempt++){
    dropzoneDesktop=await evaluate(session,`
      const stage=document.querySelector('[data-ccg-arena-frame="dropzone"]');
      return Boolean(stage&&getComputedStyle(stage).backgroundImage.includes("dropzone/overlay.webp"));
    `);
    if(dropzoneDesktop)break;
    await sleep(250);
  }
  assert(dropzoneDesktop,"Dropzone desktop must retain the original framed artwork");
  await checkCompactDesktopBoard("dropzone",".ccg-arena-preview__board",".ccg-arena-cabinet-board");
  console.log("PASS Dropzone phone leaderboard-only view and desktop artwork isolation");

  // The two visual-only CRTs should show their art on a full-size touch
  // tablet while keeping the phone layout and the original touch controls.
  for (const id of ["aztec-challenge", "paradroid"]) {
    await emulate(session,1440,900,false);
    await wd("POST","/session/"+session+"/url",{url:`http://${host}:${port}/emulator/c64/?game=owner-crt-more-${id}&autoplay=1`});
    await waitFor(`return document.querySelector('[data-ccg-arena-frame="${id}"]') && document.querySelector('.ccg-future-board-below .ccg-arena-compact-rows')?.children.length===10`, `${id} has complete desktop leaderboard`);
    await checkCompactDesktopBoard(id,".ccg-future-board-below",".ccg-future-local-board");
    await screenshot(session,id+"-desktop-top10");
    await emulate(session, 900, 1024, true);
    await wd("POST", "/session/"+session+"/url", {
      url: `http://${host}:${port}/emulator/c64/?game=owner-crt-more-${id}&autoplay=1`
    });
    const stageQuery = JSON.stringify(`[data-ccg-arena-frame="${id}"]`);
    await waitFor(`return document.querySelector('.ccg-c64-console.is-mobile-playing') &&
      getComputedStyle(document.querySelector(${stageQuery}) || document.body).backgroundImage.includes(${JSON.stringify(id + "/overlay.webp")});`,
      `${id} must mount its approved cabinet on the touch tablet`);
    for (const [width, height] of [[900, 1024], [1024, 768]]) {
      await emulate(session, width, height, true);
      const layout = await evaluate(session, `
        const stage=document.querySelector(${stageQuery});
        const canvas=stage.querySelector('canvas').getBoundingClientRect();
        const fire=document.querySelector('.ccg-c64-touch-fire').getBoundingClientRect();
        const frame=stage.getBoundingClientRect();
        return {
          art:getComputedStyle(stage).backgroundImage,
          ratio:canvas.width/canvas.height,
          inside:canvas.left>=frame.left && canvas.top>=frame.top &&
            canvas.right<=frame.right && canvas.bottom<=frame.bottom,
          fire:fire.height>0 && fire.top>=frame.bottom-1,
          scoreOutside:[...stage.querySelectorAll('.ccg-future-local-score,.ccg-future-local-board')].every(el=>{
            const r=el.getBoundingClientRect();
            return r.width>0&&r.height>0&&r.left>=frame.left-1&&r.right<=frame.right+1&&
              r.top>=frame.top-1&&r.bottom<=frame.bottom+1&&(r.right<=canvas.left||r.left>=canvas.right||r.bottom<=canvas.top||r.top>=canvas.bottom);
          }),
          slots:document.querySelector('.ccg-future-board-below .ccg-future-ranked-rows')?.children.length,
          bezelSlots:stage.querySelector('.ccg-future-local-board .ccg-future-ranked-rows')?.children.length??0,
          lowerHidden:getComputedStyle(document.querySelector('.ccg-future-board-below')).display==='none',
          refreshOutside:[...document.querySelectorAll('.ccg-c64-console.is-mobile-playing > .ccg-future-ranked-refresh')].some(el=>getComputedStyle(el).display!=='none'),
          scoreAvailable:!document.querySelector('[data-mobile-arena-toggle]').hidden&&getComputedStyle(document.querySelector('[data-mobile-arena-toggle]')).display!=='none',
          scoreClosed:stage.querySelector('.ccg-future-phone-score').hidden,
          geometry:[frame.x,frame.y,frame.width,frame.height,fire.x,fire.y,fire.width,fire.height],
          sierraStartHidden:document.querySelector('.ccg-c64-touch-start').hidden
        };
      `);
      assert(layout.art.includes(id+"/overlay.webp") && Math.abs(layout.ratio-4/3)<0.02 &&
        layout.inside && layout.fire && layout.scoreOutside && layout.slots===10 && layout.bezelSlots===10 && layout.sierraStartHidden && layout.lowerHidden && !layout.refreshOutside && layout.scoreAvailable && layout.scoreClosed,
        `${id} touch tablet ${width}×${height} cabinet or input geometry: ${JSON.stringify(layout)}`);
      await tap('[data-mobile-arena-toggle]');
      const openLayout=await evaluate(session,`
        const stage=document.querySelector(${stageQuery}),panel=stage.querySelector('.ccg-future-phone-score');
        const frame=stage.getBoundingClientRect(),fire=document.querySelector('.ccg-c64-touch-fire').getBoundingClientRect();
        return {open:!panel.hidden&&getComputedStyle(panel).display!=='none',
          rows:panel.querySelector('.ccg-arena-compact-rows').children.length,
          geometry:[frame.x,frame.y,frame.width,frame.height,fire.x,fire.y,fire.width,fire.height]};
      `);
      assert(openLayout.open&&openLayout.rows===10,`${id} tablet SCORE presents all ten rows`);
      assert.deepEqual(openLayout.geometry,layout.geometry,`${id} tablet SCORE must never reflow the stage or FIRE`);
      await tap('[data-mobile-arena-toggle]');
      assert.equal(await evaluate(session,`return document.querySelector('.ccg-future-phone-score').hidden`),true,`${id} tablet SCORE closes`);
    }
    for (const [width, height] of [[390, 844], [844, 390]]) {
      await emulate(session, width, height, true);
      assert.equal(await evaluate(session, `
        return getComputedStyle(document.querySelector(${stageQuery})).backgroundImage.includes('/overlay.webp');
      `), false, `${id} keeps unobstructed phone gameplay in both orientations`);
      const scoreQuery='[data-mobile-arena-toggle]';
      await waitFor(`return !document.querySelector('${scoreQuery}').hidden && document.querySelector('.ccg-future-phone-score').hidden`, `${id} phone SCORE available and closed`);
      await tap(scoreQuery);
      assert.equal(await evaluate(session,`return document.querySelector('.ccg-future-phone-score .ccg-future-ranked-rows').children.length===10 && getComputedStyle(document.querySelector('.ccg-future-board-below')).display==='none'`),true,`${id} ten compact phone slots; no second board over play`);
      assert.equal(await evaluate(session, `return document.querySelector('${scoreQuery}').getAttribute('aria-expanded')==='true' && !document.querySelector('.ccg-future-phone-score').hidden && getComputedStyle(document.querySelector('.ccg-future-phone-score')).display!=='none' && document.querySelector('.ccg-future-phone-score').textContent.includes(${JSON.stringify('SCORING CLOSED')})`),true,`${id} SCORE opens local-only display`);
      await tap(scoreQuery);
      assert.equal(await evaluate(session, `return document.querySelector('.ccg-future-phone-score').hidden && document.querySelector('${scoreQuery}').getAttribute('aria-expanded')==='false'`),true,`${id} SCORE closes without leaving gameplay`);
    }
    await tap("[data-mobile-exit-game]");
    await waitFor(`return !document.querySelector(${stageQuery}) && !document.querySelector('.ccg-future-phone-score') && document.querySelector('[data-mobile-arena-toggle]').hidden`, `${id} cabinet and score controls must clear on exit`);
  }
  await emulate(session, 1440, 900, false);
  console.log("PASS Aztec Challenge and Paradroid touch tablet, phone and exit isolation");

  // Crossfire - Tron is a different PRG; keep its normal launch completely
  // separate, without a Sierra Arena panel, frame or any HelioHost score call.
  await wd("POST", "/session/"+session+"/url", {url:crossfireUrl.replace("archive-02121", "archive-02122")});
  let tronStarted = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    tronStarted = await evaluate(session, `
      return document.querySelector('[data-online-library-status]')?.textContent === "GAME STARTED";
    `);
    if (tronStarted) break;
    await sleep(250);
  }
  assert(tronStarted, "Crossfire - Tron must remain launchable");
  assert.equal(await evaluate(session, `
    return document.querySelector('[data-ccg-arena-frame], [data-ccg-arena-style], [data-ccg-arena-preview]') !== null;
  `), false, "Crossfire - Tron must never mount Sierra's high-score panel");
  console.log("PASS verified Sierra CRT automatic Arena, blank score state and Tron isolation");

  const fullButton = await wd("POST", "/session/"+session+"/element", {using:"css selector", value:"[data-fullscreen]"});
  const fullButtonId = fullButton["element-6066-11e4-a52e-4f735466cecf"];
  await wd("POST", "/session/"+session+"/element/"+fullButtonId+"/click", {});
  await waitFor(`return document.fullscreenElement?.matches(".ccg-c64-screen-stage")`,
    "Desktop fullscreen must continue to target the game screen");
  await evaluate(session, "void document.exitFullscreen();");
  await waitFor("return !document.fullscreenElement", "Desktop must exit native fullscreen");

  // Real history traversal must retain the same document and restart its
  // actual emulator frame callback after pagehide cancelled the old loop.
  await evaluate(session, `
    window.__c64History = {restored:false, frames:0};
    window.addEventListener("pageshow", event => { window.__c64History.restored = event.persisted; });
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => callback.name === "frameLoop"
      ? raf(time => { window.__c64History.frames++; callback(time); })
      : raf(callback);
  `);
  await waitFor("return window.__c64History.frames > 0", "Emulator must be running before leaving the page");
  await wd("POST", "/session/"+session+"/url", {url:`http://${host}:${port}/__test/history-target`});
  await wd("POST", "/session/"+session+"/back", {});
  await waitFor("return window.__c64History?.restored === true", "Browser must restore the C64 document from BFCache");
  const framesOnReturn = await evaluate(session, "return window.__c64History.frames;");
  await waitFor(`return window.__c64History.frames > ${framesOnReturn}`, "Restored emulator must resume its frame loop");
  console.log("PASS desktop C64 resumes gameplay after real BFCache history traversal");

  console.log("PASS C64 rendered mobile game library and desktop audit");
} finally {
  if(session)try{await wd("DELETE","/session/"+session);}catch{}
  if(child)child.kill("SIGTERM");
  if(server.listening)await new Promise(resolve=>server.close(resolve));
}
