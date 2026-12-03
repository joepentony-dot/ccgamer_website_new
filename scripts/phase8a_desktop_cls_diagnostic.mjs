#!/usr/bin/env node
// Read-only, live-desktop diagnostic for the actual Search Console route families.
// No public pages, catalogue, account data or styles are modified.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { largestSessionWindow } from './lib/cls-session-window.mjs';

const origin = 'https://www.cheekycommodoregamer.co.uk';
const routes = [
  { label: 'Combat School game', path: '/games/combat-school/' },
  { label: 'Games archive', path: '/games/' },
  { label: 'C64 emulator', path: '/emulator/c64/', modes: ['c64'] },
  { label: 'Emulation guide', path: '/emulation.html' },
  { label: '50 Essential Amiga Games', path: '/retro-specials/50-essential-amiga-games/' },
];
const viewports = [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];
const args = Object.fromEntries(process.argv.slice(2).reduce((items, value, index, all) => {
  if (index % 2 === 0) items.push([value, all[index + 1]]);
  return items;
}, []));
if (!args['--output'] || !args['--screenshots']) {
  throw new Error('Usage: --output FILE --screenshots DIRECTORY');
}
const output = path.resolve(args['--output']);
const screenshots = path.resolve(args['--screenshots']);
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.mkdirSync(screenshots, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
});
const rows = [], probeRows = [];
const alignmentCss=fs.readFileSync(fileURLToPath(new URL('../resources/css/ccg-amiga-mobile-alignment.css',import.meta.url)),'utf8');
const alignmentSha=createHash('sha256').update(alignmentCss).digest('hex');
if(/<\/style\b|@import\b|url\s*\(/i.test(alignmentCss)||!alignmentCss.includes('.ccg-mode-toggle__thumb'))throw Error('Unexpected alignment stylesheet contract');
// Only in an isolated browser response: exercise the real identity module's
// existing-node path with its final markup and stylesheet available from first paint.
function earlyIdentityHtml(html,mode,nonblocking=false,aligned=false) {
  if ((html.match(/<\/header>/gi)||[]).length!==1 ||
      !/<header\b[^>]*data-ccg-header/i.test(html) ||
      !/<\/head>/i.test(html) || html.includes('id="ccgModeIdentityBar"'))
    throw Error('Unexpected header contract');
  const copy=mode==='amiga'?['COMMODORE AMIGA MODE','WORKBENCH','DF0: CCG ARCHIVE','AMIGA DESKTOP ONLINE']:['COMMODORE 64 MODE','READY.','64K RAM SYSTEM','C64 ARCHIVE ONLINE'];
  const bar='<aside id="ccgModeIdentityBar" class="ccg-mode-identity" data-mode="'+mode+'" role="status" aria-live="polite" aria-label="Current Commodore display mode"><div class="ccg-mode-identity__inner"><div class="ccg-mode-identity__name"><span class="ccg-mode-identity__icon" aria-hidden="true"><span class="ccg-mode-identity__c64-mark"><i></i><i></i><i></i><i></i></span><span class="ccg-mode-identity__amiga-mark"><i></i></span></span><span class="ccg-mode-identity__eyebrow">'+copy[0]+'</span><span class="ccg-mode-identity__primary">'+copy[1]+'</span></div><div class="ccg-mode-identity__details"><span class="ccg-mode-identity__secondary">'+copy[2]+'</span><span class="ccg-mode-identity__separator">•</span><span class="ccg-mode-identity__tertiary">'+copy[3]+'</span></div></div></aside>';
  // Reuse any existing literal identity stylesheet rather than introducing a
  // second one. Insert the canonical link before scripts can initiate loading.
  // Preserve the stylesheet's existing cascade position where possible: early
  // discovery is the experiment, not a change to the final stylesheet contents.
  const linkPattern=/<link\b(?=[^>]*\bhref\s*=\s*["'](?:https:\/\/www\.cheekycommodoregamer\.co\.uk)?\/resources\/css\/ccg-mode-identity\.css(?:\?[^"']*)?["'])[^>]*>/gi;
  const existing=html.match(linkPattern)||[];
  if(existing.length>1)throw Error('Existing duplicate identity stylesheet in document');
  if(!/<head\b[^>]*>/i.test(html))throw Error('Missing opening head');
  // Reserve the existing flow dimensions with low-specificity critical rules.
  // The existing module still owns the one full stylesheet and loads it on its
  // normal schedule. No extra blocking fetch.
  if(nonblocking){
    // Keep the served document's existing stylesheet (if any) at its original
    // location, byte-for-byte. The candidate must not add or move a CSS link.
    // The runtime singleton guard still rejects duplicates after hydration.
    const critical='<style data-ccg-identity-probe-reservation>\n'+
      ':where(.ccg-mode-identity){position:relative;min-height:31px;border-bottom:1px solid transparent;pointer-events:none}\n'+
      ':where(.ccg-mode-identity__inner){width:min(100% - clamp(20px,3.6vw,48px),1320px);min-height:31px;margin-inline:auto;display:flex;align-items:center;justify-content:space-between;gap:16px;font-size:.67rem;line-height:1;letter-spacing:.09em;text-transform:uppercase}\n'+
      ':where(.ccg-mode-identity__name,.ccg-mode-identity__details){display:inline-flex;align-items:center;min-width:0}\n'+
      ':where(.ccg-mode-identity__name){gap:9px;font-weight:800}:where(.ccg-mode-identity__details){gap:10px;white-space:nowrap}:where(.ccg-mode-identity__primary){font-weight:900}\n'+
      ':where(.ccg-mode-identity__icon){position:relative;display:inline-grid;place-items:center;flex:0 0 24px;width:24px;height:20px}:where(.ccg-mode-identity__c64-mark,.ccg-mode-identity__amiga-mark){position:absolute;inset:0;display:none}\n'+
      '@media(max-width:760px){:where(.ccg-mode-identity,.ccg-mode-identity__inner){min-height:28px}:where(.ccg-mode-identity__inner){font-size:.61rem;letter-spacing:.065em}:where(.ccg-mode-identity__details){display:none}:where(.ccg-mode-identity__eyebrow){max-width:46vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}}\n'+
      '@media print{:where(.ccg-mode-identity){display:none!important}}</style>';
    const reserved=html.replace(/<head\b[^>]*>/i,tag=>tag+critical).replace(/<\/header>/i,'</header>'+bar);
    return aligned?reserved.replace(/<\/head>/i,'<style data-ccg-alignment-probe>'+alignmentCss+'</style></head>'):reserved;
  }
  const canonical='<link rel="stylesheet" href="/resources/css/ccg-mode-identity.css">';
  const early=html.replace(linkPattern,'').replace(/<head\b[^>]*>/i,tag=>tag+canonical);
  return early.replace(/<\/header>/i,'</header>'+bar);
}
// Fixed synthetic contract check, including fail-closed unexpected markup.
const fixture='<html><head></head><body><header data-ccg-header></header><main></main></body></html>';
for(const mode of ['c64','amiga']){
 const result=earlyIdentityHtml(fixture,mode);
 if(!result.includes('data-mode="'+mode+'"')||!result.includes('</header><aside')||!result.includes('ccg-mode-identity.css'))throw Error('Identity fixture failed');
}
const withLink=fixture.replace('</head>','<script>window.test=1</script><link rel="stylesheet" href="/resources/css/ccg-mode-identity.css"></head>');
const reused=earlyIdentityHtml(withLink,'amiga');
if((reused.match(/href="\/resources\/css\/ccg-mode-identity\.css"/g)||[]).length!==1||reused.indexOf('ccg-mode-identity.css')>reused.indexOf('<script>'))throw Error('Early link reuse fixture failed');
for(const mode of ['c64','amiga']){
  const reserved=earlyIdentityHtml(fixture,mode,true);
  if(!reserved.includes('data-ccg-identity-probe-reservation')||reserved.includes('href="/resources/css/ccg-mode-identity.css"')||!reserved.includes('data-mode="'+mode+'"'))throw Error('Nonblocking fixture failed');
}
const preserved=earlyIdentityHtml(withLink,'amiga',true);
if(!preserved.includes('<script>window.test=1</script><link rel="stylesheet" href="/resources/css/ccg-mode-identity.css">') ||
   (preserved.match(/href="\/resources\/css\/ccg-mode-identity\.css"/g)||[]).length!==1)throw Error('Reservation must preserve existing link order');
let duplicateRejected=false;
try{earlyIdentityHtml(withLink.replace('</head>','<link rel="stylesheet" href="/resources/css/ccg-mode-identity.css"></head>'),'c64',true)}catch{duplicateRejected=true}
if(!duplicateRejected)throw Error('Duplicate source stylesheet must be rejected');
const alignedFixture=earlyIdentityHtml(fixture,'amiga',true,true);
if(!alignedFixture.includes('<style data-ccg-alignment-probe>'+alignmentCss+'</style>')||alignedFixture.includes('href="/resources/css/ccg-mode-identity.css"'))throw Error('Alignment fixture failed');
let rejected=false;try{earlyIdentityHtml('<html></html>','c64')}catch{rejected=true}
if(!rejected)throw Error('Identity fixture must reject missing header');
const rect = (box) => box ? {
  x: box.x, y: box.y, width: box.width, height: box.height,
} : null;
try {
  // Test a small mobile pair first, then retain the full matrix. An invalid
  // probe contract stops further experimental cases, avoiding 24 repeated errors.
  for (const viewport of [{width:390,height:844},...viewports]) {
    const viewportLabel = viewport.width + 'x' + viewport.height;
    for (const route of routes) {
      for (const mode of route.modes || ['c64', 'amiga']) {
        const probeRoute=['/games/','/emulation.html'].includes(route.path);
        const probeViewport=viewport.width===390;
        // Mobile-only targeted three-arm trial, two repetitions per mode/route.
        // Reverse the complete arm order on the second repetition.
        const plans=viewport.width!==390?[{variant:'live',repetition:0}]:[];
        if(probeRoute&&probeViewport&&!probeRows.some(r=>r.error)){
          const order=(routes.indexOf(route)+(mode==='amiga'?1:0))%2
            ?['baseline','reserved-identity','aligned-identity']
            :['aligned-identity','reserved-identity','baseline'];
          for(let repetition=1;repetition<=2;repetition++){
            const arms=repetition===1?order:[...order].reverse();
            plans.push(...arms.map(variant=>({variant,repetition})));
          }
        }
        for(const {variant,repetition} of plans) {
        const probe=variant!=='live';
        const destination=probe?probeRows:rows;
        const context = await browser.newContext({
          viewport,
          deviceScaleFactor: 1,
          serviceWorkers: probe?'block':'allow',
        });
        let intercepted=0, interceptionError=null;
        if(probe) await context.route(origin+route.path,async handler=>{
          if(!handler.request().isNavigationRequest()||handler.request().resourceType()!=='document')return handler.continue();
          try {
            const response=await handler.fetch({maxRedirects:0});
            if(response.status()!==200||!response.headers()['content-type']?.includes('text/html'))throw Error('Unexpected document response');
            const html=await response.text();
            const body=variant==='baseline'?html:earlyIdentityHtml(html,mode,true,variant==='aligned-identity');
            intercepted++;
            await handler.fulfill({response,body});
          }catch(e){interceptionError=String(e);console.error('PROBE_INTERCEPTION_ERROR '+JSON.stringify({route:route.path,mode,variant,repetition,error:interceptionError}));await handler.abort()}
        });
        await context.addInitScript((savedMode) => {
          try { localStorage.setItem('ccg-mode', savedMode); } catch (_) {}
        }, mode);
        await context.addInitScript(() => {
          const describe = (node) => {
            if (!node || node.nodeType !== 1) return null;
            const classes = [...node.classList].slice(0, 4);
            return { tag: node.tagName.toLowerCase(), id: node.id || '',
              classes, selector: node.tagName.toLowerCase() + (node.id ? '#' + node.id : classes.length ? '.' + classes.join('.') : '') };
          };
          const rectangle = (box) => box ? { x: box.x, y: box.y, width: box.width, height: box.height } : null;
          // Read-only attribution: sample at most once per animation frame on
          // relevant mutations, resize notifications and lifecycle events.
          // No writes to the page, no full-tree snapshots or text/account data.
          const targets = {
            header: '[data-ccg-header],header',
            inner: '.ccg-header-inner',
            nav: '#ccg-primary-nav,.ccg-nav',
            more: '.ccg-nav__more',
            identity: '#ccgModeIdentityBar,.ccg-mode-identity',
            main: 'main',
            brand: '.ccg-brand__text',
            thumb: '.ccg-mode-toggle__thumb',
            hero: '.games-hero,.emu-hero-deck',
            bezel: '.ccg-c64-screen-bezel',
            controls: '.ccg-c64-panel--controls',
            vault: '.ccg-c64-panel--vault',
          };
          const timeline = window.__ccgDesktopTimeline = [];
          let raf = 0, previous = '', reasons = new Set(), stopped = false;
          const observed = new Set();
          const capture = () => {
            raf = 0;
            if (stopped || timeline.length >= 160) { stopped = true; return; }
            const boxes = {};
            for (const [key, selector] of Object.entries(targets)) {
              const node = document.querySelector(selector);
              if (!node) { boxes[key] = null; continue; }
              const r = node.getBoundingClientRect();
              boxes[key] = [r.x,r.y,r.width,r.height].map(n=>Math.round(n*100)/100);
              if (!observed.has(node)) { observed.add(node); resize?.observe(node); }
            }
            const state = {
              mode: document.documentElement?.getAttribute('data-mode') || null,
              rootClasses: [...(document.documentElement?.classList || [])].filter(v=>/mode|amiga|c64/i.test(v)),
              bodyClasses: [...(document.body?.classList || [])].filter(v=>/mode|amiga|c64/i.test(v)),
              fonts: document.fonts?.status || null,
              navClasses: [...(document.querySelector(targets.nav)?.classList || [])],
              boxes,
            };
            const signature = JSON.stringify(state);
            const events = [...reasons]; reasons.clear();
            if (signature !== previous || events.some(v=>v !== 'mutation' && v !== 'resize')) {
              timeline.push({ time: performance.now(), events, ...state });
              previous = signature;
            }
          };
          const schedule = reason => {
            if (stopped) return;
            reasons.add(reason);
            if (!raf) raf = requestAnimationFrame(capture);
          };
          const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(()=>schedule('resize')) : null;
          const mutation = new MutationObserver(records => {
            const relevant = records.some(record => {
              const node = record.target;
              if (node === document.documentElement || node === document.body) return true;
              if (node.nodeType !== 1) return false;
              return !!node.closest('[data-ccg-header],header,#ccgModeIdentityBar,.ccg-mode-identity,.ccg-c64-screen-bezel,.ccg-c64-panel--controls,.ccg-c64-panel--vault');
            });
            if (relevant) schedule('mutation');
          });
          mutation.observe(document, {subtree:true,childList:true,attributes:true,attributeFilter:['class','style','hidden','data-mode','data-ccg-mode','aria-expanded']});
          for (const type of ['DOMContentLoaded','ccg:navigation-ready','ccg:navigation-fitted','ccg:mode-changed']) {
            document.addEventListener(type,()=>schedule(type),{passive:true});
          }
          window.addEventListener('load',()=>schedule('load'),{once:true,passive:true});
          document.fonts?.ready?.then(()=>schedule('fonts-ready')).catch(()=>{});
          schedule('init');
          setTimeout(()=>{stopped=true;mutation.disconnect();resize?.disconnect();if(raf)cancelAnimationFrame(raf)},15000);
          window.__ccgProbeLcp=null;
          try{new PerformanceObserver(list=>{for(const entry of list.getEntries())window.__ccgProbeLcp=entry.startTime}).observe({type:'largest-contentful-paint',buffered:true})}catch{}
          window.__ccgDesktopShifts = [];
          window.__ccgDesktopObserverError = null;
          try {
            new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                window.__ccgDesktopShifts.push({
                  startTime: entry.startTime, value: entry.value,
                  hadRecentInput: entry.hadRecentInput,
                  sources: (entry.sources || []).map((source) => ({
                    node: describe(source.node),
                    previousRect: rectangle(source.previousRect),
                    currentRect: rectangle(source.currentRect),
                  })),
                });
              }
            }).observe({ type: 'layout-shift', buffered: true });
          } catch (error) { window.__ccgDesktopObserverError = String(error.message || error); }
        });
        const page = await context.newPage();
        let documentNavigationCount = 0;
        page.on('framenavigated', (frame) => {
          if (frame === page.mainFrame()) documentNavigationCount += 1;
        });
        const failedRequests = [];
        page.on('requestfailed', (request) => {
          if (failedRequests.length < 20) failedRequests.push({
            url: request.url(), failure: request.failure()?.errorText || '',
          });
        });
        for (const pass of ['cold', 'warm']) {
          const start = Date.now();
          const navigationCountBefore = documentNavigationCount;
          try {
            failedRequests.length = 0;
            const interceptedBefore=intercepted;interceptionError=null;
            const response = await page.goto(origin + route.path, {
              waitUntil: 'domcontentloaded', timeout: 90000,
            });
            if (!response || response.status() >= 400) {
              throw new Error('Document HTTP status ' + (response?.status() ?? 'unknown'));
            }
            await page.waitForLoadState('load', { timeout: 30000 }).catch(() => {});
            await page.waitForTimeout(6000);
            const navigationCount = documentNavigationCount - navigationCountBefore;
            const bootstrapReloadDetected = route.path === '/emulator/c64/' &&
              pass === 'cold' && navigationCount > 1;
            const evidence = await page.evaluate(() => ({
              timeline: window.__ccgDesktopTimeline || [],
              lcp:window.__ccgProbeLcp,
              identity:(()=>{
                const nodes=document.querySelectorAll('#ccgModeIdentityBar'),node=nodes[0],r=node?.getBoundingClientRect();
                return {count:nodes.length,mode:node?.dataset.mode||null,reservationStyles:document.querySelectorAll('style[data-ccg-identity-probe-reservation]').length,
                  alignmentStyles:document.querySelectorAll('style[data-ccg-alignment-probe]').length,
                  text:node?.textContent?.replace(/\s+/g,' ').trim()||null,
                  height:r?.height??null,y:r?.y??null,
                  cssLinks:[...document.querySelectorAll('link[rel="stylesheet"]')].filter(l=>new URL(l.href,location.href).pathname==='/resources/css/ccg-mode-identity.css').length,
                  linkDetails:[...document.querySelectorAll('link')].filter(l=>l.href&&new URL(l.href,location.href).pathname==='/resources/css/ccg-mode-identity.css').map(l=>({href:l.getAttribute('href'),rel:l.rel,outer:l.outerHTML}))};
              })(),
              shifts: window.__ccgDesktopShifts || [],
              observerError: window.__ccgDesktopObserverError,
              fonts: document.fonts?.status || 'unavailable',
              main: (() => {
                const node = document.querySelector('main');
                const r = node?.getBoundingClientRect();
                return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
              })(),
              header: (() => {
                const node = document.querySelector('header');
                const r = node?.getBoundingClientRect();
                return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
              })(),
              stylesheets: [...document.styleSheets].map((sheet) => sheet.href).filter(Boolean),
            }));
            if (evidence.observerError) throw new Error(evidence.observerError);
            if(probe&&(interceptionError||intercepted!==interceptedBefore+1||evidence.identity.count!==1||evidence.identity.mode!==mode||evidence.identity.cssLinks!==1||evidence.identity.reservationStyles!==(variant==='baseline'?0:1)||evidence.identity.alignmentStyles!==(variant==='aligned-identity'?1:0)||!evidence.identity.height||!evidence.main))
              throw Error('Probe contract failed '+JSON.stringify({interceptionError,intercepted,interceptedBefore,identity:evidence.identity}));
            const relevant = evidence.shifts.filter((entry) => !entry.hadRecentInput);
            const cls = largestSessionWindow(relevant);
            const highest = [...relevant].sort((left, right) => right.value - left.value).slice(0, 10);
            const filename = viewportLabel + '-' + route.path.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') + '-' + mode + '-' + pass + (probe?'-'+variant+'-r'+repetition:'') + '.png';
            await page.screenshot({ path: path.join(screenshots, filename), fullPage: false });
            destination.push({
              url: origin + route.path, label: route.label, mode, pass, variant,repetition,lcp_ms:evidence.lcp,identity:evidence.identity,
              measurement_label: bootstrapReloadDetected ? 'cold-post-bootstrap' : pass,
              bootstrap_reload_detected: bootstrapReloadDetected,
              document_navigations: navigationCount,
              status: response.status(), viewport: viewportLabel,
              cls_largest_session_window: cls,
              lifetime_shift_sum: relevant.reduce((sum, entry) => sum + entry.value, 0),
              largest_shifts: highest, all_shifts: relevant,
              layout_timeline: evidence.timeline,
              elapsed_ms: Date.now() - start,
              fonts: evidence.fonts, main: evidence.main, header: evidence.header,
              stylesheets: evidence.stylesheets, request_failures: [...failedRequests],
              screenshot: filename,
            });
            console.log(JSON.stringify({
              route: route.path, viewport: viewportLabel, mode, pass, variant,repetition,lcp_ms:evidence.lcp,identity:evidence.identity,
              measurement: bootstrapReloadDetected ? 'cold-post-bootstrap' : pass,
              cls, largest_shifts: highest.slice(0, 3),
              layout_timeline: evidence.timeline.slice(0, 40),
            }));
          } catch (error) {
            const failure=interceptionError?String(error.message||error)+'; interception: '+interceptionError:String(error.message||error);
            destination.push({ url: origin + route.path, label: route.label, mode, pass, variant,repetition,viewport: viewportLabel,
              measurement_label: (route.path === '/emulator/c64/' && pass === 'cold') ? 'cold-post-bootstrap-unknown' : pass,
              document_navigations: documentNavigationCount - navigationCountBefore,
              error: failure, elapsed_ms: Date.now() - start,
              request_failures: [...failedRequests] });
            console.error(viewportLabel + ' ' + route.label + ' ' + mode + ' ' + pass + ': ' + failure);
          }
        }
        await context.close();
        }
      }
    }
  }
} finally {
  await browser.close();
}
const payload = {
  generated_at: new Date().toISOString(),
  commit_sha: process.env.CCG_CHECKED_OUT_SHA || null,
  workflow_event_sha: process.env.GITHUB_SHA || null,
  methodology: 'Live canonical routes, real Chromium at three desktop viewport sizes, 6s after load, fresh context then warm repeat, saved C64/Amiga modes. CLS is the largest 1s-gap/5s session window. Includes bounded timestamped geometry and lifecycle events for attribution; instrumentation may alter timings. Lab only; not Search Console field data.',
  routes, viewports, rows,
  identity_probe: {
    methodology:'Both arms intercept identical URL contracts with service workers blocked and HTTP cache disabled by routing. Cold/warm labels mean first/repeat context navigation only. Candidate reserves flow with inline low-specificity geometry; existing served CSS links and original module loading schedule are preserved. Three-arm mobile-only trial: baseline, identity reservation, reservation plus exact checked-out mobile alignment CSS inline. Arm order reversed on repetition two. Full stylesheet still loads normally; early alignment is diagnostic only. Candidate modifies returned HTML only. No production change.',
    alignment_css_sha256:alignmentSha,
    rows:probeRows,
    pairs:probeRows.filter(r=>r.variant==='baseline').flatMap(b=>['reserved-identity','aligned-identity'].map(variant=>{
      const c=probeRows.find(r=>r.variant===variant&&r.url===b.url&&r.viewport===b.viewport&&r.mode===b.mode&&r.pass===b.pass&&r.repetition===b.repetition);
      const valid=Number.isFinite(b.cls_largest_session_window)&&Number.isFinite(c?.cls_largest_session_window);
      return {url:b.url,viewport:b.viewport,mode:b.mode,pass:b.pass,repetition:b.repetition,variant,valid,
        baseline_cls:b.cls_largest_session_window,candidate_cls:c?.cls_largest_session_window,
        delta_cls:valid?c.cls_largest_session_window-b.cls_largest_session_window:null,
        baseline_lcp:b.lcp_ms,candidate_lcp:c?.lcp_ms,
        final_geometry_match:valid&&Math.abs(b.main.y-c.main.y)<=2&&Math.abs(b.identity.y-c.identity.y)<=2&&Math.abs(b.identity.height-c.identity.height)<=2&&b.identity.text===c.identity.text};
    }))
  },
};
console.log('IDENTITY_PROBE_PAIRS '+JSON.stringify(payload.identity_probe.pairs));
fs.writeFileSync(output, JSON.stringify(payload, null, 2) + '\n');
const successes = rows.filter((row) => Number.isFinite(row.cls_largest_session_window));
console.log(JSON.stringify({ cases: rows.length, success: successes.length,
  errors: rows.filter((row) => row.error).length,
  highest_cls: successes.length ? Math.max(...successes.map((row) => row.cls_largest_session_window)) : null,
  output }, null, 2));
if (successes.length !== rows.length || rows.length!==54 || probeRows.length!==48 || payload.identity_probe.pairs.length!==32 || payload.identity_probe.pairs.some(p=>!p.valid)) process.exitCode = 1;
