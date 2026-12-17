// Isolated whole-page diagnostic using exact Pages staging. Keep every
// staged asset unchanged except the release-check script response and receipt.
// The baseline script is the authoritative main revision; no CSS substitution.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import {spawn} from "node:child_process";
import {releaseAssets,stageReceipt,verifyServedReceipt,RECEIPT_PATH} from "../scripts/build-public-release-receipt.mjs";
const root=path.resolve("_site");
const dir=path.resolve(process.env.CCG_RECEIPT_PAGE_REPORT||"release-receipt-page-reports");
fs.mkdirSync(dir,{recursive:true});
const cli=process.env.CCG_LIGHTHOUSE_CLI;
assert.ok(cli&&fs.existsSync(cli),"Pinned Lighthouse required");
const scriptPath="/js/ccg-release-check.js";
const legacy=fs.readFileSync(process.env.CCG_RECEIPT_LEGACY_JS);
const candidate=fs.readFileSync(path.join(root,scriptPath.slice(1)));
const assets=releaseAssets(candidate.toString("utf8"));
assert.deepEqual(releaseAssets(legacy.toString("utf8")),assets,"Ordered original asset contract changed");
assert.notDeepEqual(legacy,candidate);
assert.ok(!legacy.toString("utf8").includes(RECEIPT_PATH),"Baseline must use original verifier");
const receipt=Buffer.from(stageReceipt(root,{check:true}));
const types={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".svg":"image/svg+xml",".woff2":"font/woff2",".woff":"font/woff",".mp3":"audio/mpeg",".pdf":"application/pdf",".webmanifest":"application/manifest+json"};
const report={passed:false,receiptBytes:receipt.length,rows:[],pairs:[]};
const save=()=>fs.writeFileSync(path.join(dir,"summary.json"),JSON.stringify(report,null,2)+"\n");
function serve(variant){
  const checks=[];
  const server=http.createServer((req,res)=>{
    let url;
    try{url=new URL(req.url,"http://localhost");}catch{res.writeHead(400);res.end();return;}
    let p=decodeURIComponent(url.pathname);
    if(p.endsWith("/"))p+="index.html";
    const file=path.resolve(root,"."+p);
    if((p===RECEIPT_PATH&&variant==="legacy")||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){
      res.writeHead(404);res.end();return;
    }
    const content=p===scriptPath&&variant==="legacy"?legacy:fs.readFileSync(file);
    if(url.searchParams.has("ccg-release-check"))checks.push({path:p,method:req.method,bytes:content.length,cache:req.headers["cache-control"]});
    res.writeHead(200,{"content-type":types[path.extname(file)]||"application/octet-stream","cache-control":"no-store","content-length":content.length});
    if(req.method==="HEAD")res.end();else res.end(content);
  });
  return {server,checks};
}
const servers={legacy:serve("legacy"),receipt:serve("receipt")};
const origin=variant=>"http://127.0.0.1:"+servers[variant].server.address().port;
async function run(sample,mode,variant,rep){
  const checks=servers[variant].checks;
  checks.length=0;
  const url=origin(variant)+sample.route;
  const file=path.join(dir,[sample.name,mode,variant,rep].join("-")+".json");
  const args=[cli,url,"--only-categories=performance","--output=json","--output-path="+file,
    "--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage","--quiet",...(mode==="desktop"?["--preset=desktop"]:[])];
  await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,args,{stdio:"inherit"});
    const timer=setTimeout(()=>{child.kill("SIGKILL");reject(Error("Lighthouse timeout "+file));},120000);
    child.once("error",e=>{clearTimeout(timer);reject(e);});
    child.once("exit",c=>{clearTimeout(timer);c===0?resolve():reject(Error("Lighthouse failed "+file+" code "+c));});
  });
  const lhr=JSON.parse(fs.readFileSync(file,"utf8"));
  assert.ok(!lhr.runtimeError,"Lighthouse runtime error");
  assert.equal(new URL(lhr.finalDisplayedUrl||lhr.finalUrl).pathname,sample.route);
  const network=lhr.audits["network-requests"].details.items.filter(item=>{
    const u=new URL(item.url);
    return u.origin===origin(variant)&&u.searchParams.has("ccg-release-check");
  });
  const expected=variant==="receipt"?[RECEIPT_PATH]:assets;
  assert.deepEqual(checks.map(r=>r.path),expected,"Exact ordered live update-check requests");
  assert.ok(checks.every(r=>r.method==="GET"&&r.cache==="no-cache"));
  assert.deepEqual(network.map(r=>new URL(r.url).pathname).sort(),[...expected].sort(),"Expected Lighthouse network records");
  assert.ok(network.every(r=>r.statusCode===200));
  if(variant==="receipt")assert.equal(network[0].resourceSize,receipt.length);
  const row={sample:sample.name,mode,variant,rep,requests:checks.length,bodyBytes:checks.reduce((n,r)=>n+r.bytes,0),
    transferBytes:network.reduce((n,r)=>n+r.transferSize,0),
    lcp:lhr.audits["largest-contentful-paint"].numericValue,cls:lhr.audits["cumulative-layout-shift"].numericValue,
    tbt:lhr.audits["total-blocking-time"].numericValue,score:lhr.categories.performance.score};
  for(const k of ["lcp","cls","tbt","score","bodyBytes","transferBytes"])assert.ok(Number.isFinite(row[k]),"Missing "+k);
  report.rows.push(row);save();console.log(JSON.stringify(row));return row;
}
const median=xs=>{const a=[...xs].sort((a,b)=>a-b);return(a[1]+a[2])/2;};
try{
  for(const {server} of Object.values(servers))await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const verified=await verifyServedReceipt(root,origin("receipt"));
  assert.equal(verified.checked.length,assets.length+1);
  report.servedVerification=verified;
  save();
  const samples=[
    {name:"20-tons",route:"/games/20-tons/",modes:["mobile","desktop"]},
    {name:"another-world",route:"/games/another-world/",modes:["mobile","desktop"]},
    {name:"home",route:"/home.html",modes:["mobile"]}
  ];
  for(const sample of samples)for(const mode of sample.modes){
    const before=[],after=[];
    for(let rep=1;rep<=4;rep++){
      for(const variant of rep%2?["legacy","receipt"]:["receipt","legacy"]){
        (variant==="legacy"?before:after).push(await run(sample,mode,variant,rep));
      }
    }
    const metrics=["lcp","cls","tbt","score","bodyBytes","transferBytes","requests"];
    const med=rows=>Object.fromEntries(metrics.map(k=>[k,median(rows.map(r=>r[k]))]));
    const a=med(before),b=med(after);
    const delta=Object.fromEntries(metrics.map(k=>[k,median(after.map((r,i)=>r[k]-before[i][k]))]));
    const passed=delta.lcp<=a.lcp*.15+250&&delta.cls<=.03&&b.cls<=.10&&b.requests===1&&a.requests===assets.length&&b.bodyBytes<a.bodyBytes;
    const pair={sample:sample.name,mode,baseline:a,candidate:b,delta,passed};
    report.pairs.push(pair);save();console.log(JSON.stringify(pair));
  }
  assert.ok(report.pairs.every(x=>x.passed),"Full-page release receipt non-regression gate failed");
  report.passed=true;
}finally{
  save();
  for(const {server} of Object.values(servers)){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
