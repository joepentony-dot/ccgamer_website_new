// Exact independent Pages staging outputs; no deployment or external writes.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import {spawn} from "node:child_process";
const roots={baseline:path.resolve(process.env.CCG_HOME_BASELINE||""),candidate:path.resolve("_site")};
assert.notEqual(roots.baseline,roots.candidate);
const dir=path.resolve(process.env.CCG_HOME_REPORT||"home-discovery-report","lighthouse");
fs.mkdirSync(dir,{recursive:true});
const cli=process.env.CCG_LIGHTHOUSE_CLI;
assert.ok(cli&&fs.existsSync(cli),"Pinned Lighthouse required");
const types={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".svg":"image/svg+xml",".woff2":"font/woff2",".woff":"font/woff",".mp3":"audio/mpeg",".webmanifest":"application/manifest+json"};
const report={passed:false,rows:[],pairs:[]};
const save=()=>fs.writeFileSync(path.join(dir,"summary.json"),JSON.stringify(report,null,2)+"\n");
const servers={};
for(const [variant,root] of Object.entries(roots)){
  const home=fs.readFileSync(path.join(root,"home.html"),"utf8");
  assert.equal(home.includes("home-discovery-primary"),variant==="candidate");
  const requests=[];
  const server=http.createServer((req,res)=>{
    let route;
    try{route=decodeURIComponent(new URL(req.url,"http://localhost").pathname);}catch{res.writeHead(400);res.end();return;}
    if(route.endsWith("/"))route+="index.html";
    const file=path.resolve(root,"."+route);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
    const size=fs.statSync(file).size;
    requests.push({path:route,bytes:size});
    res.writeHead(200,{"content-type":types[path.extname(file)]||"application/octet-stream","cache-control":"no-store","content-length":size});
    if(req.method==="HEAD")res.end();else fs.createReadStream(file).pipe(res);
  });
  servers[variant]={server,requests};
}
async function run(mode,variant,rep){
  const {server,requests}=servers[variant];requests.length=0;
  const origin="http://127.0.0.1:"+server.address().port;
  const url=origin+"/home.html";
  const file=path.join(dir,[mode,variant,rep].join("-")+".json");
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
  assert.equal(new URL(lhr.finalDisplayedUrl||lhr.finalUrl).pathname,"/home.html");
  const network=lhr.audits["network-requests"].details.items;
  const local=network.filter(r=>new URL(r.url).origin===origin);
  const row={mode,variant,rep,score:lhr.categories.performance.score,
    lcp:lhr.audits["largest-contentful-paint"].numericValue,cls:lhr.audits["cumulative-layout-shift"].numericValue,
    tbt:lhr.audits["total-blocking-time"].numericValue,localRequests:local.length,
    localTransferBytes:local.reduce((n,r)=>n+(r.transferSize||0),0),
    allTransferBytes:network.reduce((n,r)=>n+(r.transferSize||0),0),
    discoveryIndexRequests:local.filter(r=>new URL(r.url).pathname==="/games/games-index.json").length,
    sharedCatalogueRequests:local.filter(r=>new URL(r.url).pathname==="/games/games.json").length,
    searchCatalogueRequests:local.filter(r=>new URL(r.url).pathname==="/games/games-search.json").length};
  for(const [k,v] of Object.entries(row))if(!["mode","variant"].includes(k))assert.ok(Number.isFinite(v),"Missing "+k);
  assert.ok(requests.some(r=>r.path==="/home.html"));
  report.rows.push(row);save();console.log(JSON.stringify(row));return row;
}
const median=xs=>{const a=[...xs].sort((a,b)=>a-b);return(a[1]+a[2])/2;};
try{
  for(const {server} of Object.values(servers))await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  for(const mode of ["mobile","desktop"]){
    const before=[],after=[];
    for(let rep=1;rep<=4;rep++)for(const variant of rep%2?["baseline","candidate"]:["candidate","baseline"]){
      (variant==="baseline"?before:after).push(await run(mode,variant,rep));
    }
    const metrics=["score","lcp","cls","tbt","localRequests","localTransferBytes","allTransferBytes","discoveryIndexRequests","sharedCatalogueRequests","searchCatalogueRequests"];
    const med=rows=>Object.fromEntries(metrics.map(k=>[k,median(rows.map(r=>r[k]))]));
    const baseline=med(before),candidate=med(after);
    const delta=Object.fromEntries(metrics.map(k=>[k,median(after.map((r,i)=>r[k]-before[i][k]))]));
    const passed=delta.lcp<=baseline.lcp*.15+250&&delta.cls<=.03&&candidate.cls<=.10;
    const pair={mode,baseline,candidate,delta,passed};report.pairs.push(pair);save();console.log(JSON.stringify(pair));
  }
  assert.ok(report.pairs.every(p=>p.passed),"Homepage Lighthouse non-regression gate failed");
  report.passed=true;
}finally{
  save();
  for(const {server} of Object.values(servers)){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
