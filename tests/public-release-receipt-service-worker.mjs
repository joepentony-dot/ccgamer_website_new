// Use the exact existing production service worker, not a mock or modified
// worker. Deliberately seed stale receipt/asset entries in its current caches.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import {createRequire} from "node:module";
import {releaseAssets,stageReceipt,RECEIPT_PATH} from "../scripts/build-public-release-receipt.mjs";
const {chromium}=createRequire(import.meta.url)(process.env.CCG_BROWSER_MODULE||"playwright");
const root=fs.mkdtempSync(path.join(os.tmpdir(),"ccg-receipt-sw-"));
const key="ccg_public_release_fingerprint",checked="ccg_public_release_checked_at";
const output=process.env.CCG_RECEIPT_SW_REPORT||"public-release-receipt-sw.json";
const report={passed:false,checks:[]};
const record=(name,detail={})=>{report.checks.push({name,...detail});fs.writeFileSync(output,JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify({name,...detail}));};
let server,browser;
let missing=false;
const requests=[];
try{
  const assets=releaseAssets(fs.readFileSync("js/ccg-release-check.js","utf8"));
  for(const asset of [...assets,"/resources/css/ccg-pwa.css"]){
    const target=path.join(root,asset.slice(1));
    fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(asset.slice(1),target);
  }
  fs.mkdirSync(path.join(root,"data"),{recursive:true});
  const first=stageReceipt(root);
  server=http.createServer((req,res)=>{
    const url=new URL(req.url,"http://localhost");
    if(url.searchParams.has("ccg-release-check"))requests.push({path:url.pathname,cache:req.headers["cache-control"]});
    if(url.pathname==="/bootstrap/"){
      res.writeHead(200,{"content-type":"text/html","cache-control":"no-store"});
      res.end("<!doctype html><title>Install worker</title><body>Worker test</body>");return;
    }
    if(url.pathname==="/"){
      res.writeHead(200,{"content-type":"text/html","cache-control":"no-store"});
      res.end('<!doctype html><html><head><title>Release check</title><script defer src="/js/ccg-release-check.js"></script></head><body><main>Release test</main></body></html>');return;
    }
    if(url.pathname===RECEIPT_PATH&&missing){res.writeHead(404);res.end();return;}
    if(![...assets,RECEIPT_PATH,"/resources/css/ccg-pwa.css"].includes(url.pathname)){res.writeHead(404);res.end();return;}
    res.writeHead(200,{"content-type":url.pathname===RECEIPT_PATH?"application/json":url.pathname.endsWith(".js")?"text/javascript":"text/css","cache-control":"public, max-age=0, must-revalidate"});
    res.end(fs.readFileSync(path.join(root,url.pathname.slice(1))));
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const origin="http://127.0.0.1:"+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN||"/usr/bin/chromium",args:["--no-sandbox","--disable-dev-shm-usage"]});
  const context=await browser.newContext({serviceWorkers:"allow"});
  const page=await context.newPage();
  const errors=[];page.on("pageerror",e=>errors.push(String(e)));
  await page.goto(origin+"/bootstrap/");
  await page.evaluate(async()=>{
    await navigator.serviceWorker.register("/service-worker.js",{scope:"/"});
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  assert.ok((await page.evaluate(()=>navigator.serviceWorker.controller.scriptURL)).endsWith("/service-worker.js"));
  record("actual production worker installed and controlling page");
  // Populate its exact namespaces; keep an unrelated cache as a control.
  const firstFingerprint=JSON.parse(first).sha256;
  const namespaces=await page.evaluate(async({first,key,checked,receipt,assets})=>{
    const names=await caches.keys();
    const shell=names.find(x=>x.startsWith("ccg-shell-"));
    if(!shell)throw Error("Missing actual shell cache");
    const code=shell.replace("ccg-shell-2026-08-25-public-release-v10-","ccg-code-");
    const data="ccg-public-data-2026-08-25-public-release-v10";
    const codeCache=await caches.open(code);
    const dataCache=await caches.open(data);
    await dataCache.put(receipt,new Response(first,{headers:{"content-type":"application/json"}}));
    const nonce=Date.now()-1000;
    // Seed exact query URL used by the next check, not just a bare URL.
    await dataCache.put(receipt+"?ccg-release-check="+nonce,new Response(first,{headers:{"content-type":"application/json"}}));
    for(const asset of assets.filter(x=>x!=="/js/ccg-release-check.js")){
      await codeCache.put(asset+"?ccg-release-check="+nonce,new Response("stale asset",{headers:{"content-type":"text/plain"}}));
    }
    await (await caches.open("unrelated-test-cache")).put("/untouched",new Response("keep"));
    localStorage.setItem(key,JSON.parse(first).sha256);
    localStorage.removeItem(checked);
    return {nonce,data,code};
  },{first,key,checked,receipt:RECEIPT_PATH,assets});
  // Change a real fingerprint asset but leave worker byte-identical.
  fs.appendFileSync(path.join(root,assets.at(-1).slice(1)),"\n/* new staged release */");
  const second=JSON.parse(stageReceipt(root));
  assert.notEqual(second.sha256,firstFingerprint);
  await page.addInitScript(nonce=>{Date.now=()=>nonce;},namespaces.nonce);
  await page.goto(origin+"/",{waitUntil:"load"});
  const panel=page.locator('[data-ccg-release-update="true"]');
  await panel.waitFor({state:"visible"});
  assert.deepEqual(requests.map(x=>x.path),[RECEIPT_PATH]);
  assert.ok(requests.every(x=>x.cache==="no-cache"));
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),firstFingerprint);
  // The stale exact-query receipt remained in the cache; browser used origin.
  assert.equal(await page.evaluate(async({data,nonce,receipt})=>(await (await (await caches.open(data)).match(receipt+"?ccg-release-check="+nonce)).json()).sha256,{...namespaces,receipt:RECEIPT_PATH}),firstFingerprint);
  record("valid fresh receipt bypasses seeded stale cache",{requests:requests.length});
  await Promise.all([page.waitForEvent("framenavigated"),panel.getByRole("button",{name:"Reload now"}).click()]);
  await page.waitForLoadState("load");
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),second.sha256);
  assert.equal(await panel.count(),0);
  const cacheState=await page.evaluate(async({data,nonce,receipt})=>({
    unrelated:await (await (await caches.open("unrelated-test-cache")).match("/untouched")).text(),
    stale:!!await caches.match(receipt+"?ccg-release-check="+nonce)
  }),{...namespaces,receipt:RECEIPT_PATH});
  assert.equal(cacheState.unrelated,"keep");assert.equal(cacheState.stale,false);
  record("reload acceptance clears stale public cache and preserves unrelated cache");
  // Repeat with a missing receipt and stale asset cache entries for exact query.
  missing=true;requests.length=0;
  await page.evaluate(async({assets,nonce,key,checked,first,code})=>{
    const c=await caches.open(code);
    for(const asset of assets)await c.put(asset+"?ccg-release-check="+nonce,new Response("stale asset"));
    localStorage.setItem(key,first);localStorage.removeItem(checked);
  },{assets,nonce:namespaces.nonce,key,checked,first:firstFingerprint,code:namespaces.code});
  await page.reload({waitUntil:"load"});
  await panel.waitFor({state:"visible"});
  assert.deepEqual(requests.map(x=>x.path),[RECEIPT_PATH,...assets]);
  assert.ok(requests.every(x=>x.cache==="no-cache"));
  await Promise.all([page.waitForEvent("framenavigated"),panel.getByRole("button",{name:"Reload now"}).click()]);
  await page.waitForLoadState("load");
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),second.sha256);
  assert.equal(await panel.count(),0);
  assert.deepEqual(errors,[]);
  record("missing receipt uses all19 live assets despite seeded stale code cache",{requests:requests.length});
  report.passed=true;
  await context.close();
}finally{
  fs.writeFileSync(output,JSON.stringify(report,null,2)+"\n");
  if(browser)await browser.close();
  if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  fs.rmSync(root,{recursive:true,force:true});
}
