// Diagnostic only: compare original and derived response bytes from the exact
// Pages staging tree, without modifying staged HTML or any production files.
// External origins are blocked for reproducible local layout comparison.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CCG_BROWSER_MODULE||"playwright");
const {deriveSingleGameRegressionCss}=require("../scripts/derive-single-game-regression-css.cjs");
const root=path.resolve("_site");
const dir=path.resolve(process.env.CCG_CSS_SCOPE_REPORT_DIR||"css-scope-reports");
fs.mkdirSync(dir,{recursive:true});
const target="/resources/css/ccg-ui-regression-single-game.css";
const original=fs.readFileSync(path.join(root,"resources/css/ccg-ui-regression-fixes.css"),"utf8");
const derived=deriveSingleGameRegressionCss(original);
assert.ok(derived.removed.length>50);
assert.equal(fs.readFileSync(path.join(root,target.slice(1)),"utf8"),derived.css,"Exact staged derived stylesheet required");
const types={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".svg":"image/svg+xml",".woff2":"font/woff2"};
const server=http.createServer((req,res)=>{
  let p=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
  if(p.endsWith("/"))p+="index.html";
  const file=path.resolve(root,"."+p);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){
    res.writeHead(404);res.end();return;
  }
  res.writeHead(200,{"content-type":types[path.extname(file)]||"application/octet-stream","cache-control":"no-store"});
  res.end(fs.readFileSync(file));
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const base="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||"/usr/bin/chromium",args:["--no-sandbox","--disable-dev-shm-usage"]});
const report={scope:"offline external origins; local staged responses; diagnostic only",sourceBytes:Buffer.byteLength(original),derivedBytes:Buffer.byteLength(derived.css),removedRules:derived.removed,rows:[]};
const save=()=>fs.writeFileSync(path.join(dir,"summary.json"),JSON.stringify(report,null,2)+"\n");
const selectors=[".ccg-header",".ccg-nav-toggle",".ccg-nav__more-toggle",".game-hero","#gameHeroBG","#gameHeroThumb","#gameHeroTitle",".ccg-game-section-nav",".game-video__poster",".game-quick-actions",".ccg-footer",".ccg-footer-mini-nav"];
const props=["display","visibility","position","overflow","width","height","fontFamily","fontSize","fontWeight","lineHeight","color","backgroundColor","backgroundImage","borderTopWidth","borderTopColor","boxShadow","paddingTop","paddingRight","marginTop","marginBottom","pointerEvents","textDecorationLine","flexDirection","gridTemplateColumns"];
async function geometry(page){
  return page.evaluate(({selectors,props})=>Object.fromEntries(selectors.map(selector=>{
    const node=document.querySelector(selector);
    if(!node)return [selector,null];
    const style=getComputedStyle(node), rect=node.getBoundingClientRect();
    return [selector,{style:Object.fromEntries(props.map(p=>[p,style[p]])),rect:[rect.x,rect.y,rect.width,rect.height].map(n=>Math.round(n*100)/100)}];
  })),{selectors,props});
}
// The related carousel first renders a fallback and then asynchronously swaps
// in the smart recommendations. Comparing those different content phases
// confounds CSS parity (card heights can differ even with identical CSS).
// Require the real smart renderer and its stylesheet, then record the same
// content contract in both variants. A missing enhancement still fails closed.
async function awaitSmartDiscovery(page){
  await page.waitForFunction(()=>{
    const track=document.getElementById("relatedGamesTrack");
    const style=document.querySelector('link[href="/resources/css/ccg-smart-discovery.css"]');
    const cards=track?.querySelectorAll(".related-card--smart");
    return track?.dataset.ccgSmartDiscovery==="true" && cards?.length>0 &&
      cards.length===track.children.length && Boolean(style?.sheet);
  },null,{timeout:15000});
  return page.locator("#relatedGamesTrack .related-card--smart").evaluateAll(cards=>
    cards.map(card=>({href:card.getAttribute("href"),text:card.textContent})));
}
async function visit(slug,width,mode,variant,interactive){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600,deviceScaleFactor:1,serviceWorkers:"block",reducedMotion:"reduce",javaScriptEnabled:interactive});
  if(interactive)await context.addInitScript(mode=>{
    localStorage.setItem("ccg-mode",mode);
    window.__scopePerf={lcp:[],shifts:[]};
    new PerformanceObserver(list=>list.getEntries().forEach(e=>window.__scopePerf.lcp.push({time:e.startTime,url:e.url,id:e.element?.id||""}))).observe({type:"largest-contentful-paint",buffered:true});
    new PerformanceObserver(list=>list.getEntries().forEach(e=>{if(!e.hadRecentInput)window.__scopePerf.shifts.push({time:e.startTime,value:e.value})})).observe({type:"layout-shift",buffered:true});
  },mode);
  let stylesheetRequests=0;
  await context.route("**/*",async route=>{
    const u=new URL(route.request().url());
    if(u.origin!==base)return route.abort();
    if(u.pathname===target){
      stylesheetRequests++;
      // Use same response handling for both variants to avoid interception bias.
      return route.fulfill({status:200,contentType:"text/css; charset=utf-8",headers:{"cache-control":"no-store"},body:variant==="scoped"?derived.css:original});
    }
    return route.continue();
  });
  const page=await context.newPage();
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  try{
    await page.goto(base+"/games/"+slug+"/",{waitUntil:"load",timeout:45000});
    let smartDiscovery=null;
    if(interactive){
      await page.waitForFunction(()=>window.CCG_SINGLE_GAME_READY===true,null,{timeout:15000});
      smartDiscovery=await awaitSmartDiscovery(page);
    }
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(500);
    assert.equal(stylesheetRequests,1,"Expected exactly one regression stylesheet request");
    const name=[slug,width,mode,interactive?"runtime":"static",variant].join("-");
    const initial=await geometry(page);
    await page.screenshot({path:path.join(dir,name+"-initial.png"),animations:"disabled"});
    let menu=null,hover=null,footer=null;
    const perf=interactive?await page.evaluate(()=>window.__scopePerf):null;
    if(interactive){
      assert.equal(await page.evaluate(()=>document.documentElement.dataset.ccgMode),mode);
      const trigger=page.locator(width<600?"[data-ccg-nav-toggle]":"[data-ccg-more-toggle]");
      await trigger.click();
      const panel=page.locator(width<600?"[data-ccg-nav-drawer]":"[data-ccg-more-menu]");
      await panel.waitFor({state:"visible",timeout:5000});
      menu=await panel.evaluate(node=>{
        const s=getComputedStyle(node),r=node.getBoundingClientRect();
        return {display:s.display,visibility:s.visibility,position:s.position,overflow:s.overflow,width:r.width,height:r.height};
      });
      await page.keyboard.press("Escape");
      if(width>=600){
        const button=page.locator(".game-hero .ccg-btn").first();
        if(await button.count()){
          await button.hover();
          hover=await button.evaluate(n=>{const s=getComputedStyle(n);return [s.color,s.backgroundImage,s.borderTopColor,s.boxShadow,s.textShadow]});
        }
      }
      await page.locator(".ccg-footer").scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      footer=await geometry(page);
      await page.screenshot({path:path.join(dir,name+"-footer.png"),animations:"disabled"});
    }
    assert.deepEqual(errors,[],"Unexpected page JavaScript errors");
    return {initial,menu,hover,footer,perf,stylesheetRequests,smartDiscovery};
  }finally{await context.close();}
}
function parity(a,b){
  // CSS properties must match exactly. Allow subpixel browser rounding of
  // geometry up to one CSS pixel, never silently tolerate a layout change.
  for(const key of Object.keys(a)){
    assert.equal(a[key]===null,b[key]===null,key+" presence");
    if(a[key]===null)continue;
    assert.deepEqual(b[key].style,a[key].style,key+" computed styles");
    a[key].rect.forEach((n,i)=>assert.ok(Math.abs(n-b[key].rect[i])<=1,key+" geometry "+i+": "+n+" / "+b[key].rect[i]));
  }
}
try{
  for(const slug of ["20-tons","another-world"])for(const width of [390,1280]){
    // Static no-script proof and interactive mode checks are distinct.
    for(const [interactive,mode] of [[false,"c64"],[true,"c64"],[true,"amiga"]]){
      const a=await visit(slug,width,mode,"full",interactive);
      const b=await visit(slug,width,mode,"scoped",interactive);
      report.rows.push({slug,width,mode,interactive,baseline:a,candidate:b});
      save();
      assert.deepEqual(a.smartDiscovery,b.smartDiscovery,"Equivalent completed smart-related content");
      parity(a.initial,b.initial);
      assert.deepEqual(a.menu,b.menu,"Menu styles and dimensions");
      assert.deepEqual(a.hover,b.hover,"CTA hover styles");
      if(a.footer)parity(a.footer,b.footer);
      console.log(JSON.stringify({slug,width,mode,interactive,passed:true,sourceBytes:report.sourceBytes,derivedBytes:report.derivedBytes,baselineLCP:a.perf?.lcp.at(-1),candidateLCP:b.perf?.lcp.at(-1)}));
    }
  }
  report.passed=true;
}finally{
  save();
  await browser.close();
  server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
}
