// Paired cold Lighthouse diagnostic. Serve the same exact Pages staging
// tree twice, varying only one stylesheet response on the two tested routes.
// No repository/staged content is rewritten; no deployment is performed.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import {spawn} from "node:child_process";
import {createRequire} from "node:module";
const {deriveSingleGameRegressionCss}=createRequire(import.meta.url)("../scripts/derive-single-game-regression-css.cjs");
const root=path.resolve("_site");
const dir=path.resolve(process.env.CCG_CSS_SCOPE_REPORT_DIR||"css-scope-reports","lighthouse");
fs.mkdirSync(dir,{recursive:true});
const cli=process.env.CCG_LIGHTHOUSE_CLI;
assert.ok(cli&&fs.existsSync(cli),"Pinned Lighthouse CLI required");
const target="/resources/css/ccg-ui-regression-single-game.css";
const original=fs.readFileSync(path.join(root,"resources/css/ccg-ui-regression-fixes.css"));
const derived=Buffer.from(deriveSingleGameRegressionCss(original.toString("utf8")).css);
assert.deepEqual(fs.readFileSync(path.join(root,target.slice(1))),derived,"Exact staged derived asset");
const types={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".svg":"image/svg+xml",".woff2":"font/woff2",".woff":"font/woff"};
const receipt={sourceBytes:original.length,derivedBytes:derived.length,rows:[],passed:false};
const save=()=>fs.writeFileSync(path.join(dir,"summary.json"),JSON.stringify(receipt,null,2)+"\n");
function serve(variant){
  const requests=[];
  const server=http.createServer((req,res)=>{
    let p=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
    if(p.endsWith("/"))p+="index.html";
    const file=path.resolve(root,"."+p);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
    const content=p===target?(variant==="scoped"?derived:original):fs.readFileSync(file);
    if(p===target)requests.push({method:req.method,bytes:content.length});
    res.writeHead(200,{"content-type":types[path.extname(file)]||"application/octet-stream","cache-control":"no-store","content-length":content.length});
    res.end(content);
  });
  return {server,requests};
}
const servers={full:serve("full"),scoped:serve("scoped")};
async function run(slug,mode,variant,rep){
  const {server,requests}=servers[variant];
  requests.length=0;
  const url="http://127.0.0.1:"+server.address().port+"/games/"+slug+"/";
  const file=path.join(dir,[slug,mode,variant,rep].join("-")+".json");
  const args=[cli,url,"--only-categories=performance","--output=json","--output-path="+file,"--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage","--quiet",...(mode==="desktop"?["--preset=desktop"]:[])];
  await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,args,{stdio:"inherit"});
    const timer=setTimeout(()=>{child.kill("SIGKILL");reject(Error("Lighthouse timeout: "+file));},120000);
    child.once("error",e=>{clearTimeout(timer);reject(e);});
    child.once("exit",code=>{clearTimeout(timer);code===0?resolve():reject(Error("Lighthouse failed: "+file+" code "+code));});
  });
  const report=JSON.parse(fs.readFileSync(file,"utf8"));
  assert.ok(!report.runtimeError,"Lighthouse runtime failure");
  assert.equal(new URL(report.finalDisplayedUrl||report.finalUrl).pathname,"/games/"+slug+"/");
  const net=report.audits["network-requests"].details.items;
  const css=net.filter(x=>new URL(x.url).pathname===target&&new URL(x.url).origin===new URL(url).origin);
  assert.equal(css.length,1,"Exactly one target stylesheet network record");
  assert.equal(css[0].statusCode,200);
  const expected=variant==="scoped"?derived.length:original.length;
  assert.ok(requests.some(x=>x.method==="GET"&&x.bytes===expected),"Expected exact served stylesheet bytes");
  assert.equal(css[0].resourceSize,expected,"Decoded stylesheet size differs");
  const row={slug,mode,variant,rep,resourceSize:css[0].resourceSize,transferSize:css[0].transferSize,
    lcp:report.audits["largest-contentful-paint"].numericValue,cls:report.audits["cumulative-layout-shift"].numericValue,
    tbt:report.audits["total-blocking-time"].numericValue,score:report.categories.performance.score};
  for(const key of ["lcp","cls","tbt","score","resourceSize","transferSize"])assert.ok(Number.isFinite(row[key]),"Missing "+key);
  receipt.rows.push(row);save();console.log(JSON.stringify(row));
  return row;
}
const median=xs=>{const a=[...xs].sort((a,b)=>a-b);return(a[1]+a[2])/2;};
try{
  for(const {server} of Object.values(servers))await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  receipt.pairs=[];
  for(const slug of ["20-tons","another-world"])for(const mode of ["mobile","desktop"]){
    const before=[],after=[];
    for(let rep=1;rep<=4;rep++){
      for(const variant of rep%2?["full","scoped"]:["scoped","full"]){
        const r=await run(slug,mode,variant,rep);
        (variant==="full"?before:after).push(r);
      }
    }
    const med=rows=>Object.fromEntries(["lcp","cls","tbt","score","resourceSize","transferSize"].map(k=>[k,median(rows.map(r=>r[k]))]));
    const a=med(before),b=med(after);
    const delta=Object.fromEntries(["lcp","cls","tbt","score"].map(k=>[k,median(after.map((r,i)=>r[k]-before[i][k]))]));
    const passed=delta.lcp<=a.lcp*.15+250&&delta.cls<=.03&&b.cls<=.10&&b.resourceSize<a.resourceSize;
    const pair={slug,mode,baseline:a,candidate:b,delta,passed};
    receipt.pairs.push(pair);save();console.log(JSON.stringify(pair));
  }
  assert.ok(receipt.pairs.every(p=>p.passed),"Paired CSS qualification gate failed");
  receipt.passed=true;
}finally{
  save();
  for(const {server} of Object.values(servers)){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
