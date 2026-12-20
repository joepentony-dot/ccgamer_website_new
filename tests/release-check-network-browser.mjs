/*
 * Exercise the actual baseline and candidate release checker scripts in native
 * Chromium, with a deliberately delayed subresource. This is controlled
 * browser network-ordering evidence, not a website Lighthouse score.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { once } from 'node:events';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.CCG_BROWSER_MODULE || 'playwright-core');
const versions = ['baseline', 'candidate'];
const scripts = Object.fromEntries(versions.map(version =>
  [version, fs.readFileSync(path.join(version, 'js/ccg-release-check.js'))]));
const expectEagerBaseline = !fs.existsSync('baseline/tests/release-check-network-browser.mjs');
const targets = [
  '/service-worker.js', '/js/ccg-nav-core.js', '/js/ccg-nav.js', '/js/ccg-nav-fit.js',
  '/js/ccg-header-auth-loader.js', '/js/ccg-auth.js', '/js/ccg-music-navigation.js',
  '/js/ccg-pwa-visible-install.js', '/js/ccg-release-check.js', '/resources/css/ccg-nav.css',
  '/resources/css/ccg-nav-fit.css', '/resources/css/ccg-responsive-safety.css',
  '/resources/css/ccg-responsive-page-polish.css', '/resources/css/ccg-sitewide-layout-optimization.css',
  '/resources/css/ccg-mode-identity.css', '/resources/css/ccg-socials.css',
  '/resources/css/ccg-community.css', '/resources/css/ccg-master.css', '/resources/css/ccg-mode.css'
];
const requestLog = [];
const pixel = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="blue"/></svg>';
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  res.setHeader('Cache-Control', 'no-store');
  if (url.pathname === '/fixture') {
    const version = url.searchParams.get('version');
    if (!versions.includes(version)) { res.writeHead(400).end(); return; }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width"><title>CCG release network fixture</title><script defer src="/checker.js?version=' + version + '"></script></head><body><h1>Ready to play</h1><img src="/delayed.svg" alt="" width="1" height="1"></body></html>');
  } else if (url.pathname === '/checker.js') {
    res.setHeader('Content-Type', 'application/javascript');
    res.end(scripts[url.searchParams.get('version')] || '');
  } else if (url.pathname === '/delayed.svg') {
    res.setHeader('Content-Type', 'image/svg+xml');
    setTimeout(() => res.end(pixel), 1500);
  } else if (url.searchParams.has('ccg-release-check') && targets.includes(url.pathname)) {
    requestLog.push({ pathname: url.pathname, noCache: req.headers['cache-control'] === 'no-cache' });
    res.setHeader('Content-Type', 'text/plain');
    res.end('controlled fingerprint bytes for ' + url.pathname);
  } else {
    res.writeHead(404).end();
  }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
let browser;
const rows = [];
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || undefined,
    headless: true, args: ['--no-sandbox','--disable-dev-shm-usage']
  });
  for (const [mode, viewport] of Object.entries({mobile:{width:390,height:844},desktop:{width:1440,height:900}})) {
    for (const repetition of [1,2]) {
      const order = repetition === 1 ? versions : [...versions].reverse();
      for (const version of order) {
        const offset = requestLog.length;
        const context = await browser.newContext({viewport, isMobile: mode === 'mobile', hasTouch: mode === 'mobile', serviceWorkers:'block'});
        try {
          const page = await context.newPage();
          // No production service, Auth, analytics, or paid network dependency.
          await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
          await page.goto(origin + '/fixture?version=' + version, {waitUntil:'load'});
          await page.waitForFunction(() => Boolean(localStorage.getItem('ccg_public_release_fingerprint')), undefined, {timeout:15000});
          const evidence = await page.evaluate(() => {
            const nav = performance.getEntriesByType('navigation')[0];
            const requests = performance.getEntriesByType('resource')
              .filter(entry => new URL(entry.name).searchParams.has('ccg-release-check'))
              .map(entry => ({path:new URL(entry.name).pathname,start:entry.startTime}));
            const paints = Object.fromEntries(performance.getEntriesByType('paint').map(entry=>[entry.name,entry.startTime]));
            return {loadStart:nav.loadEventStart, loadEnd:nav.loadEventEnd, dcl:nav.domContentLoadedEventStart,
              requests, paints, fingerprint:localStorage.getItem('ccg_public_release_fingerprint')};
          });
          const served = requestLog.slice(offset);
          assert.deepEqual(served.map(x=>x.pathname), targets, version + ' served fingerprint targets');
          assert.ok(served.every(x=>x.noCache), 'no-cache request contract changed');
          assert.deepEqual(evidence.requests.map(x=>x.path), targets, version + ' resource entries');
          assert.ok(evidence.loadStart > evidence.dcl && evidence.loadEnd >= evidence.loadStart, 'delayed resource did not separate load from DOM ready');
          assert.ok(evidence.loadStart - evidence.dcl >= 500, 'fixture did not provide adequate separation');
          assert.match(evidence.fingerprint, /^[0-9a-f]{64}$/);
          const early = evidence.requests.filter(x=>x.start < evidence.loadStart).length;
          if (version === 'candidate') assert.equal(early, 0, 'release downloads preceded page load');
          if (version === 'baseline' && expectEagerBaseline) assert.ok(early > 0, 'old eager implementation was not observed');
          rows.push({mode,repetition,version,early,total:served.length,loadStart:evidence.loadStart,dcl:evidence.dcl,
            firstFingerprintRequest:evidence.requests[0].start,paints:evidence.paints,fingerprint:evidence.fingerprint});
        } finally { await context.close(); }
      }
    }
  }
  assert.equal(rows.length, 8);
  assert.equal(new Set(rows.map(row=>row.fingerprint)).size, 1, 'identical inputs must produce identical fingerprints');
  console.log(JSON.stringify({expectEagerBaseline,rows}, null, 2));
} finally {
  await browser?.close();
  server.close();
  await once(server, 'close');
}
