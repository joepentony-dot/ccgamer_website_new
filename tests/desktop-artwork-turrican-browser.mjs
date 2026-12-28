// Chromium qualification of real C64 core selection and real candidate WebP
// switching. The fixture manifest is test-only and never touches production.
import assert from "node:assert/strict";
import {documentHeaders,observeCsp,requireNoCspViolations} from "./desktop-artwork-browser-csp.mjs";
import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CCG_BROWSER_MODULE);
const batch=process.env.CCG_DESKTOP_BATCH_DIR;
assert.ok(batch);
const report=JSON.parse(fs.readFileSync(path.join(batch,"candidate-report.json")));
assert.equal(report.productionApproved,false);
const hash=b=>createHash("sha256").update(b).digest("hex");
const crtPath="emulator/c64/media/turrican-trilogy.crt";
const crt=fs.readFileSync(crtPath);
const sha=hash(crt);
assert.equal(sha,"b5f78050c95a74ca03c4727ecfffa772a21e35568139fe166cc247aae74c1636");
const entry={id:"turrican-trilogy",title:"Turrican Trilogy",format:"crt",approved:true,sha256:sha};
const slugs=["turrican","turrican-2-the-final-fight"], assets=new Map();
const manifest={version:1,entries:slugs.map((slug,i)=>{
  const row=report.entries.find(r=>r.slug===slug);
  assert.equal(row.status,"candidate-not-approved");
  assert.equal(row.compilationSlot,i+1);
  assert.equal(row.runtimeApproved,false);
  const data=fs.readFileSync(path.join(batch,row.candidate));
  assert.equal(hash(data),row.candidateSHA256);
  assets.set("/resources/images/emulator-cabinets/"+slug+"/overlay.webp",data);
  return {entryId:entry.id,slug,compilationSlot:i+1,runtimeApproved:true,approved:true,
    mediaFormat:"crt",sha256:sha,artworkSHA256:row.candidateSHA256,artworkBytes:data.length};
})};
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,
  args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  page.setDefaultTimeout(120000);
  const requests=[];
    await observeCsp(page);
  await page.route("http://127.0.0.1:8766/**",async route=>{
    const p=new URL(route.request().url()).pathname;
    requests.push(p);
    if(p==="/")return route.fulfill({headers:documentHeaders,contentType:"text/html",body:'<!doctype html><div class="ccg-c64-console"><div class="ccg-c64-screen-stage" style="width:1000px;position:relative"><div class="ccg-c64-screen-bezel"><canvas id="screen" width="384" height="272" style="width:100%;display:block;image-rendering:pixelated"></canvas></div></div></div>'});
    if(p==="/emulator/c64/desktop-cabinets.json")return route.fulfill({json:manifest});
    if(assets.has(p))return route.fulfill({contentType:"image/webp",body:assets.get(p)});
    if(p==="/"+crtPath)return route.fulfill({contentType:"application/octet-stream",body:crt});
    if(/^\/emulator\/c64\/firmware\/(kernal-901227-03|basic-901226-01|chargen-901225-01)\.bin$/.test(p))
      return route.fulfill({contentType:"application/octet-stream",body:fs.readFileSync(p.slice(1))});
    if(p==="/resources/css/ccg-c64-desktop-cabinets.css")
      return route.fulfill({contentType:"text/css",body:fs.readFileSync(p.slice(1))});
    if(/^\/js\/ccg-c64\/(core|artwork)\/[a-zA-Z0-9_/-]+\.(js|mjs)$/.test(p) && fs.existsSync(p.slice(1)))
      return route.fulfill({contentType:"application/javascript",body:fs.readFileSync(p.slice(1))});
    return route.fulfill({status:404,body:""});
  });
  await page.goto("http://127.0.0.1:8766/");
  await page.evaluate(async ({entry,crtPath})=>{
    const {C64Machine}=await import("/js/ccg-c64/core/machine.js");
    const {KEY_MAP}=await import("/js/ccg-c64/core/cia.js");
    const mod=await import("/js/ccg-c64/artwork/desktop-cabinet.mjs");
    const bytes=async url=>new Uint8Array(await (await fetch(url)).arrayBuffer());
    const crt=await bytes("/"+crtPath);
    const roms={kernal:await bytes("/emulator/c64/firmware/kernal-901227-03.bin"),
      basic:await bytes("/emulator/c64/firmware/basic-901226-01.bin"),
      charRom:await bytes("/emulator/c64/firmware/chargen-901225-01.bin")};
    const m=new C64Machine();m.loadROMs(roms);m.loadCartridge(crt);
    const stage=document.querySelector(".ccg-c64-screen-stage");
    const frames=n=>{for(let i=0;i<n;i++)if(!m.runFrame())throw Error("frame stopped");};
    window.resetFixture=async()=>{mod.unmountDesktopCabinet(stage);m.reset();frames(240);
      await mod.mountTurricanCabinet({entry,bytes:crt,stage,machine:m,isCurrent:()=>true});};
    window.paintFixture=()=>document.querySelector("#screen").getContext("2d").putImageData(new ImageData(m.vic2.frameBuffer,384,272),0,0);
    window.selectFixture=(slot,n)=>{const k=KEY_MAP["Digit"+slot];m.cia1.setKey(...k,true);frames(5);
      m.cia1.setKey(...k,false);frames(n-5);};
    frames(240);
    await mod.mountTurricanCabinet({entry,bytes:crt,stage,machine:m,isCurrent:()=>true});
  },{entry,crtPath});
  await page.waitForTimeout(700);
  assert.equal(requests.filter(p=>p.includes("desktop-cabinets.json")).length,0);
  const stage=page.locator(".ccg-c64-screen-stage");
  for(const [i,frames] of [[0,1500],[1,600]]){
    if(i){await page.evaluate(()=>window.resetFixture());await page.waitForTimeout(700);
      assert.equal(await stage.getAttribute("data-ccg-desktop-cabinet"),null);}
    await page.evaluate(([slot,frames])=>window.selectFixture(slot,frames),[i+1,frames]);
    await page.waitForFunction(slug=>document.querySelector(".ccg-c64-screen-stage").dataset.ccgDesktopCabinet===slug,slugs[i]);
    assert.match(await stage.evaluate(el=>getComputedStyle(el).backgroundImage),/blob:/);
    assert.equal(requests.filter(p=>p.endsWith("/"+slugs[i]+"/overlay.webp")).length,1);
    // Capture actual emulator framebuffer, not staged box art or a simulated game.
    await page.evaluate(()=>window.paintFixture());
    if(process.env.CCG_DESKTOP_SCREENSHOT_DIR){
      await stage.screenshot({path:path.join(process.env.CCG_DESKTOP_SCREENSHOT_DIR,slugs[i]+".png")});
    }
  }
  await page.evaluate(()=>window.resetFixture());await page.waitForTimeout(700);
  await page.evaluate(()=>window.selectFixture(3,450));await page.waitForTimeout(700);
  assert.equal(await stage.getAttribute("data-ccg-desktop-cabinet"),null);
  assert.equal(requests.filter(p=>p.includes("/emulator-cabinets/")).length,2);
  await page.setViewportSize({width:800,height:800});
  assert.equal(await stage.getAttribute("data-ccg-desktop-cabinet"),null);
  await requireNoCspViolations(page);
  console.log("Real Chromium core + both decoded candidate WebPs: selection, reset, third-choice and touch/resize exclusion passed");
}finally{await browser.close();}
