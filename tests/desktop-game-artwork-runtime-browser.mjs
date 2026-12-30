// Real Chromium decode, secure hash, blob URL and DOM lifecycle against an
// actual unapproved pilot WebP. No production manifest, ROM or game writes.
import assert from "node:assert/strict";
import {documentHeaders,observeCsp,requireNoCspViolations} from "./desktop-artwork-browser-csp.mjs";
import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CCG_BROWSER_MODULE);
const pilot=process.env.CCG_DESKTOP_PILOT_DIR;
assert.ok(pilot,"candidate-only pilot directory required");
const report=JSON.parse(fs.readFileSync(path.join(pilot,"candidate-report.json")));
assert.equal(report.productionApproved,false);
const candidate=report.entries.find(row=>row.slug==="1942");
assert.equal(candidate.status,"candidate-not-approved");
const art=fs.readFileSync(path.join(pilot,candidate.candidate));
const hash=b=>createHash("sha256").update(b).digest("hex");
assert.equal(hash(art),candidate.candidateSHA256);
const media=[1,2,3];
const entry={id:"fixture-1942",title:"1942",approved:true,format:"prg",sha256:hash(Buffer.from(media))};
const manifest={version:1,entries:[{entryId:entry.id,slug:"1942",approved:true,mediaFormat:"prg",
  sha256:entry.sha256,artworkSHA256:candidate.candidateSHA256,artworkBytes:art.length}]};
const moduleSource=fs.readFileSync("js/ccg-c64/artwork/desktop-cabinet.mjs","utf8");
const selectionSource=fs.readFileSync("js/ccg-c64/artwork/turrican-selection.mjs","utf8");
const css=fs.readFileSync("resources/css/ccg-c64-desktop-cabinets.css","utf8");
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
  for(const mobile of [false,true]){
    const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:mobile,isMobile:mobile});
    try{
      const requests=[];
    await observeCsp(page);
      await page.route("http://127.0.0.1:8765/**",async route=>{
        const url=new URL(route.request().url()), p=url.pathname;
        requests.push(p);
        if(p==="/")return route.fulfill({headers:documentHeaders,contentType:"text/html",body:'<!doctype html><div class="ccg-c64-console"><div class="ccg-c64-screen-stage" style="width:1000px"><div class="ccg-c64-screen-bezel"></div></div></div>'});
        if(p==="/adapter.mjs")return route.fulfill({contentType:"application/javascript",body:moduleSource});
        if(p==="/turrican-selection.mjs")return route.fulfill({contentType:"application/javascript",body:selectionSource});
        if(p==="/emulator/c64/desktop-cabinets.json")return route.fulfill({json:manifest});
        if(p==="/resources/images/emulator-cabinets/1942/overlay.webp")return route.fulfill({contentType:"image/webp",body:art});
        if(p==="/resources/css/ccg-c64-desktop-cabinets.css")return route.fulfill({contentType:"text/css",body:css});
        return route.fulfill({status:404,body:""});
      });
      await page.goto("http://127.0.0.1:8765/");
      const mounted=await page.evaluate(async ({entry,media})=>{
        const mod=await import("/adapter.mjs");
        const stage=document.querySelector(".ccg-c64-screen-stage");
        window.cabinetHandle=await mod.mountDesktopCabinet({entry,bytes:new Uint8Array(media),stage,isCurrent:()=>true});
        return Boolean(window.cabinetHandle);
      },{entry,media});
      if(mobile){
        assert.equal(mounted,false);
        await requireNoCspViolations(page);
        assert.ok(!requests.some(p=>/desktop-cabinets|emulator-cabinets/.test(p)),JSON.stringify(requests));
        continue;
      }
      assert.equal(mounted,true);
      await page.waitForFunction(()=>document.querySelector(".ccg-c64-screen-stage").dataset.ccgDesktopCabinet==="1942");
      assert.match(await page.locator(".ccg-c64-screen-stage").evaluate(el=>getComputedStyle(el).backgroundImage),/blob:/);
      assert.equal(requests.filter(p=>p.endsWith("/1942/overlay.webp")).length,1);
      await page.setViewportSize({width:800,height:800});
      await page.waitForFunction(()=>!document.querySelector(".ccg-c64-screen-stage").hasAttribute("data-ccg-desktop-cabinet"));
      assert.equal(await page.locator(".ccg-c64-screen-stage").evaluate(el=>el.style.getPropertyValue("--ccg-desktop-cabinet-art")),"");
      assert.equal(await page.locator('link[href^="/resources/css/ccg-c64-desktop-cabinets.css"]').count(),0);
      await requireNoCspViolations(page);
      console.log("Desktop Chromium verified actual pilot WebP decode, one image request and resize teardown");
    }finally{await page.close();}
  }
}finally{await browser.close();}
