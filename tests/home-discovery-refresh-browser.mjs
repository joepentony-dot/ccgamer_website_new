// Real staged homepage, local assets and local catalogue. External origins
// intentionally blocked for deterministic functional/layout qualification.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import {createRequire} from "node:module";
const {chromium}=createRequire(import.meta.url)(process.env.CCG_BROWSER_MODULE||"playwright");
const root=path.resolve("_site");
const out=path.resolve(process.env.CCG_HOME_REPORT||"home-discovery-report");
fs.mkdirSync(out,{recursive:true});
const report={passed:false,checks:[]};
const save=()=>fs.writeFileSync(path.join(out,"summary.json"),JSON.stringify(report,null,2)+"\n");
const record=(name,detail={})=>{report.checks.push({name,...detail});save();console.log(JSON.stringify({name,...detail}));};
const catalogue=JSON.parse(fs.readFileSync(path.join(root,"games/games-search.json"),"utf8"));
const bySlug=new Map(catalogue.map(g=>[g.slug,g]));
const rawCatalogue=JSON.parse(fs.readFileSync(path.join(root,"games/games.json"),"utf8"));
const eligible=rawCatalogue.filter(g=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(g.slug)&&typeof g.title==="string"&&typeof g.thumbnail==="string"&&/^\/?resources\/images\/thumbnails\/all\/[a-zA-Z0-9_.% -]+\.(?:jpg|jpeg|png|webp)$/i.test(g.thumbnail)&&!g.thumbnail.includes(".."));
const staticPair=["ace-of-aces","20-tons"];
const cards='.home-discovery-pulse a[data-ccg-archive-pulse="game-of-the-day"],.home-discovery-pulse a[data-ccg-archive-pulse="archive-pick"]';
const historyKey="ccgArchivePulseHistoryV3";
const types={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".svg":"image/svg+xml",".woff2":"font/woff2",".woff":"font/woff",".mp3":"audio/mpeg",".webmanifest":"application/manifest+json"};
let server,browser;
try{
  server=http.createServer((req,res)=>{
    let route;
    try{route=decodeURIComponent(new URL(req.url,"http://localhost").pathname);}catch{res.writeHead(400);res.end();return;}
    if(route.endsWith("/"))route+="index.html";
    const file=path.resolve(root,"."+route);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
    res.writeHead(200,{"content-type":types[path.extname(file)]||"application/octet-stream","cache-control":"no-cache"});
    if(req.method==="HEAD")res.end();else fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const origin="http://127.0.0.1:"+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN||"/usr/bin/chromium",args:["--no-sandbox","--disable-dev-shm-usage"]});
  const home=origin+"/home.html";
  const versionedAssets=["/resources/css/home.css","/resources/css/ccg-archive-pulse-thumbnails.css","/resources/css/home-mobile-launchpad.css","/js/ccg-archive-pulse-randomizer.js","/js/home-dynamic.js","/js/ccg-home-community.js"];
  const revision="20261218-home-discovery-1";
  const stagedHome=fs.readFileSync(path.join(root,"home.html"),"utf8");
  for(const asset of versionedAssets){
    const escaped=asset.replace(/[^a-zA-Z0-9/_-]/g,c=>"\\"+c);
    const references=[...stagedHome.matchAll(new RegExp('(?:href|src)="(?:'+escaped+'|'+escaped.slice(1)+')(?:\\?([^"]+))?"',"g"))];
    assert.ok(references.length&&references.every(m=>m[1]==="v="+revision),"Staged homepage must reference the new exact cache key for "+asset);
  }
  record("versioned homepage code references survive Pages staging",{assets:versionedAssets.length,revision});
  const newContext=async(options={})=>{
    const c=await browser.newContext({viewport:{width:898,height:900},serviceWorkers:"block",reducedMotion:"reduce",...options});
    await c.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    return c;
  };
  async function picks(page,{expectRotation=true}={}){
    if(expectRotation)await page.waitForFunction(()=>document.querySelector(".home-discovery-pulse")?.dataset.ccgEveryVisitRandomized==="true",{},{timeout:20000});
    const data=await page.locator(cards).evaluateAll(nodes=>nodes.map(a=>({slug:new URL(a.href).pathname.split("/")[2],title:a.querySelector(".ccg-archive-pulse__name").textContent,thumb:a.querySelector("img").getAttribute("src")})));
    assert.equal(data.length,2);
    assert.notEqual(data[0].slug,data[1].slug);
    for(const g of data){
      const row=bySlug.get(g.slug);
      assert.ok(row,"Canonical game missing: "+g.slug);
      assert.equal(g.title,row.title);
      assert.equal(g.thumb,"/"+row.thumbnail.replace(/^\/+/,""));
      assert.ok(fs.existsSync(path.join(root,"games",g.slug,"index.html")));
      assert.ok(fs.existsSync(path.join(root,g.thumb.slice(1))),"Missing actual thumbnail: "+g.thumb);
    }
    return data.map(g=>g.slug);
  }
  const different=(a,b)=>assert.ok(a.every(x=>!b.includes(x)),"Repeated previous pick: "+JSON.stringify([a,b]));
  const context=await newContext();
  let page=await context.newPage();
  await page.goto(home,{waitUntil:"domcontentloaded"});
  const first=await picks(page);different(first,staticPair);
  await page.waitForFunction(()=>typeof window.ccgLoadHomeCatalogue==="function");
  assert.equal(await page.evaluate(async()=>{const a=await window.ccgLoadHomeCatalogue(),b=await window.ccgLoadHomeCatalogue();return a===b;}),true);
  const catalogueRequests=await page.evaluate(()=>performance.getEntriesByType("resource").filter(e=>new URL(e.name).pathname==="/games/games.json").length);
  assert.equal(catalogueRequests,1,"Homepage must share a single full catalogue request");
  assert.equal(await page.evaluate(()=>performance.getEntriesByType("resource").filter(e=>new URL(e.name).pathname==="/games/games-search.json").length),0,"Discovery must not download a second catalogue");
  const missing=eligible.filter(g=>!fs.existsSync(path.join(root,"games",g.slug,"index.html"))||!fs.existsSync(path.join(root,g.thumbnail.replace(/^\/+/,""))));
  assert.deepEqual(missing.map(g=>g.slug),[],"All eligible discovery entries require a real route and thumbnail");
  record("shared catalogue and exhaustive staged discovery asset check",{eligible:eligible.length,catalogueRequests});
  record("first clean visit rotates actual catalogue games",{picks:first});
  await page.reload({waitUntil:"domcontentloaded"});const second=await picks(page);different(second,first);
  record("reload rotates both games",{picks:second});
  let next=await context.newPage();await next.goto(home,{waitUntil:"domcontentloaded"});const third=await picks(next);different(third,second);
  record("new tab remembers previous picks",{picks:third});
  await page.close();await next.close();page=await context.newPage();
  await page.goto(home,{waitUntil:"domcontentloaded"});const fourth=await picks(page);different(fourth,third);
  record("all tabs closed then reopened in same profile",{picks:fourth});
  await page.locator("[data-ccg-pulse-shuffle]").click();await page.waitForFunction(old=>[...document.querySelectorAll('.home-discovery-pulse a[data-ccg-archive-pulse="game-of-the-day"],.home-discovery-pulse a[data-ccg-archive-pulse="archive-pick"]')].every(a=>!old.includes(new URL(a.href).pathname.split("/")[2])),fourth);
  const fifth=await picks(page);different(fifth,fourth);
  record("shuffle control rotates both games",{picks:fifth});
  // Actual browser history return; BFCache may be disabled by browser
  // instrumentation. Also exercise persisted pageshow handler explicitly.
  await page.goto(origin+"/games/"+fifth[0]+"/",{waitUntil:"domcontentloaded"});
  await page.goBack({waitUntil:"domcontentloaded"});await page.waitForFunction(old=>[...document.querySelectorAll('.home-discovery-pulse a[data-ccg-archive-pulse="game-of-the-day"],.home-discovery-pulse a[data-ccg-archive-pulse="archive-pick"]')].every(a=>!old.includes(new URL(a.href).pathname.split("/")[2])),fifth);
  const sixth=await picks(page);different(sixth,fifth);
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true})));
  await page.waitForFunction(old=>[...document.querySelectorAll('.home-discovery-pulse a[data-ccg-archive-pulse="game-of-the-day"],.home-discovery-pulse a[data-ccg-archive-pulse="archive-pick"]')].every(a=>!old.includes(new URL(a.href).pathname.split("/")[2])),sixth);
  record("browser back and persisted pageshow rotate",{picks:await picks(page)});
  await context.close();
  for(const [width,height] of [[1440,1000],[898,900],[390,844]])for(const mode of ["c64","amiga"]){
    const c=await newContext({viewport:{width,height}});
    await c.addInitScript(mode=>{try{localStorage.setItem("ccg-mode",mode);}catch{}},mode);
    const p=await c.newPage();await p.goto(home,{waitUntil:"domcontentloaded"});await picks(p);
    const hero=await p.evaluate(mode=>{const root=document.documentElement,classes=["ccg-prepaint","ccg-mobile-defer-visuals"],added=classes.filter(c=>!root.classList.contains(c));root.classList.add(...added);const bg=document.querySelector(".home-hero__bg--"+mode);const style=getComputedStyle(bg);const result={background:style.backgroundImage,opacity:Number(style.opacity)};root.classList.remove(...added);return result;},mode);
    assert.ok(hero.background.includes("ccg-hero-"+mode+".png")&&hero.opacity>0,"Hero background must remain paintable during visual deferral: "+JSON.stringify(hero));
    await p.locator(".home-archive-launchpad").screenshot({path:path.join(out,width+"-"+mode+"-launchpad.png"),animations:"disabled"});
    await p.locator(".home-discovery-shops").screenshot({path:path.join(out,width+"-"+mode+"-shops.png"),animations:"disabled"});
    const primary=p.locator(".home-archive-launchpad > .home-discovery-primary");
    assert.equal(await primary.count(),4);
    const boxes=await primary.evaluateAll(nodes=>nodes.map(a=>{const r=a.getBoundingClientRect();return {href:a.getAttribute("href"),x:r.x,y:r.y,w:r.width,h:r.height,visible:getComputedStyle(a).display!=="none"};}));
    assert.deepEqual(boxes.map(x=>x.href),["/games/","/games/discover/","/choose-your-own-adventure/","/quiz/quiz.html"]);
    assert.ok(boxes.every(b=>b.visible&&b.w>=44&&b.h>=44),"Primary route hidden or undersized");
    assert.ok(Math.abs(boxes[0].y-boxes[1].y)<=2&&Math.abs(boxes[2].y-boxes[3].y)<=2,"Two-by-two grid is not symmetrical");
    assert.ok(Math.abs(boxes[0].x-boxes[2].x)<=2&&Math.abs(boxes[1].x-boxes[3].x)<=2);
    assert.equal(await p.locator(".home-discovery-shops__links a").count(),2);
    // The shared mobile navigation drawer intentionally retains its own
    // shop link. Check the homepage content rather than counting hidden
    // navigation copies, and separately preserve the drawer destination.
    assert.equal(await p.locator('main a[data-ccg-revenue-link="fourthwall-merch"]').count(),1);
    assert.equal(await p.locator('.home-discovery-shops a[data-ccg-revenue-link="fourthwall-merch"]').count(),1);
    // Both adaptive navigation owners may supply this same link. The
    // desktop overflow owner uses ccg-nav-fit__link, not --merch.
    const navMerch=p.locator('header a[data-ccg-revenue-link="fourthwall-merch"]');
    await navMerch.first().waitFor({state:"attached"});
    const navLinks=await navMerch.evaluateAll(nodes=>nodes.map(a=>({href:a.getAttribute("href"),target:a.target,rel:a.rel})));
    assert.ok(navLinks.every(a=>a.href==="https://cheeky-commodore-gamer-shop.fourthwall.com/en-gbp"&&a.target==="_blank"&&a.rel.includes("noopener")));
    assert.equal(await p.locator('.home-discovery-shops a[href="/retro-shop.html"]').count(),1);
    assert.equal(await p.locator(".home-merch-promo,.ccg-amazon-home-promo").count(),0);
    const shop=await p.locator(".home-discovery-shops__links a").evaluateAll(nodes=>nodes.map(a=>a.getBoundingClientRect().toJSON()));
    assert.ok(Math.abs(shop[0].y-shop[1].y)<=2,"Shop buttons not side by side");
    for(const route of ["/games/platforms/c64/","/games/platforms/amiga/","/games/years/","/games/genres/","/community/top-rated.html","/games/collections/","/zzap64/"]){
      assert.equal(await p.locator('.home-discovery-platforms a[href="'+route+'"]').count(),1);
      assert.ok((await c.request.get(origin+route)).ok(),"Broken discovery route "+route);
    }
    const textGeometry=await p.locator(".home-discovery-pulse .ccg-archive-pulse__card").evaluateAll(nodes=>nodes.map(card=>{
      const title=card.querySelector(".ccg-archive-pulse__name"),meta=card.querySelector(".ccg-archive-pulse__meta"),c=card.getBoundingClientRect(),t=title.getBoundingClientRect(),m=meta.getBoundingClientRect();
      return {titleHeight:t.height,metaHeight:m.height,titleLine:parseFloat(getComputedStyle(title).lineHeight),metaLine:parseFloat(getComputedStyle(meta).lineHeight),overlap:t.bottom-m.top,clipped:m.bottom-c.bottom};
    }));
    assert.ok(textGeometry.every(g=>g.titleHeight<=2*g.titleLine+1&&g.metaHeight<=2*g.metaLine+1&&g.overlap<=1&&g.clipped<=1),JSON.stringify(textGeometry));
    const thumb=p.locator(cards).first().locator("img");
    await thumb.scrollIntoViewIfNeeded();
    await thumb.evaluate(img=>img.decode());
    const rect=await thumb.boundingBox();
    assert.ok(rect.width>=110&&rect.height>=50,"Thumbnail too small");
    assert.equal(await p.evaluate(()=>document.body.getAttribute("data-ccg-mode")),mode);
    const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
    assert.ok(overflow<=2,"Horizontal page overflow "+overflow);
    await primary.first().focus();assert.equal(await primary.first().evaluate(a=>a===document.activeElement),true);
    const section=p.locator(".home-section--archive-dashboard");await section.scrollIntoViewIfNeeded();
    await section.screenshot({path:path.join(out,width+"-"+mode+"-discovery.png"),animations:"disabled",timeout:20000});
    await p.locator(".home-discovery-shops").screenshot({path:path.join(out,width+"-"+mode+"-shops.png"),animations:"disabled"});
    record("responsive layout "+width+" "+mode,{thumbnail:rect,primary:boxes,overflow});
    await c.close();
  }
  // Allow the real channel thumbnail origin only, without permitting
  // analytics, auth calls or third-party embeds from the browser test.
  const art=await newContext({viewport:{width:1440,height:1000}});
  await art.route("https://img.youtube.com/vi/**",r=>r.request().resourceType()==="image"?r.continue():r.abort());
  const artPage=await art.newPage();await artPage.goto(home,{waitUntil:"domcontentloaded"});await picks(artPage);
  const featureArt=artPage.locator(".home-discovery-feature-thumb");
  await featureArt.scrollIntoViewIfNeeded();
  let liveArtwork=false;
  try{liveArtwork=await featureArt.evaluate(async img=>{await img.decode();return img.naturalWidth>120&&img.naturalHeight>90;});}catch{}
  const artSource=await featureArt.getAttribute("src");
  const artFallback=await featureArt.evaluate(img=>img.classList.contains("is-missing"));
  assert.ok(liveArtwork||artFallback,"Feature must show real artwork or its existing fallback");
  await artPage.locator('.home-discovery-pulse').screenshot({path:path.join(out,"1440-zzap-external-art.png"),animations:"disabled"});
  record("external Zzap artwork attempt",{liveArtwork,artSource,artFallback});
  await art.close();
  const denied=await newContext();
  await denied.addInitScript(()=>{const get=Storage.prototype.getItem,set=Storage.prototype.setItem;Storage.prototype.getItem=function(k){if(k==="ccgArchivePulseHistoryV3")throw Error("storage denied");return get.call(this,k);};Storage.prototype.setItem=function(k,v){if(k==="ccgArchivePulseHistoryV3")throw Error("storage denied");return set.call(this,k,v);};});
  const p=await denied.newPage();await p.goto(home,{waitUntil:"domcontentloaded"});const deniedFirst=await picks(p);different(deniedFirst,staticPair);
  await p.locator("[data-ccg-pulse-shuffle]").click();await p.waitForFunction(old=>[...document.querySelectorAll('.home-discovery-pulse a[data-ccg-archive-pulse="game-of-the-day"],.home-discovery-pulse a[data-ccg-archive-pulse="archive-pick"]')].every(a=>!old.includes(new URL(a.href).pathname.split("/")[2])),deniedFirst);
  record("storage denied still rotates in current visit",{picks:await picks(p)});
  await denied.close();
  const offline=await newContext();
  await offline.route("**/games/games.json",r=>r.abort());
  const o=await offline.newPage();await o.goto(home,{waitUntil:"domcontentloaded"});await o.locator("[data-ccg-pulse-shuffle]:not([disabled])").waitFor();
  assert.deepEqual(await picks(o,{expectRotation:false}),staticPair);
  record("catalogue network failure retains real fallback cards");
  await offline.close();
  const nojs=await newContext({javaScriptEnabled:false});
  const n=await nojs.newPage();await n.goto(home);assert.deepEqual(await picks(n,{expectRotation:false}),staticPair);
  record("no JavaScript preserves real fallback links");
  await nojs.close();
  report.passed=true;save();
}finally{
  save();
  if(browser)await browser.close();
  if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
