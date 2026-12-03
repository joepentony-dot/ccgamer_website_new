#!/usr/bin/env node
// Read-only, live-desktop diagnostic for the actual Search Console route families.
// No public pages, catalogue, account data or styles are modified.
import fs from 'node:fs';
import path from 'node:path';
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
// Isolate the saved-mode hydration mismatch: use the real stored mode,
// not a forced attribute or another identity-strip/stylesheet experiment.
// Insert immediately after the existing opening body, before header parsing.
// The existing deferred mode engine still owns all interactive mode changes.
const earlyModeScript="(function(){try{var m=localStorage.getItem('ccg-mode');if(m!=='c64'&&m!=='amiga')return;var r=document.documentElement,b=document.body;if(!b||r.getAttribute('data-ccg-mode')!==m||r.getAttribute('data-mode')!==m)return;b.setAttribute('data-ccg-mode',m);b.setAttribute('data-mode',m);}catch(e){}})();";
function earlyModeHtml(html) {
  const bodies=html.match(/<body\b[^>]*>/gi)||[];
  if(bodies.length!==1||!/<header\b[^>]*data-ccg-header/i.test(html)||html.includes('data-ccg-saved-mode-probe'))throw Error('Unexpected saved-mode document contract');
  if(!/\bdata-ccg-mode=["']c64["']/i.test(bodies[0])||!/\bdata-mode=["']c64["']/i.test(bodies[0]))throw Error('Unexpected original body mode');
  return html.replace(bodies[0],tag=>tag+'<script data-ccg-saved-mode-probe>'+earlyModeScript+'</script>');
}
const fixture='<html><head></head><body data-ccg-mode="c64" data-mode="c64"><header data-ccg-header></header></body></html>';
const patched=earlyModeHtml(fixture);
if(patched.replace('<script data-ccg-saved-mode-probe>'+earlyModeScript+'</script>','')!==fixture)throw Error('Probe altered original HTML');
for(const invalid of [patched,fixture.replace('data-ccg-mode="c64"','data-ccg-mode="amiga"'),'<html><body></body></html>']){
  let refused=false;try{earlyModeHtml(invalid)}catch{refused=true}if(!refused)throw Error('Expected malformed probe refusal');
}
for(const mode of ['c64','amiga',null,'invalid']){
  for(const mismatch of [false,true]){
    const root={getAttribute:()=>mismatch?'c64-invalid':mode};
    const attrs={'data-mode':'c64','data-ccg-mode':'c64'};
    const body={setAttribute:(k,v)=>{attrs[k]=v}};
    new Function('localStorage','document',earlyModeScript)({getItem:()=>mode},{documentElement:root,body});
    const expected=(!mismatch&&mode==='amiga')?'amiga':'c64';
    if(attrs['data-mode']!==expected||attrs['data-ccg-mode']!==expected)throw Error('Saved-mode fixture failed');
  }
}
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
        const probeViewport=[390,1280].includes(viewport.width);
        // Two-arm mobile/desktop saved-mode comparison, repeated in reverse order.
        // Reverse the complete arm order on the second repetition.
        const plans=viewport.width!==390?[{variant:'live',repetition:0}]:[];
        if(probeRoute&&probeViewport&&!probeRows.some(r=>r.error)){
          const order=(routes.indexOf(route)+(mode==='amiga'?1:0))%2
            ?['baseline','early-saved-mode']
            :['early-saved-mode','baseline'];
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
            const body=variant==='baseline'?html:earlyModeHtml(html);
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
              bodyMode:document.body?.getAttribute('data-mode')||null,
              bodyCcgMode:document.body?.getAttribute('data-ccg-mode')||null,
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
                return {count:nodes.length,mode:node?.dataset.mode||null,probeScripts:document.querySelectorAll('script[data-ccg-saved-mode-probe]').length,
                  rootMode:document.documentElement.getAttribute('data-ccg-mode'),
                  bodyMode:document.body.getAttribute('data-ccg-mode'),
                  bodyLegacyMode:document.body.getAttribute('data-mode'),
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
            if(probe&&(interceptionError||intercepted!==interceptedBefore+1||evidence.identity.count!==1||evidence.identity.mode!==mode||evidence.identity.cssLinks!==1||evidence.identity.probeScripts!==(variant==='baseline'?0:1)||evidence.identity.rootMode!==mode||evidence.identity.bodyMode!==mode||evidence.identity.bodyLegacyMode!==mode||!evidence.identity.height||!evidence.main))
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
    methodology:'Both arms intercept identical URL contracts with service workers blocked and HTTP cache disabled by routing. Cold/warm mean first/repeat navigation only. Two-arm comparison at 390 and 1280: original HTML versus early saved-mode body attributes, using validated storage/root mode, with original header, identity, stylesheet and mode engine unchanged. Two repetitions, reversed arm order. Candidate modifies returned HTML only. No production change.',
    rows:probeRows,
    pairs:probeRows.filter(r=>r.variant==='baseline').map(b=>{
      const variant='early-saved-mode';
      const c=probeRows.find(r=>r.variant===variant&&r.url===b.url&&r.viewport===b.viewport&&r.mode===b.mode&&r.pass===b.pass&&r.repetition===b.repetition);
      const valid=Number.isFinite(b.cls_largest_session_window)&&Number.isFinite(c?.cls_largest_session_window);
      const firstMode=r=>r?.layout_timeline.find(t=>t.boxes.header&&t.bodyMode)?.bodyMode||null;
      const boxMatch=(key)=>{const a=b.layout_timeline?.at(-1)?.boxes[key],d=c?.layout_timeline?.at(-1)?.boxes[key];return Array.isArray(a)&&Array.isArray(d)&&a.every((v,i)=>Math.abs(v-d[i])<=2)};
      return {url:b.url,viewport:b.viewport,mode:b.mode,pass:b.pass,repetition:b.repetition,variant,valid,
        baseline_cls:b.cls_largest_session_window,candidate_cls:c?.cls_largest_session_window,
        delta_cls:valid?c.cls_largest_session_window-b.cls_largest_session_window:null,
        baseline_lcp:b.lcp_ms,candidate_lcp:c?.lcp_ms,
        baseline_first_body_mode:firstMode(b),candidate_first_body_mode:firstMode(c),
        header_geometry_match:valid&&['header','brand','thumb','hero'].every(boxMatch),
        final_geometry_match:valid&&Math.abs(b.main.y-c.main.y)<=2&&Math.abs(b.identity.y-c.identity.y)<=2&&Math.abs(b.identity.height-c.identity.height)<=2&&b.identity.text===c.identity.text};
    })
  },
};
console.log('IDENTITY_PROBE_PAIRS '+JSON.stringify(payload.identity_probe.pairs));
fs.writeFileSync(output, JSON.stringify(payload, null, 2) + '\n');
const successes = rows.filter((row) => Number.isFinite(row.cls_largest_session_window));
console.log(JSON.stringify({ cases: rows.length, success: successes.length,
  errors: rows.filter((row) => row.error).length,
  highest_cls: successes.length ? Math.max(...successes.map((row) => row.cls_largest_session_window)) : null,
  output }, null, 2));
if (successes.length !== rows.length || rows.length!==54 || probeRows.length!==64 || payload.identity_probe.pairs.length!==32 || payload.identity_probe.pairs.some(p=>!p.valid)) process.exitCode = 1;
