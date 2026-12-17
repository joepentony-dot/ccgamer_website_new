// Real Chromium, local controlled transport only; no production publication.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import {createRequire} from "node:module";
import {performance} from "node:perf_hooks";
import {releaseAssets,stageReceipt,RECEIPT_PATH} from "../scripts/build-public-release-receipt.mjs";
const {chromium}=createRequire(import.meta.url)(process.env.CCG_BROWSER_MODULE||"playwright");
const root=fs.mkdtempSync(path.join(os.tmpdir(),"ccg-receipt-browser-"));
const report={passed:false,controlledLatencyMs:40,checks:[],measurements:[]};
const output=process.env.CCG_RECEIPT_REPORT||"public-release-receipt-browser.json";
const key="ccg_public_release_fingerprint",checked="ccg_public_release_checked_at";
let browser,server;
const requests=[];
let variant="valid";
const save=()=>fs.writeFileSync(output,JSON.stringify(report,null,2)+"\n");
try{
  const assets=releaseAssets(fs.readFileSync("js/ccg-release-check.js","utf8"));
  for(const rel of [...assets,"/resources/css/ccg-pwa.css"]){
    const dest=path.join(root,rel.slice(1));
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.copyFileSync(rel.slice(1),dest);
  }
  fs.mkdirSync(path.join(root,"data"),{recursive:true});
  const first=JSON.parse(stageReceipt(root));
  server=http.createServer((req,res)=>{
    const url=new URL(req.url,"http://localhost");
    const audit=url.searchParams.has("ccg-release-check");
    if(audit)requests.push({path:url.pathname,cache:req.headers["cache-control"],bytes:0});
    const row=audit?requests.at(-1):null;
    const reply=()=>{
      if(url.pathname==="/"||url.pathname==="/admin/test/"){
        res.writeHead(200,{"content-type":"text/html","cache-control":"no-store"});
        res.end('<!doctype html><html><head><title>Release check test</title><script defer src="/js/ccg-release-check.js"></script></head><body><main>Test</main></body></html>');return;
      }
      if(url.pathname===RECEIPT_PATH&&variant==="missing"){res.writeHead(404);res.end();return;}
      if(![...assets,RECEIPT_PATH,"/resources/css/ccg-pwa.css"].includes(url.pathname)){res.writeHead(404);res.end();return;}
      const file=path.join(root,url.pathname.slice(1));
      let bytes=fs.readFileSync(file);
      if(url.pathname===RECEIPT_PATH&&variant==="malformed")bytes=Buffer.from('{"schema":99}');
      if(row)row.bytes=bytes.length;
      res.writeHead(200,{"content-type":url.pathname===RECEIPT_PATH?"application/json":url.pathname.endsWith(".js")?"text/javascript":"text/css","cache-control":"no-store"});
      res.end(bytes);
    };
    if(audit)setTimeout(reply,report.controlledLatencyMs);else reply();
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const origin="http://127.0.0.1:"+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN||"/usr/bin/chromium",args:["--no-sandbox","--disable-dev-shm-usage"]});
  async function visit(label,{mode="valid",prior=null,expected=first.sha256,privatePage=false,offline=false,change=false}={}){
    variant=mode;requests.length=0;
    const context=await browser.newContext({serviceWorkers:"block"});
    const page=await context.newPage();
    const errors=[];page.on("pageerror",e=>errors.push(String(e)));
    await page.addInitScript(({prior,key,checked,offline})=>{
      // Seed only the first document, so reload acceptance can be checked.
      if(!sessionStorage.getItem("ccg-test-seeded")){
        if(prior!==null)localStorage.setItem(key,prior);
        localStorage.removeItem(checked);
        sessionStorage.setItem("ccg-test-seeded","1");
      }
      if(offline)Object.defineProperty(navigator,"onLine",{get:()=>false});
    },{prior,key,checked,offline});
    const started=performance.now();
    try{
      await page.goto(origin+(privatePage?"/admin/test/":"/"),{waitUntil:"load"});
      if(privatePage||offline){
        await page.waitForTimeout(200);
        assert.equal(requests.length,0);
        assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),prior);
      }else if(change){
        const panel=page.locator('[data-ccg-release-update="true"]');
        await panel.waitFor({state:"visible"});
        assert.equal(await panel.count(),1);
        assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),prior);
        const count=requests.length;
        await page.evaluate(()=>{window.dispatchEvent(new Event("focus"));document.dispatchEvent(new Event("visibilitychange"));});
        await page.waitForTimeout(150);
        assert.equal(requests.length,count,"Five-minute check throttle");
        assert.equal(await panel.count(),1);
        await Promise.all([page.waitForEvent("framenavigated"),panel.getByRole("button",{name:"Reload now"}).click()]);
        await page.waitForLoadState("load");
        assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),expected);
        assert.equal(await panel.count(),0);
      }else{
        if(prior===null)await page.waitForFunction(({key,expected})=>localStorage.getItem(key)===expected,{key,expected});
        else {
          await page.waitForFunction(k=>!!localStorage.getItem(k),checked);
          await page.waitForTimeout(200);
        }
        assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),expected);
        assert.equal(await page.locator('[data-ccg-release-update="true"]').count(),0);
      }
      const elapsedMs=performance.now()-started;
      const wanted=privatePage||offline?[]:mode==="valid"?[RECEIPT_PATH]:[RECEIPT_PATH,...assets];
      assert.deepEqual(requests.map(r=>r.path),wanted);
      assert.ok(requests.every(r=>r.cache==="no-cache"));
      assert.deepEqual(errors,[]);
      const row={label,requests:requests.length,bodyBytes:requests.reduce((n,r)=>n+r.bytes,0),elapsedMs};
      report.measurements.push(row);report.checks.push(label);save();console.log(JSON.stringify(row));
    }finally{await context.close();}
  }
  for(let i=0;i<3;i++){
    const cases=i%2?["missing","valid"]:["valid","missing"];
    for(const mode of cases)await visit("cold-"+mode+"-"+(i+1),{mode});
  }
  await visit("invalid receipt fallback",{mode:"malformed"});
  await visit("unchanged existing fingerprint",{prior:first.sha256});
  await visit("private page excluded",{privatePage:true});
  await visit("offline excluded",{offline:true});
  fs.appendFileSync(path.join(root,assets.at(-1).slice(1)),"\n/* verified release change */");
  const second=JSON.parse(stageReceipt(root));
  assert.notEqual(first.sha256,second.sha256);
  await visit("changed receipt prompts and reloads",{prior:first.sha256,expected:second.sha256,change:true});
  await visit("changed receipt fallback prompts and reloads",{mode:"missing",prior:first.sha256,expected:second.sha256,change:true});
  const med=rows=>rows.map(r=>r.elapsedMs).sort((a,b)=>a-b)[1];
  const fast=report.measurements.filter(r=>r.label.startsWith("cold-valid"));
  const fallback=report.measurements.filter(r=>r.label.startsWith("cold-missing"));
  report.summary={fastRequests:fast[0].requests,fallbackRequests:fallback[0].requests,fastBodyBytes:fast[0].bodyBytes,fallbackBodyBytes:fallback[0].bodyBytes,fastMedianMs:med(fast),fallbackMedianMs:med(fallback)};
  report.passed=true;
  console.log(JSON.stringify(report.summary));
}finally{
  save();
  if(browser)await browser.close();
  if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  fs.rmSync(root,{recursive:true,force:true});
}
