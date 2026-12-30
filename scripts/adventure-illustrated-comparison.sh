#!/usr/bin/env bash
# Compare the two gamebooks on one disposable checkout of the accepted site.
set -euo pipefail
base="$GITHUB_WORKSPACE/accepted"
candidate="$GITHUB_WORKSPACE/edition"
stage="$(mktemp -d)"
reports="$(mktemp -d)"
server=''
cleanup() {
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
measure() {
  local variant=$1 mode report
  for mode in mobile desktop; do
    local flags=()
    if [[ "$mode" == desktop ]]; then flags+=(--preset=desktop); fi
    report="$reports/$variant-$mode.json"
    "$reports/node_modules/.bin/lighthouse" "http://127.0.0.1:8976/$route/" \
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
}
measure accepted
cp "$candidate/$route/index.html" "$stage/$route/"
cp "$candidate/js/ccg-choose-your-own-adventure.js" "$stage/js/"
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
    await phone.goto(page.url(),{waitUntil:'domcontentloaded'});
    await phone.locator('.illustrated-cover.edition-art-ready').waitFor();
    const toggle=phone.locator('[data-ccg-header] [data-ccg-nav-toggle]').first();
    await toggle.tap();
    await phone.locator('[data-ccg-header].ccg-header--nav-open').waitFor();
    await phone.keyboard.press('Escape');
    await phone.locator('[data-ccg-header].ccg-header--nav-open').waitFor({state:'hidden'});
    await phone.locator('[data-action="open"]').tap();
    await phone.locator('.story-page').waitFor();
    console.log('PASS staged touch menu and return to story');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
NODE
test "$bytes" -lt 1000000000
