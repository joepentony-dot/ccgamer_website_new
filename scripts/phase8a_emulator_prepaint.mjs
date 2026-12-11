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
// The prepaint feature has already shipped on main. Keep the original
// improvement gate for older baselines and require parity on newer ones.
const baselinePrepaint=baseline.get('emulator/c64/index.html').toString().includes('data-ccg-library-prepaint-bootstrap');
const candidatePrepaint=fs.readFileSync(path.join(root,'emulator/c64/index.html'),'utf8').includes('data-ccg-library-prepaint-bootstrap');
assert(candidatePrepaint,'candidate must retain desktop library prepaint');
const stalagMarker='(entry.id === "blast-1512" && entry.title.trim().toLocaleLowerCase() === "stalag")';
const retiringStalag=!baseline.get('js/ccg-c64/app.js').toString().includes(stalagMarker) &&
  fs.readFileSync(path.join(root,'js/ccg-c64/app.js'),'utf8').includes(stalagMarker);
if(retiringStalag){
  const blast=JSON.parse(fs.readFileSync(path.join(root,'emulator/c64/media/blast/catalog.json'),'utf8'));
  assert.equal(blast.games.filter(e=>e[0]==='blast-1512'&&e[1]==='Stalag'&&e[2]==='prg').length,1);
}
function compareReadyCount(a,b){
  const count=v=>{assert.match(v,/^[0-9,]+ READY$/);return Number(v.replace(/[^0-9]/g,''));};
  assert.equal(count(b),count(a)-(retiringStalag?1:0),'Only the approved Stalag PRG retirement may change the ready count');
}
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.woff2':'font/woff2','.woff':'font/woff','.ico':'image/x-icon'};
function server(arm,cacheStatic=false){return http.createServer((req,res)=>{
  try{
    const u=new URL(req.url,'http://localhost');
    let rel=decodeURIComponent(u.pathname).replace(/^\/+/,'');
    if(!rel||rel.endsWith('/'))rel+='index.html';
    const f=path.resolve(root,rel);
    if(!f.startsWith(root.replace(/\/$/,'')+path.sep)||/^(?:\.git|scripts|tests|docs|admin)(?:\/|$)/.test(rel)){res.writeHead(404);return res.end();}
    if(!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
    res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Cache-Control':cacheStatic&&/\.(?:css|js|mjs|woff2?|png|svg|webp|jpe?g|ico)$/i.test(rel)?'public, max-age=600':'no-store','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Resource-Policy':'same-origin'});
    if(req.method==='HEAD')return res.end();
    if(arm==='baseline'&&baseline.has(rel))return res.end(baseline.get(rel));
    fs.createReadStream(f).on('error',()=>res.destroy()).pipe(res);
  }catch(e){res.writeHead(500);res.end(String(e));}
});}
const servers={baseline:server('baseline'),candidate:server('candidate')};
const rows=[],checks=[],warmRows=[];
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
    const expectsPrepaint=desktop&&(arm==='candidate'||baselinePrepaint);
    assert.equal(before.marked,expectsPrepaint,'prepaint scope');
    if(expectsPrepaint){assert(before.shown&&before.disabled&&before.busy==='true','visible inert loading panel');}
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

// Actual read-only predecessor acceptance, pinned to the main baseline.
async function verifyPreviousLiveRelease(){
  const origin='https://www.cheekycommodoregamer.co.uk';
  const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
  try{
    const fetchText=async rel=>{
      const response=await context.request.get(origin+rel+'?deployment='+base,{timeout:45000,headers:{'Cache-Control':'no-cache'}});
      assert(response.ok(),rel+' HTTP '+response.status());
      return await response.text();
    };
    const slug='dungeon-master',gamePath='/games/'+slug+'/';
    const sourceGames=JSON.parse(git('show','origin/main:games/games.json'));
    const liveGames=JSON.parse(await fetchText('/games/games.json'));
    const html=await fetchText(gamePath);
    const sourceHtml=git('show','origin/main:games/'+slug+'/index.html');
    const canonical=value=>value.match(/<link\b[^>]*rel=["']canonical["'][^>]*>/i)?.[0];
    const meta=value=>value.match(/<meta\b[^>]*\bid=["']game-meta-description["'][^>]*>/i)?.[0]?.match(/\bcontent="([^"]*)"/)?.[1];
    assert(canonical(html)?.includes('href="'+origin+gamePath+'"'),'live Dungeon Master self-canonical');
    assert(meta(sourceHtml),'expected main snippet absent');
    assert.equal(meta(html),meta(sourceHtml),'live curated SEO snippet');
    const videoObjects=value=>{
      const graph=value.match(/<script\b(?=[^>]*data-ccg-schema=["']game-graph["'])[^>]*>([\s\S]*?)<\/script>/i);
      assert(graph,'game graph absent');
      return JSON.parse(graph[1])['@graph'].filter(x=>x['@type']==='VideoObject');
    };
    const expectedVideos=videoObjects(sourceHtml),actualVideos=videoObjects(html);
    assert.equal(expectedVideos.length,1);
    assert.equal(actualVideos.length,1);
    for(const key of ['name','description','duration','uploadDate','embedUrl'])assert.equal(actualVideos[0][key],expectedVideos[0][key],'live video '+key);
    const row=xml=>[...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>/g)].filter(m=>m[1]===origin+gamePath).map(m=>m[0]);
    const expectedRow=row(git('show','origin/main:sitemap-videos.xml'));
    assert.equal(expectedRow.length,1);
    assert.deepEqual(row(await fetchText('/sitemap-videos.xml')),expectedRow,'live video sitemap owner parity');
    checks.push('live-dungeon-master');console.log('PREVIOUS_RELEASE_LIVE_PASS dungeon-master');
    const wanted='who-dares-wins-2',wantedGame=liveGames.find(g=>g.slug===wanted);
    assert(wantedGame,'live Who Dares Wins II source record missing');
    assert.equal(wantedGame.videoid,sourceGames.find(g=>g.slug===wanted)?.videoid);
    assert(wantedGame.collections.includes('bpjs')&&wantedGame.collections.includes('top-picks'),'live collection source membership');
    const normal=v=>String(v||'').trim().toLowerCase().replace(/[_\s]+/g,'-').replace(/-+/g,'-');
    for(const [key,route] of [['top-picks','top-picks.html'],['bpjs','bpjs-indexed-games.html']]){
      const count=liveGames.filter(g=>g.collections?.some(v=>normal(v)===key||(key==='bpjs'&&['banned','bpjm'].includes(normal(v))))).length;
      const page=await context.newPage();
      try{
        const response=await page.goto(origin+'/games/collections/'+route+'?deployment='+base,{waitUntil:'domcontentloaded',timeout:45000});
        assert(response?.ok(),'live collection HTTP');
        await page.waitForFunction(n=>document.querySelector('#genreGamesCount')?.textContent?.trim()===String(n),count,{timeout:45000});
        const found=()=>page.evaluate(slug=>Array.from(document.querySelectorAll('#genreGamesGrid a[href]')).some(a=>new URL(a.href).pathname.replace(/\/$/,'')==='/games/'+slug),wanted);
        let hit=await found();
        for(let i=0;!hit&&i<Math.ceil(count/24)+1;i++){
          const more=page.locator('.ccg-list-load-more__btn');
          if(!(await more.count()))break;
          await more.click();hit=await found();
        }
        assert(hit,key+' rendered Who Dares Wins II card missing');
        checks.push('live-collection-'+key);console.log('PREVIOUS_RELEASE_LIVE_PASS '+key+' '+count);
      }finally{await page.close();}
    }
  }finally{await context.close();}
}
async function lifecycle(){
  const {context,origin}=await contextFor('candidate',{width:1280,height:800},false);
  let release,observed;
  const gate=new Promise(r=>release=r),requested=new Promise(r=>observed=r);
  try{
    await context.route('**/emulator/c64/library.json',async route=>{observed();await gate;await route.continue();});
    const page=await context.newPage();
    await page.goto(origin+'/emulator/c64/',{waitUntil:'commit'});
    await Promise.race([requested,wait(15000).then(()=>{throw Error('lifecycle catalogue request not observed');})]);
    await page.waitForFunction(sel=>document.querySelector(sel)?.hasAttribute('data-ccg-library-prepaint'),panel,{timeout:5000});
    await page.setViewportSize({width:390,height:844});
    await page.waitForFunction(sel=>getComputedStyle(document.querySelector(sel)).display==='none',panel);
    await page.setViewportSize({width:1280,height:800});
    await page.waitForFunction(sel=>getComputedStyle(document.querySelector(sel)).display!=='none',panel);
    checks.push('resize-during-prepaint');console.log('EMULATOR_PREPAINT_LIFECYCLE_PASS resize');
    await page.waitForFunction(({panel,search})=>{const p=document.querySelector(panel);return p.hidden&&!p.hasAttribute('data-ccg-library-prepaint')&&!p.hasAttribute('aria-busy')&&!document.querySelector(search).disabled;},{panel,search},{timeout:35000});
    checks.push('stalled-startup-restores');console.log('EMULATOR_PREPAINT_LIFECYCLE_PASS stall');
    release();
    const settled=()=>page.waitForFunction(({panel,search,ready})=>{const p=document.querySelector(panel);return !p.hidden&&!p.hasAttribute('data-ccg-library-prepaint')&&!p.hasAttribute('aria-busy')&&!document.querySelector(search).disabled&&/READY/.test(document.querySelector(ready).textContent);},{panel,search,ready},{timeout:45000});
    await settled();checks.push('late-catalogue-recovers');console.log('EMULATOR_PREPAINT_LIFECYCLE_PASS late recovery');
    await page.reload({waitUntil:'domcontentloaded'});await settled();
    checks.push('same-context-reload');console.log('EMULATOR_PREPAINT_LIFECYCLE_PASS same-context reload (not HTTP warm cache)');
  }finally{release();await context.close();}
}

// Unlike the held-catalogue suite, this comparison enables actual browser HTTP
// caching. No Playwright request routing (which disables the cache). A separate
// browser uses a loopback-only rejecting proxy for non-local destinations;
// HTML and catalogue requests remain no-store, ordinary static assets cache.
async function verifyHttpWarmCache(){
  const warmServers={baseline:server('baseline',true),candidate:server('candidate',true)};
  const rejectProxy=http.createServer((_req,res)=>{res.writeHead(403);res.end();});
  rejectProxy.on('connect',(_req,socket)=>socket.destroy());
  const all=[...Object.values(warmServers),rejectProxy];
  let warmBrowser;
  const core=['/js/ccg-c64/app.js','/js/ccg-c64/coi-bootstrap.js','/resources/css/ccg-c64-emulator.css'];
  try{
    for(const s of all)await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve);});
    warmBrowser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,
      args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking'],
      proxy:{server:'http://127.0.0.1:'+rejectProxy.address().port,bypass:'localhost,127.0.0.1'}});
    async function visit(arm,viewport,touch,repetition){
      const origin='http://127.0.0.1:'+warmServers[arm].address().port;
      const context=await warmBrowser.newContext({viewport,hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
      try{
        await context.addInitScript(()=>{
          window.__ccgShifts=[];window.__ccgLcp=null;
          new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__ccgShifts.push({startTime:e.startTime,value:e.value,hadRecentInput:false});}).observe({type:'layout-shift',buffered:true});
          new PerformanceObserver(list=>{for(const e of list.getEntries())window.__ccgLcp=e.startTime;}).observe({type:'largest-contentful-paint',buffered:true});
        });
        const page=await context.newPage();
        const visits=[];
        for(const phase of ['prime','warm']){
          const response=await page.goto(origin+'/emulator/c64/?ccg-http-cache='+phase,{waitUntil:'domcontentloaded',timeout:45000});
          assert(response?.ok(),phase+' navigation failed');
          await page.waitForFunction(({panel,search,ready})=>{
            const p=document.querySelector(panel);
            return p&&!p.hidden&&!p.hasAttribute('data-ccg-library-prepaint')&&!p.hasAttribute('aria-busy')&&!document.querySelector(search).disabled&&/READY/.test(document.querySelector(ready).textContent);
          },{panel,search,ready},{timeout:45000});
          await page.evaluate(()=>Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,1500))]));
          await page.waitForTimeout(500);
          const after=await sample(page);
          const timing=await page.evaluate(()=>({shifts:window.__ccgShifts,lcp:window.__ccgLcp,
            resources:performance.getEntriesByType('resource').filter(e=>new URL(e.name).origin===location.origin)
              .map(e=>({path:new URL(e.name).pathname,transfer:e.transferSize,encoded:e.encodedBodySize}))}));
          const cacheEvidence=core.map(resource=>({resource,entries:timing.resources.filter(e=>e.path===resource)}));
          for(const item of cacheEvidence){
            assert(item.entries.length>0,phase+' resource timing missing '+item.resource);
            assert(item.entries.some(e=>e.encoded>0&&(phase==='prime'?e.transfer>0:e.transfer===0)),
              phase+' actual HTTP cache evidence missing '+item.resource);
          }
          const row={arm,viewport,touch,repetition,phase,after,cls:largestSessionWindow(timing.shifts),lcp:timing.lcp,cacheEvidence};
          assert(Number.isFinite(row.cls)&&Number.isFinite(row.lcp)&&row.lcp>0,'invalid timing');
          assert(after.shown&&!after.marked&&!after.busy&&!after.disabled,'library not usable');
          if(touch)assert(after.inConsole,'touch layout changed');
          visits.push(row);warmRows.push(row);
          console.log('EMULATOR_HTTP_CACHE_ROW '+JSON.stringify(row));
        }
        return visits[1];
      }finally{await context.close();}
    }
    const cases=[{width:1280,height:800,touch:false},{width:1440,height:900,touch:false},{width:1920,height:1080,touch:false},{width:390,height:844,touch:true},{width:1000,height:600,touch:true}];
    for(const {width,height,touch} of cases)for(let repetition=1;repetition<=(touch?1:2);repetition++){
      const pair={};
      for(const arm of repetition%2?['baseline','candidate']:['candidate','baseline'])pair[arm]=await visit(arm,{width,height},touch,repetition);
      const a=pair.baseline,b=pair.candidate;
      for(const key of ['controls','vault','bezel'])for(const prop of ['x','y','w','h'])assert(Math.abs(a.after[key][prop]-b.after[key][prop])<=3,'warm settled geometry changed '+width+' '+key+' '+prop);
      compareReadyCount(a.after.status,b.after.status);
      // Existing programme target envelope. Relative medians are logged for
      // independent review; no claim about real-user field measurements.
      assert(b.cls<=0.10,'candidate warm CLS exceeds programme target');
      assert(b.lcp<=2500,'candidate warm LCP exceeds programme target');
    }
    checks.push('http-warm-cache-comparison');
    console.log('EMULATOR_HTTP_CACHE_PASS '+warmRows.length+' prime/warm rows; exact core cache hits verified');
  }finally{
    if(warmBrowser)await warmBrowser.close();
    for(const s of all)if(s.listening)await new Promise(resolve=>s.close(resolve));
  }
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
    compareReadyCount(a.after.status,b.after.status);
    if(!touch){
      if(!baselinePrepaint){
        assert(a.controlsMove>=80,'baseline did not reproduce meaningful control movement');
        assert(b.controlsMove<=Math.max(15,a.controlsMove*.25),'candidate did not substantially reduce control movement');
        assert(b.vaultMove<=Math.max(15,a.vaultMove*.25),'candidate did not substantially reduce vault movement');
      }else{
        assert(a.controlsMove<=15&&a.vaultMove<=15,'shipped prepaint baseline lost stability');
        assert(b.controlsMove<=15&&b.vaultMove<=15,'candidate regressed shipped prepaint geometry');
      }
    }
  }
  for(const kind of ['no-js','module','import','empty'])await failure(kind);
  await lifecycle();
  await verifyPreviousLiveRelease();
  await verifyHttpWarmCache();
}finally{
  fs.writeFileSync(output,JSON.stringify({head,base,methodology:'local exact source, four baseline overrides, same other assets, service workers blocked, COOP/COEP headers, external requests blocked, catalogue request held, paired geometry, resize/stalled-startup/late-response/same-session reload, previous live release targeted verification; separate actual HTTP cache comparison with static max-age, no request routing, service workers blocked, prime/warm resource timing proof; lab not field metrics',rows,warmRows,checks},null,2)+'\n');
  if(browser)await browser.close();
  for(const s of Object.values(servers))if(s.listening)await new Promise(r=>s.close(r));
}
console.log('EMULATOR_PREPAINT_PASS '+rows.length+' rows '+checks.length+' failure/default cases');
