#!/usr/bin/env node
// Actual local repository browser comparison; only the four candidate source
// files differ between arms. Real catalogue, real app, no emulator media started.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { largestSessionWindow } from './lib/cls-session-window.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const output=process.argv[2];
assert(output,'output JSON path required');
const changed=['emulator/c64/index.html','js/ccg-c64/app.js','js/ccg-c64/coi-bootstrap.js','resources/css/ccg-c64-emulator.css'];
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:4*1024*1024});
const base=git('rev-parse','origin/main').trim(),head=git('rev-parse','HEAD').trim();
const baseline=new Map(changed.map(f=>[f,Buffer.from(git('show','origin/main:'+f))]));
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.woff2':'font/woff2','.woff':'font/woff','.ico':'image/x-icon'};
function server(arm){return http.createServer((req,res)=>{
  try{
    const u=new URL(req.url,'http://localhost');
    let rel=decodeURIComponent(u.pathname).replace(/^\/+/,'');
    if(!rel||rel.endsWith('/'))rel+='index.html';
    const f=path.resolve(root,rel);
    if(!f.startsWith(root.replace(/\/$/,'')+path.sep)||/^(?:\.git|scripts|tests|docs|admin)(?:\/|$)/.test(rel)){res.writeHead(404);return res.end();}
    if(!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
    res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Resource-Policy':'same-origin'});
    if(req.method==='HEAD')return res.end();
    if(arm==='baseline'&&baseline.has(rel))return res.end(baseline.get(rel));
    fs.createReadStream(f).on('error',()=>res.destroy()).pipe(res);
  }catch(e){res.writeHead(500);res.end(String(e));}
});}
const servers={baseline:server('baseline'),candidate:server('candidate')};
const rows=[],checks=[];
let browser;
const ready='[data-online-library-status]';
const panel='.ccg-c64-panel--library',search='[data-online-library-search]';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function sample(page){return page.evaluate(({panel,search,ready})=>{
  const p=document.querySelector(panel),s=document.querySelector(search);
  const box=sel=>{const r=document.querySelector(sel).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
  return {shown:!p.hidden&&getComputedStyle(p).display!=='none',marked:p.hasAttribute('data-ccg-library-prepaint'),busy:p.getAttribute('aria-busy'),disabled:s.disabled,status:document.querySelector(ready).textContent,controls:box('.ccg-c64-panel--controls'),vault:box('.ccg-c64-panel--vault'),bezel:box('.ccg-c64-screen-bezel'),inConsole:p.parentElement.classList.contains('ccg-c64-console')};
},{panel,search,ready});}
async function contextFor(arm,viewport,touch,options={}){
  const origin='http://127.0.0.1:'+servers[arm].address().port;
  const context=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,serviceWorkers:'block',...options});
  await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
  return {context,origin};
}
async function run(arm,viewport,touch,repetition,pass){
  const {context,origin}=await contextFor(arm,viewport,touch);
  let release;
  const gate=new Promise(r=>release=r);
  try{
    await context.addInitScript(()=>{
      window.__ccgShifts=[];window.__ccgLcp=null;
      new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__ccgShifts.push({startTime:e.startTime,value:e.value,hadRecentInput:false});}).observe({type:'layout-shift',buffered:true});
      new PerformanceObserver(list=>{for(const e of list.getEntries())window.__ccgLcp=e.startTime;}).observe({type:'largest-contentful-paint',buffered:true});
    });
    let observed;
    const requested=new Promise(r=>observed=r);
    await context.route('**/emulator/c64/library.json',async route=>{observed();await gate;await route.continue();});
    const page=await context.newPage();
    await page.goto(origin+'/emulator/c64/',{waitUntil:'commit'});
    await Promise.race([requested,wait(15000).then(()=>{throw Error('real catalogue request not observed');})]);
    await page.evaluate(()=>Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,1500))]));
    await page.waitForTimeout(250);
    const before=await sample(page);
    release();
    await page.waitForFunction(({panel,search,ready})=>!document.querySelector(panel).hidden&&!document.querySelector(search).disabled&&/READY/.test(document.querySelector(ready).textContent)&&!document.querySelector(panel).hasAttribute('data-ccg-library-prepaint'),{panel,search,ready},{timeout:45000});
    await page.waitForTimeout(500);
    const after=await sample(page);
    const timing=await page.evaluate(()=>({shifts:window.__ccgShifts,lcp:window.__ccgLcp}));
    const row={arm,viewport,touch,repetition,pass,before,after,controlsMove:Math.abs(after.controls.y-before.controls.y),vaultMove:Math.abs(after.vault.y-before.vault.y),cls:largestSessionWindow(timing.shifts),lcp:timing.lcp};
    rows.push(row);console.log('EMULATOR_PREPAINT_ROW '+JSON.stringify(row));
    const desktop=viewport.width>=960&&!touch;
    assert.equal(before.marked,arm==='candidate'&&desktop,'prepaint scope');
    if(arm==='candidate'&&desktop){assert(before.shown&&before.disabled&&before.busy==='true','visible inert loading panel');}
    else assert(!before.shown&&!before.marked,'original initial hidden panel');
    assert(after.shown&&!after.marked&&!after.busy&&!after.disabled,'settled usable library');
    if(touch)assert(after.inConsole,'mobile arrangement preserved');
    return row;
  }finally{release();await context.close();}
}
async function failure(kind){
  const {context,origin}=await contextFor('candidate',{width:1280,height:800},false,kind==='no-js'?{javaScriptEnabled:false}:{});
  try{
    if(kind==='module')await context.route('**/js/ccg-c64/coi-bootstrap.js*',r=>r.abort());
    if(kind==='import')await context.route('**/js/ccg-c64/app.js*',r=>r.abort());
    if(kind==='empty')await context.route('**/emulator/c64/**',r=>/\/(?:library\.json|active\.json|catalog\.json|ready\.json)(?:\?|$)/.test(r.request().url())?r.fulfill({status:503,body:'unavailable'}):r.continue());
    const p=await context.newPage();
    await p.goto(origin+'/emulator/c64/',{waitUntil:'domcontentloaded'});
    if(kind!=='no-js')await p.waitForFunction(({panel,search})=>document.querySelector(panel).hidden&&!document.querySelector(panel).hasAttribute('data-ccg-library-prepaint')&&!document.querySelector(search).disabled,{panel,search},{timeout:45000});
    assert(await p.locator(panel).getAttribute('hidden')!==null,kind+' must restore original hidden state');
    assert(await p.locator(panel).getAttribute('data-ccg-library-prepaint')===null,kind+' must clear marker');
    assert(await p.locator(panel).getAttribute('aria-busy')===null,kind+' must clear busy state');
    assert(await p.locator(search).getAttribute('disabled')===null,kind+' must restore input');
    checks.push(kind);console.log('EMULATOR_PREPAINT_FAILURE_PASS '+kind);
  }finally{await context.close();}
}
try{
  for(const s of Object.values(servers))await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve);});
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
  const cases=[{width:1280,height:800,touch:false},{width:1440,height:900,touch:false},{width:1920,height:1080,touch:false},{width:390,height:844,touch:true},{width:1000,height:600,touch:true}];
  for(const {width,height,touch} of cases)for(let rep=1;rep<=(touch?1:2);rep++){
    const pair={};
    for(const arm of rep%2?['baseline','candidate']:['candidate','baseline'])pair[arm]=await run(arm,{width,height},touch,rep,'controlled-cold');
    const a=pair.baseline,b=pair.candidate;
    for(const key of ['controls','vault','bezel'])for(const prop of ['x','y','w','h'])assert(Math.abs(a.after[key][prop]-b.after[key][prop])<=3,'settled geometry changed '+width+' '+key+' '+prop);
    if(!touch){
      assert(a.controlsMove>=80,'baseline did not reproduce meaningful control movement');
      assert(b.controlsMove<=Math.max(15,a.controlsMove*.25),'candidate did not substantially reduce control movement');
      assert(b.vaultMove<=Math.max(15,a.vaultMove*.25),'candidate did not substantially reduce vault movement');
    }
  }
  for(const kind of ['no-js','module','import','empty'])await failure(kind);
}finally{
  fs.writeFileSync(output,JSON.stringify({head,base,methodology:'local exact source, four baseline overrides, same other assets, service workers blocked, COOP/COEP headers, external requests blocked, catalogue request held, paired geometry; lab not field metrics',rows,checks},null,2)+'\n');
  if(browser)await browser.close();
  for(const s of Object.values(servers))if(s.listening)await new Promise(r=>s.close(r));
}
console.log('EMULATOR_PREPAINT_PASS '+rows.length+' rows '+checks.length+' failure/default cases');
