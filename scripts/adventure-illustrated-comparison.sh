#!/usr/bin/env bash
# Compare the two gamebooks on one disposable checkout of the accepted site.
set -euo pipefail
base="$GITHUB_WORKSPACE/accepted"
candidate="$GITHUB_WORKSPACE/edition"
stage="$(mktemp -d)"
reports="$(mktemp -d)"
server=''
compressed=''
cleanup() {
  if [[ -n "$compressed" ]]; then kill "$compressed" 2>/dev/null || true; fi
  if [[ -n "$server" ]]; then kill "$server" 2>/dev/null || true; fi
  rm -rf -- "$stage" "$reports"
}
trap cleanup EXIT
cd "$base"
# Take the current staging exclusions from the accepted Pages definition as data.
mapfile -t excludes < <(sed -n "/Stage public website only/,/Build and validate canonical game/s/^ *--exclude='\([^']*\)'.*/--exclude=\1/p" .github/workflows/deploy-github-pages-omega-stable.yml)
test "${#excludes[@]}" -ge 20
rsync -a --prune-empty-dirs "${excludes[@]}" ./ "$stage/"
test ! -e "$stage/.git"
rsync -a --delete "$stage/arcade/lost-sizzler/" "$stage/arcade/c64-dungeon-carnage/"
node scripts/normalize-public-header-shell.js --root "$stage"
route=choose-your-own-adventure
test -f "$stage/$route/index.html"
grep -q 'data-ccg-header' "$stage/$route/index.html"
printf 'Baseline staged estimate %s bytes\n' "$(du -sb "$stage"|cut -f1)"
npm install --prefix "$reports" --ignore-scripts --no-audit --no-fund lighthouse@13.5.0 playwright-core@1.55.0
python3 -m http.server 8976 --bind 127.0.0.1 --directory "$stage" >"$reports/server.log" 2>&1 &
server=$!
curl --retry 4 --retry-connrefused -fsS "http://127.0.0.1:8976/$route/" >/dev/null
# Keep the existing uncompressed control. This local-only proxy simulates
# compressed text delivery without changing any staged file or binary image.
node - >"$reports/compressed.log" 2>&1 <<'NODE' &
const http=require('node:http');
const {gzipSync}=require('node:zlib');
http.createServer((req,res)=>{
  if(req.method!=='GET'||!req.url.startsWith('/')||req.url.startsWith('//'))return res.writeHead(400).end();
  const headers={...req.headers,host:'127.0.0.1:8976'};
  const upstream=http.get({host:'127.0.0.1',port:8976,path:req.url,headers},r=>{
    const out={...r.headers};
    const text=/^(text\/|application\/(javascript|json|xml|manifest\+json)|image\/svg\+xml)/i.test(out['content-type']||'');
    if(r.statusCode!==200||!text||!(/\bgzip\b/.test(headers['accept-encoding']||''))){
      res.writeHead(r.statusCode,out);
      return r.pipe(res);
    }
    const chunks=[];
    r.on('data',chunk=>chunks.push(chunk));
    r.on('end',()=>{
      const body=gzipSync(Buffer.concat(chunks));
      res.writeHead(200,{...out,'content-encoding':'gzip','content-length':body.length,vary:'Accept-Encoding'});
      res.end(body);
    });
  });
  upstream.on('error',()=>res.writeHead(502).end());
}).listen(8977,'127.0.0.1');
NODE
compressed=$!
verify_text() {
  curl --retry 4 --retry-connrefused -fsS --compressed -H 'Accept-Encoding: gzip' \
    -D "$reports/encoding" "http://127.0.0.1:8977/$route/" | cmp - "$stage/$route/index.html"
  grep -qi '^content-encoding: gzip' "$reports/encoding"
}
# Observe the public document's transport only. Never record response cookies or body.
if [[ "${MOBILE_SAMPLES:-1}" == 3 ]]; then
if curl -q -fsS --max-time 15 -H 'Accept-Encoding: gzip' -D "$reports/headers" -o /dev/null \
  "https://www.cheekycommodoregamer.co.uk/$route/"; then
  awk 'tolower($1) ~ /^(http\/[0-9.]+|content-encoding:|content-length:|content-type:)$/ {print "TRANSPORT", $1,$2}' "$reports/headers"
