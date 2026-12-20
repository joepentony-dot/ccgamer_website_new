// Controlled cold HTTP measurement of the exact PR base/candidate verified firmware helpers.
// Does not claim whole emulator boot or production network timings.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { HOSTED_C64_ROMS } from "../js/ccg-c64/hosted-roms.js";

const base = process.env.CCG_ROM_BASE_SHA;
assert.match(base || "", /^[a-f0-9]{40}$/);
const oldSource = execFileSync("git", ["show", base+":js/ccg-c64/hosted-roms.js"], {encoding:"utf8"});
const newSource = fs.readFileSync("js/ccg-c64/hosted-roms.js","utf8");
const assets = new Map(HOSTED_C64_ROMS.map(s=>[s.file,fs.readFileSync("emulator/c64/firmware/"+s.file)]));
const host = "127.0.0.1", delay = 240, driverPort = 19754;
let pending=0, maxPending=0, requests=[];
const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,"http://local").pathname;
  const send=(type,body)=>{res.writeHead(200,{"Content-Type":type,"Cache-Control":"no-store"});res.end(body);};
  if(pathname==="/baseline.js") return send("text/javascript",oldSource);
  if(pathname==="/candidate.js") return send("text/javascript",newSource);
  if(pathname==="/") return send("text/html","<!doctype html><title>Firmware benchmark</title>");
  const file=pathname.replace(/^\/emulator\/c64\/firmware\//,"");
  if(assets.has(file)){
    pending++;maxPending=Math.max(maxPending,pending);requests.push(file);
    setTimeout(()=>{pending--;send("application/octet-stream",assets.get(file));},delay);
    return;
  }
  res.writeHead(404);res.end();
});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wd(method,path,data){
  const res=await fetch("http://"+host+":"+driverPort+path,{method,
    headers:data?{"Content-Type":"application/json"}:{},
    body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(30000)});
  const payload=await res.json();
  if(!res.ok||payload.value?.error)throw Error(JSON.stringify(payload).slice(0,1200));
  return payload.value;
}
let driver,session;
try{
  const bin=spawnSync("bash",["-lc","command -v chromedriver"],{encoding:"utf8"}).stdout.trim();
  assert.ok(bin,"ChromeDriver required");
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,host,resolve);});
  driver=spawn(bin,["--port="+driverPort,"--allowed-ips="+host],{stdio:"ignore"});
  let ready=false;
  for(let i=0;i<80;i++){try{if((await fetch("http://"+host+":"+driverPort+"/status")).ok){ready=true;break;}}catch{}await sleep(100);}
  assert.ok(ready,"ChromeDriver failed to start");
  const created=await wd("POST","/session",{capabilities:{alwaysMatch:{
    browserName:"chrome", "goog:chromeOptions":{args:["--headless=new","--no-sandbox","--disable-dev-shm-usage","--disable-background-networking"]}
  }}});
  session=created.sessionId;
  assert.ok(session);
  await wd("POST","/session/"+session+"/url",{url:"http://"+host+":"+server.address().port+"/"});
  const result=[];
  for(const mobile of [true,false]){
    await wd("POST","/session/"+session+"/goog/cdp/execute",{cmd:"Emulation.setDeviceMetricsOverride",params:{
      width:mobile?390:1366,height:mobile?844:900,deviceScaleFactor:1,mobile}});
    for(const order of [["baseline","candidate"],["candidate","baseline"]]){
      for(const variant of order){
        assert.equal(pending,0);maxPending=0;requests=[];
        const value=await wd("POST","/session/"+session+"/execute/async",{args:[variant],script:`
          const variant=arguments[0],done=arguments[arguments.length-1];
          (async()=>{
            const {fetchVerifiedHostedROMs}=await import('/'+variant+'.js');
            const start=performance.now();
            const files=await fetchVerifiedHostedROMs();
            return {elapsedMs:performance.now()-start,keys:Object.keys(files),bytes:Object.values(files).map(b=>b.length)};
          })().then(done,e=>done({error:String(e)}));
        `});
        assert.ok(!value.error,value.error);
        assert.deepEqual(value.keys,HOSTED_C64_ROMS.map(s=>s.key));
        assert.deepEqual(value.bytes,HOSTED_C64_ROMS.map(s=>s.bytes));
        assert.deepEqual(requests.slice().sort(),[...assets.keys()].sort());
        // The moving PR base may already fetch concurrently. Its concurrency
        // is diagnostic; every candidate must overlap all three verified requests.
        if (variant === "candidate") assert.equal(maxPending, 3);
        else assert.ok(maxPending >= 1 && maxPending <= HOSTED_C64_ROMS.length);
        const record={mobile,variant,elapsedMs:value.elapsedMs,maxConcurrentRequests:maxPending,delayPerResponseMs:delay};
        result.push(record);console.log(JSON.stringify(record));
      }
    }
  }
  console.log("PASS: actual base/candidate modules in Chromium; exact firmware hashes verified, three candidate cold requests overlap.");
}finally{
  if(session)await wd("DELETE","/session/"+session).catch(()=>{});
  if(driver)driver.kill();
  server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
}
