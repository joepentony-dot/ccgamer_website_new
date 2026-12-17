import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {createHash} from "node:crypto";
import test from "node:test";
import {buildReceipt,releaseAssets,legacyHash} from "../scripts/build-public-release-receipt.mjs";
test("exact existing ordered release fingerprint, UTF-8 decode, legacy digest and asset change",async()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"ccg-release-receipt-"));
  try{
    const source=fs.readFileSync("js/ccg-release-check.js","utf8");
    const assets=releaseAssets(source);
    assert.equal(assets.length,19);
    for(const asset of assets){
      const p=path.join(root,asset.slice(1));
      fs.mkdirSync(path.dirname(p),{recursive:true});
      fs.copyFileSync(asset.slice(1),p);
    }
    // Exercise BOM and non-ASCII parity against Fetch Response.text().
    const file=path.join(root,assets.at(-1).slice(1));
    fs.appendFileSync(file,"\n/* café ✓ */");
    fs.writeFileSync(file,Buffer.concat([Buffer.from([239,187,191]),fs.readFileSync(file)]));
    const parts=[];
    for(const asset of assets)parts.push(asset,await new Response(fs.readFileSync(path.join(root,asset.slice(1)))).text());
    const text=parts.join("\n--CCG-RELEASE--\n");
    const receipt=buildReceipt(root);
    assert.equal(receipt.sha256,createHash("sha256").update(text).digest("hex"));
    const hashCode=source.match(/let hash = 2166136261;[\s\S]*?return \(hash >>> 0\)\.toString\(16\)\.padStart\(8, "0"\);/)[0];
    assert.equal(receipt.legacy,new Function("text",hashCode)(text));
    assert.equal(receipt.legacy,legacyHash(text));
    assert.equal(receipt.assetsLegacy,legacyHash(assets.join("\n")));
    assert.equal(receipt.assetsSha256,createHash("sha256").update(assets.join("\n")).digest("hex"));
    assert.deepEqual(buildReceipt(root),receipt);
    fs.appendFileSync(file,"\n/* changed */");
    assert.notEqual(buildReceipt(root).sha256,receipt.sha256);
    assert.notEqual(buildReceipt(root).legacy,receipt.legacy);
    fs.rmSync(file);
    assert.throws(()=>buildReceipt(root));
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test("reject ambiguous, duplicate and unsafe asset contracts",()=>{
  for(const source of ['const RELEASE_ASSETS = ["/../bad.js"];','const RELEASE_ASSETS = ["/a.js","/a.js"];','const RELEASE_ASSETS = ["/a.js"]; const RELEASE_ASSETS = ["/b.js"];','const RELEASE_ASSETS = ["https://outside.test/a.js"];'])assert.throws(()=>releaseAssets(source));
});


test("receipt fast path and original fallback preserve release-check fingerprint semantics", async()=>{
  const source=fs.readFileSync("js/ccg-release-check.js","utf8");
  const assets=releaseAssets(source);
  const sha=text=>createHash("sha256").update(text).digest("hex");
  const parts=assets.flatMap(asset=>[asset,"fixture "+asset]);
  const expected=parts.join("\n--CCG-RELEASE--\n");
  const receipt={schema:1,assetCount:assets.length,assetsSha256:sha(assets.join("\n")),
    assetsLegacy:legacyHash(assets.join("\n")),sha256:sha(expected),legacy:legacyHash(expected)};
  const functions=source.slice(source.indexOf("    async function fetchReleaseReceipt()"),source.indexOf("    function removePanel("));
  assert.ok(functions.includes("async function fetchLegacyReleaseFingerprint()"));
  const make=new Function("RELEASE_ASSETS","digestText","fetch","window","AbortController","URL",functions+"\nreturn fetchReleaseFingerprint;");
  const base="https://example.test";
  async function exercise({edit=x=>x,mode="sha",status=200,redirected=false,type="application/json",
    fail=false,wrongUrl=false,body,legacyFailure=false,missingLength=false,timeout=false}={}){
    const calls=[],timers=new Set();
    const hash=mode==="sha"?sha:legacyHash;
    const run=make(assets,async value=>hash(value),async (url,opts)=>{
      const parsed=new URL(url,base);calls.push({path:parsed.pathname,opts});
      if(parsed.pathname==="/data/public-release-receipt.json"){
        if(fail)throw Error("Network failed");
        if(timeout){
          return new Promise((resolve,reject)=>{
            opts.signal.addEventListener("abort",()=>reject(Error("Aborted")),{once:true});
            for(const timer of timers)timer();
          });
        }
        const text=body??JSON.stringify(edit({...receipt}));
        return {status,redirected,url:wrongUrl?base+"/wrong":url,
          headers:{get:k=>k==="content-type"?type:k==="content-length"&&!missingLength?String(text.length):null},
          text:async()=>text};
      }
      return {ok:!legacyFailure,status:legacyFailure?503:200,text:async()=>"fixture "+parsed.pathname};
    },{location:{origin:base},setTimeout(fn){timers.add(fn);return fn;},clearTimeout(fn){timers.delete(fn);}},AbortController,URL);
    if(legacyFailure){await assert.rejects(run(),/503/);return calls;}
    assert.equal(await run(),hash(expected));
    assert.equal(timers.size,0);
    assert.equal(calls[0].opts.cache,"no-store");
    assert.equal(calls[0].opts.redirect,"error");
    assert.equal(calls[0].opts.credentials,"same-origin");
    assert.equal(calls[0].opts.headers["cache-control"],"no-cache");
    assert.ok(calls.every(c=>c.opts.cache==="no-store"));
    return calls;
  }
  assert.equal((await exercise()).length,1);
  assert.equal((await exercise({mode:"legacy"})).length,1);
  assert.equal((await exercise({missingLength:true})).length,1);
  for(const opts of [
    {status:404},{status:304},{redirected:true},{wrongUrl:true},{type:"text/html"},
    {fail:true},{timeout:true},{body:"not JSON"},{body:"x".repeat(1025)},
    {body:"x".repeat(1025),missingLength:true},
    {edit:r=>({...r,schema:2})},{edit:r=>({...r,assetCount:18})},
    {edit:r=>({...r,assetsSha256:"0".repeat(64)})},
    {edit:r=>({...r,assetsLegacy:"00000000"}),mode:"legacy"},
    {edit:r=>({...r,sha256:"invalid"})},{edit:r=>({...r,unexpected:true})}
  ]){
    const calls=await exercise(opts);
    assert.equal(calls.length,20);
    assert.deepEqual(calls.slice(1).map(c=>c.path),assets);
  }
  assert.equal((await exercise({status:404,legacyFailure:true})).length,2);
});