else
  echo 'Public transport unavailable. Gzip results are simulations only.'
fi
fi
measure() {
  local variant=$1 mode report port sample samples
  verify_text
  for mode in mobile desktop gzip-mobile; do
    port=8976
    if [[ "$mode" == gzip-mobile ]]; then port=8977; fi
    local flags=()
    if [[ "$mode" == desktop ]]; then flags+=(--preset=desktop); fi
    # Only the two disputed mobile profiles need a median for this comparison.
    samples=1
    if [[ "$mode" != desktop && "${MOBILE_SAMPLES:-1}" == 3 ]]; then samples=3; fi
    for ((sample=1;sample<=samples;sample++)); do
    report="$reports/$variant-$mode-$sample.json"
    "$reports/node_modules/.bin/lighthouse" "http://127.0.0.1:$port/$route/" \
      --only-categories=performance,seo,accessibility,best-practices --chrome-flags="--headless --disable-gpu" \
      --output=json --output-path="$report" --quiet "${flags[@]}"
    node - "$variant" "$mode" "$report" <<'NODE'
const [variant,mode,path]=process.argv.slice(2);
const {categories:c,audits:a,runtimeError,finalDisplayedUrl}=require(path);
if(runtimeError||!finalDisplayedUrl.endsWith('/choose-your-own-adventure/'))throw Error('invalid route');
const metrics=Object.fromEntries(['largest-contentful-paint','total-blocking-time','cumulative-layout-shift','total-byte-weight']
  .map(key=>[key,a[key].numericValue]));
const images=a['network-requests'].details.items.filter(i=>i.url.includes('/images/adventure/'));
console.log('RESULT',variant,mode,JSON.stringify(Object.fromEntries(Object.entries(c).map(([key,v])=>[key,Math.round(v.score*100)]))),
  JSON.stringify(metrics),images.map(i=>[new URL(i.url).pathname,i.statusCode]));
const assets=a['network-requests'].details.items;
const cues=assets.filter(i=>/\/(?:c64_speech_stayawhile|lemmings-lets-go)\.mp3$/.test(new URL(i.url).pathname));
console.log('MODE AUDIO',variant,mode,JSON.stringify({count:cues.length,bytes:cues.reduce((n,i)=>n+(i.transferSize||0),0)}));
if(variant==='edition'&&mode!=='desktop'&&cues.length)throw Error('unexpected mobile mode audio before interaction');
const styles=assets.filter(i=>i.resourceType==='Stylesheet');
const rows=a['render-blocking-insight']?.details?.items||[];
const blocking=rows.flatMap(row=>Array.isArray(row.items)?row.items:[row]).filter(row=>row.url);
const sum=(list,key)=>list.reduce((n,i)=>n+(i[key]||0),0);
console.log('STYLES',variant,mode,JSON.stringify({
  requests:styles.length,transfer:sum(styles,'transferSize'),decoded:sum(styles,'resourceSize'),
  orbitron:styles.filter(i=>i.url.includes('css2?family=Orbitron')).length,
  blocking:blocking.length||null,top:blocking.slice(0,6).map(i=>[String(i.url||'').split('?')[0].slice(-70),i.totalBytes,i.wastedMs])
}));
console.log('DISCOVERY',variant,mode,JSON.stringify(assets.filter(i=>/ccg-master\.css|cover(-\d+)?\.webp|css2\?family=Orbitron|ccg-choose-your-own-adventure\.js/.test(i.url)).map(i=>{
  const u=new URL(i.url);
  return [u.pathname,u.searchParams.has('ccg-release-check')?'update':'page',i.resourceType,i.priority,Math.round(i.networkRequestTime),Math.round(i.networkEndTime)];
})));
console.log('PAINT',variant,mode,Math.round(a['first-contentful-paint'].numericValue),JSON.stringify(a['lcp-breakdown-insight']?.details?.items?.[0]?.items));
console.log('LCP element',a['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node?.selector,
  a['lcp-breakdown-insight']?.details?.items?.find(i=>i.type==='node')?.selector);
console.log('Shift sources',JSON.stringify(a['layout-shifts']?.details?.items?.slice(0,3).map(i=>[i.node?.selector,i.score])));
console.log('Heavy assets',JSON.stringify(a['network-requests'].details.items.sort((a,b)=>b.transferSize-a.transferSize).slice(0,6)
  .map(i=>[new URL(i.url).pathname.slice(0,95),i.transferSize])));
console.log('A11Y',Object.keys(a).filter(k=>c.accessibility.auditRefs.some(r=>r.id===k&&r.weight>0)&&a[k].score===0));
if(variant==='edition' && (images.length!==1 || images[0].statusCode!==200 || !images[0].url.includes('/cover')))throw Error('cover loading contract');
NODE
    done
    node - "$variant" "$mode" "$reports" "$samples" <<'NODE'
const [variant,mode,folder,n]=process.argv.slice(2);
const reports=Array.from({length:Number(n)},(_,i)=>require([folder,variant+'-'+mode+'-'+(i+1)+'.json'].join('/')));
function median(read){
  const values=reports.map(read).sort((a,b)=>a-b);
  if(!values.every(Number.isFinite))throw Error('Incomplete sample');
  return values[Math.floor(values.length/2)];
}
const summary={n:reports.length,score:median(r=>Math.round(r.categories.performance.score*100))};
for(const key of ['first-contentful-paint','largest-contentful-paint','cumulative-layout-shift','total-blocking-time']){
  summary[key]=+median(r=>r.audits[key].numericValue).toFixed(3);
}
console.log('PROFILE',variant,mode,JSON.stringify(summary));
NODE
  done
}
measure accepted
cp "$candidate/$route/index.html" "$stage/$route/"
cp "$candidate/js/ccg-choose-your-own-adventure.js" "$stage/js/"
cp "$candidate/js/ccg-mode-engine.js" "$stage/js/"
cp "$candidate/resources/css/ccg-choose-your-own-adventure.css" "$stage/resources/css/"
rsync -a "$candidate/resources/images/adventure/" "$stage/resources/images/adventure/"
node scripts/normalize-public-header-shell.js --root "$stage"
grep -q 'data-ccg-header' "$stage/$route/index.html"
bytes="$(du -sb "$stage"|cut -f1)"
printf 'Candidate staged estimate %s bytes, headroom %s bytes before SEO, analytics and final packaging\n' "$bytes" "$((1000000000-bytes))"
measure edition
# Diagnose movement using Chrome's actual before/after rectangles. Never record account data.
NODE_PATH="$reports/node_modules" CHROME_PATH="$(command -v google-chrome)" node <<'NODE'
const {chromium}=require('playwright-core');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const page=await browser.newPage({viewport:{width:1350,height:940}});
    await page.addInitScript(()=>{
      const box=el=>{const r=el?.getBoundingClientRect();return r && [r.x,r.y,r.width,r.height].map(Math.round)};
      window.geometry=[];
      let prev='';
      function frame(){
        const layout=[scrollY,...['[data-ccg-header]','#app','.mast','main.cover','.cover-visual','.cover-content'].map(s=>box(document.querySelector(s)))];
        if(JSON.stringify(layout)!==prev && window.geometry.length<15){
          prev=JSON.stringify(layout);
          window.geometry.push([Math.round(performance.now()),...layout]);
        }
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    await page.goto('http://127.0.0.1:8976/choose-your-own-adventure/',{waitUntil:'domcontentloaded'});
    await page.locator('.illustrated-cover.edition-art-ready').waitFor();
    await page.waitForLoadState('networkidle',{timeout:12000}).catch(()=>{});
    console.log('GEOMETRY ms, scroll, header, app, mast, cover, visual, copy',await page.evaluate(()=>JSON.stringify(window.geometry)));
    const assert=require('node:assert/strict');
    assert.equal(await page.locator('nav[data-ccg-engagement-breadcrumbs]').count(),1);
    assert.equal(await page.locator('main.cover nav[data-ccg-engagement-breadcrumbs]').count(),0);
    const art=await page.locator('.illustrated-cover').boundingBox(), copy=await page.locator('.cover-content').boundingBox();
    assert.ok(art.x+art.width<=copy.x+1 && Math.abs(art.y-copy.y)<1,'shared shell split cover across two rows');
    console.log('PASS staged header, single breadcrumb and side-by-side cover');
    const photos=await page.evaluate(()=>Object.entries(PHOTOS).map(([key,p])=>[key,p.src]));
    assert.equal(photos.length,11);
    for(const [key,src] of photos){
      const u=new URL(src);
      assert.ok(u.protocol==='https:' && ['thumb.wikimedia.org','upload.wikimedia.org'].includes(u.hostname));
      // Validate the inventory every run, probe remote photos only after source changes.
      if(process.env.CHECK_ARCHIVE!=='1')continue;
      const result=await page.evaluate(async src=>{
        const img=new Image();
        img.referrerPolicy='no-referrer';
        img.src=src;
        return Promise.race([img.decode().then(()=>[img.naturalWidth,img.naturalHeight],()=>null),new Promise(r=>setTimeout(()=>r(null),6000))]);
      },src);
      console.log('ARCHIVE',key,result||'unavailable');
    }
    const phone=await browser.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:2.625,viewport:{width:390,height:844}});
    phone.setDefaultTimeout(12000);
    const requested=[];
    const cueNames=['lemmings-lets-go.mp3','c64_speech_stayawhile.mp3'];
    phone.on('request',request=>{
      const name=new URL(request.url()).pathname.split('/').pop();
      if(cueNames.includes(name))requested.push(name);
    });
    // Observe the browser's real playing event. Keep the media methods intact.
    await phone.addInitScript(()=>{
      window.playedCues=[];
      window.Audio=new Proxy(window.Audio,{
        construct(Audio,args){
          const element=Reflect.construct(Audio,args);
          element.addEventListener('playing',()=>{
            window.playedCues.push(new URL(element.currentSrc).pathname.split('/').pop());
          });
          return element;
        }
      });
    });
    await phone.goto(page.url(),{waitUntil:'domcontentloaded'});
    await phone.locator('.illustrated-cover.edition-art-ready').waitFor();
    await phone.waitForFunction(()=>performance.getEntriesByName('first-contentful-paint').length>0);
    assert.equal(await phone.locator('.edition-cover-art').getAttribute('loading'),'eager',
      'the shared image loader must leave the cover eager');
    const timing=await phone.evaluate(()=>{
      const fcp=performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
      const started=performance.getEntriesByType('resource');
      const styles=started.filter(e=>/\.css$|\/css2$/.test(new URL(e.name).pathname)&&e.initiatorType!=='fetch');
      const blocking=styles.filter(e=>e.renderBlockingStatus==='blocking');
      const late=blocking.sort((a,b)=>b.responseEnd-a.responseEnd).map(e=>[
        new URL(e.name).pathname.split('/').pop(),Math.round(e.startTime),Math.round(e.responseEnd),e.transferSize
      ]);
      return {firstPaint:Math.round(fcp),styles:styles.length,blocking:late.length,latest:late.slice(0,8)};
    });
    console.log('PHONE timing ms and bytes',JSON.stringify(timing));
    const toggle=phone.locator('[data-ccg-header] [data-ccg-nav-toggle]').first();
    await toggle.tap();
    await phone.locator('[data-ccg-header].ccg-header--nav-open').waitFor();
    await phone.keyboard.press('Escape');
    await phone.locator('[data-ccg-header].ccg-header--nav-open').waitFor({state:'hidden'});
    await phone.locator('[data-action="open"]').tap();
    await phone.locator('.story-page').waitFor();
    console.log('PASS staged touch menu and return to story');
    assert.deepEqual(requested,[],'no optional mode audio while opening the book');
    const saved=()=>phone.evaluate(()=>['ccg-gamebook-c64-1983-v2','ccg-gamebook-c64-endings-v2'].map(key=>localStorage.getItem(key)));
    const before=await saved();
    const modeButton=phone.locator('[data-ccg-mode-toggle]').first();
    await phone.waitForFunction(()=>window.CCGModeEngine?.ready);
    for(const [i,mode] of ['amiga','c64'].entries()){
      // Some mobile layouts put the control in a closed drawer. Activate
      // the real handler on the staged control without altering the drawer.
      await modeButton.evaluate(button=>button.click());
      await phone.waitForFunction(name=>window.playedCues.includes(name),cueNames[i]);
      assert.equal(await modeButton.getAttribute('data-ccg-active-mode'),mode);
      assert.deepEqual([...new Set(requested)],cueNames.slice(0,i+1));
      assert.deepEqual(await saved(),before);
    }
    console.log('PASS both mode cues played on demand and story saves unchanged');
    // A separate cold phone context keeps trace overhead out of Lighthouse
    // and the touch tests. Log only timings and fixed labels, never raw traces.
    const cold=await browser.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:1.75,viewport:{width:412,height:823}});
    const cdp=await cold.context().newCDPSession(cold);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
    const events=[];
    cdp.on('Tracing.dataCollected',({value})=>{
      for(const {name,ts,dur=0,args} of value){
        const data=args?.data||{};
        const url=String(data.url||'').split('?')[0];
        const tag=url.endsWith('/ccg-global.js')?'site':url.endsWith('/ccg-choose-your-own-adventure.js')?'book':
          /\/adventure\/cover(-\d+)?\.webp$/.test(url)?'cover':url.endsWith('/choose-your-own-adventure/')?'inline':'other';
        if(name==='book-clock'||name==='firstContentfulPaint'||name==='largestContentfulPaint::Candidate'||
           (name==='PaintImage'&&tag==='cover')||/Decode Image|ImageDecodeTask|DecodeImage/.test(name)||
           (['Layout','UpdateLayoutTree','EvaluateScript','ParseHTML','RunTask'].includes(name)&&dur>=8000))
          events.push({name,ts,dur,tag});
      }
    });
    await cold.addInitScript(()=>{
      window.bookClock=performance.mark('book-clock').startTime;
      window.bookEvents=[];
      // Keep only numbers and fixed categories, never script URLs or trace data.
      window.bookFrames=[];
      if(PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')){
        new PerformanceObserver(list=>{
          for(const frame of list.getEntries()){
            if(window.bookFrames.length>=40)break;
            const work=frame.scripts.map(s=>{
              const url=(s.sourceURL||'').split('?')[0];
              const tag=url.endsWith('/ccg-global.js')?'site':url.endsWith('/ccg-choose-your-own-adventure.js')?'book':
                url.endsWith('/choose-your-own-adventure/')?'inline':'other';
              return [tag,Math.round(s.duration),Math.round(s.forcedStyleAndLayoutDuration||0)];
            }).sort((a,b)=>b[1]-a[1]);
            window.bookFrames.push([Math.round(frame.startTime),Math.round(frame.duration),
              Math.round(frame.blockingDuration),work.slice(0,5)]);
          }
        }).observe({type:'long-animation-frame',buffered:true});
      }
      new PerformanceObserver(list=>{
        for(const e of list.getEntries())window.bookEvents.push([
          e.element?.matches('.edition-cover-art')?'portrait':'other',e.loadTime,e.renderTime,e.size
        ]);
      }).observe({type:'largest-contentful-paint',buffered:true});
      document.addEventListener('load',e=>{
        if(e.target?.matches?.('.edition-cover-art'))window.portraitLoaded=performance.now();
      },true);
    });
    await cdp.send('Tracing.start',{categories:'devtools.timeline,disabled-by-default-devtools.timeline,blink.user_timing,loading,blink,cc,disabled-by-default-devtools.timeline.frame',transferMode:'ReportEvents'});
    await cold.goto('http://127.0.0.1:8977/choose-your-own-adventure/',{waitUntil:'domcontentloaded'});
    await cold.locator('.illustrated-cover.edition-art-ready').waitFor();
    await cold.waitForFunction(()=>window.bookEvents.some(e=>e[0]==='portrait'),null,{timeout:3500}).catch(()=>{});
    await cold.waitForLoadState('load');
    await cold.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const clock=await cold.evaluate(()=>{
      const loaded=performance.getEntriesByType('resource');
      const cover=loaded.filter(e=>e.name===document.querySelector('.edition-cover-art').currentSrc);
      const css=loaded.filter(e=>e.renderBlockingStatus==='blocking'&&/\.css$|\/css2$/.test(new URL(e.name).pathname));
      return {mark:window.bookClock,requests:cover.length,download:cover[0]?.responseEnd,
        cssEnd:Math.max(0,...css.map(e=>e.responseEnd)),load:window.portraitLoaded,
        domReady:performance.getEntriesByType('navigation')[0].domContentLoadedEventStart,
        firstPaint:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
        frames:window.bookFrames,candidates:window.bookEvents};
    });
    const complete=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
    await cdp.send('Tracing.end');
    await complete;
    await cold.close();
    assert.equal(clock.requests,1,'cold phone should fetch one matching portrait');
    const {frames,...timings}=clock;
    console.log('COVER cold gzip 4x CPU, local network, ms',JSON.stringify(timings));
    const slow=frames.filter(([start,ms])=>start+ms>clock.firstPaint)
      .sort((a,b)=>b[2]-a[2]).slice(0,6);
    console.log('PHONE long frames crossing or after first paint [start,ms,blocking,script/source ms/forced layout ms]',JSON.stringify(slow));
    const origin=events.find(e=>e.name==='book-clock');
    const paint=clock.candidates.find(e=>e[0]==='portrait')?.[2];
    if(origin&&paint){
      const rows=events.map(e=>[Math.round((e.ts-origin.ts)/1000+clock.mark),e.name,Math.round(e.dur/1000),e.tag])
        .filter(([start,name,duration])=>start<=paint+10&&start+duration>=clock.download-10&&
          (name!=='RunTask'||duration>=50))
        .sort((a,b)=>a[0]-b[0]);
      console.log('COVER before paint [start ms, event, duration ms, source]',JSON.stringify(rows.slice(0,55)));
      const after=events.map(e=>[Math.round((e.ts-origin.ts)/1000+clock.mark),e.name,Math.round(e.dur/1000),e.tag])
        .filter(([start,name,duration])=>start+duration>clock.firstPaint&&
          (name==='RunTask'?duration>=50:['EvaluateScript','Layout','UpdateLayoutTree'].includes(name)))
        .sort((a,b)=>a[0]-b[0]);
      console.log('PHONE after first paint [start ms, event, duration ms, source]',JSON.stringify(after.slice(0,35)));
      // Decode events without an image URL cannot be attributed to the cover.
    }else console.log('COVER trace unavailable, no matching mark or portrait candidate');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
NODE
test "$bytes" -lt 1000000000
