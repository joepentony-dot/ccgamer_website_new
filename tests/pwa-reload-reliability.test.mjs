import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const serviceWorker = fs.readFileSync("service-worker.js", "utf8");
const releaseCheck = fs.readFileSync("js/ccg-release-check.js", "utf8");

test("page and code fallbacks stay in the current public-code namespace", () => {
  assert.match(
    serviceWorker,
    /const PAGE_CACHE = `ccg-pages-\$\{CACHE_VERSION\}-\$\{CODE_CACHE_VERSION\}`/
  );

  const start = serviceWorker.indexOf("async function cacheFirstCodeAsset");
  const end = serviceWorker.indexOf("async function cacheFirstAsset", start);
  const cacheFirst = start >= 0 && end > start ? serviceWorker.slice(start, end) : "";

  assert.match(cacheFirst, /const cache = await caches\.open\(CODE_CACHE\)/);
  assert.match(cacheFirst, /const cached = await cache\.match\(request/);
  assert.match(cacheFirst, /const shellCache = await caches\.open\(SHELL_CACHE\)/);
  assert.match(cacheFirst, /const shellCached = await shellCache\.match\(request/);
  assert.doesNotMatch(cacheFirst, /await caches\.match\(request/);
});

test("reload navigation and service-worker shell install are both bounded", () => {
  assert.match(serviceWorker, /const NAVIGATION_TIMEOUT_MS = 7000;/);
  assert.match(serviceWorker, /const SHELL_FETCH_TIMEOUT_MS = 5000;/);
  assert.match(serviceWorker, /Promise\.race\(\[[\s\S]*navigationTimeout\(\)/);
  assert.match(serviceWorker, /async function fetchShellWithTimeout\(request\)/);
  assert.match(serviceWorker, /Promise\.race\(\[fetch\(request\), timeout\]\)/);
  assert.match(serviceWorker, /const response = await fetchShellWithTimeout\(request\)/);
  assert.match(serviceWorker, /await cache\.match\(cacheKey\)[\s\S]*caches\.match\(OFFLINE_URL\)/);
});

test("manual release reload activates fresh code or waits for cache-clear acknowledgement", () => {
  assert.match(serviceWorker, /PUBLIC_CACHES_CLEARED/);
  assert.match(serviceWorker, /replyPort\?\.postMessage\?\.\(\{ type: "PUBLIC_CACHES_CLEARED", ok \}\)/);
  assert.match(releaseCheck, /function requestPublicCacheClear\(worker\)/);
  assert.match(releaseCheck, /new MessageChannel\(\)/);
  assert.match(releaseCheck, /await requestPublicCacheClear\(worker\)/);
  assert.match(releaseCheck, /function waitForWaitingWorker\(registration, timeoutMs = 2600\)/);

  const start = releaseCheck.indexOf("async function activateRelease");
  const end = releaseCheck.indexOf("function showUpdatePanel", start);
  const activate = start >= 0 && end > start ? releaseCheck.slice(start, end) : "";

  const updateIndex = activate.indexOf("registration?.update?.()");
  const waitIndex = activate.indexOf("await waitForWaitingWorker(registration)");
  const waitingIndex = activate.indexOf("if (waiting)");
  const skipIndex = activate.indexOf('waiting.postMessage({ type: "SKIP_WAITING" })');
  const clearIndex = activate.indexOf("await clearPublicCaches(registration)");
  const finalReloadIndex = activate.lastIndexOf("window.location.reload()");

  assert.ok(updateIndex >= 0 && waitIndex > updateIndex, "update check must run before waiting-worker activation");
  assert.ok(waitingIndex > waitIndex && skipIndex > waitingIndex, "a ready replacement worker must activate before reload");
  assert.ok(clearIndex > waitingIndex, "cache clearing is fallback-only when no replacement worker is ready");
  assert.ok(finalReloadIndex > clearIndex, "fallback reload must happen after the cache-clear acknowledgement");
});


test("explicitly fresh public catalogue requests bypass stale service-worker responses", () => {
  assert.match(serviceWorker, /"\/data\/uta-game-matches\.json"/);
  assert.match(serviceWorker, /request\.cache === "no-cache" \|\| request\.cache === "no-store" \|\| request\.cache === "reload"/);
  const start = serviceWorker.indexOf("async function networkFirstPublicData");
  const end = serviceWorker.indexOf("async function networkFirstAsset", start);
  const fresh = serviceWorker.slice(start, end);
  assert.match(fresh, /fetch\(request, \{ cache: "reload" \}\)/);
  assert.match(fresh, /navigationTimeout\(\)/);
  assert.match(fresh, /catch \(error\) \{[\s\S]*cache\.match\(request/);
  assert.match(serviceWorker, /if \(url\.pathname === "\/resources\/images\/thumbnails\/all\/aliens_the_computer_game\.jpg"\) \{\s*event\.respondWith\(networkFirstAsset\(request\)\);\s*return;/);
});


test("Aliens thumbnail exception does not change Dungeon or unrelated asset routing", () => {
  const start = serviceWorker.indexOf('self.addEventListener("fetch",');
  const end = serviceWorker.indexOf('self.addEventListener("message",', start);
  assert.ok(start >= 0 && end > start);
  let handler;
  const self = { addEventListener(type, fn) { assert.equal(type, "fetch"); handler = fn; } };
  const inject = new Function("self", "isPrivateRequest", "PUBLIC_DATA_PATHS", "CODE_ASSET_PATTERN", "STATIC_ASSET_PATTERN", "isLostSizzlerPath", "networkFirstAsset", "cacheFirstAsset", serviceWorker.slice(start, end));
  inject(self, () => false, new Set(), /\.(?:css|js|mjs)$/i, /\.(?:jpg|png|ogg)$/i, path => path.startsWith("/arcade/c64-dungeon-carnage/"), () => "network", () => "cache");
  function route(path) {
    let result;
    handler({ request: { method: "GET", headers: new Headers(), mode: "cors", url: "https://example.invalid" + path }, respondWith(value) { result = value; } });
    return result;
  }
  assert.equal(route("/resources/images/thumbnails/all/aliens_the_computer_game.jpg"), "network");
  assert.equal(route("/arcade/c64-dungeon-carnage/art.png"), "network");
  assert.equal(route("/arcade/c64-dungeon-carnage/music.ogg"), "network");
  assert.equal(route("/resources/images/thumbnails/all/another_game.jpg"), "cache");
  assert.equal(route("/resources/images/thumbnails/all/aliens_the_computer_game.jpg.png"), "cache");
});


// Run the actual release checker with a deterministic document/load/idle
// lifecycle. No network access or live storage is used by this test.
function releaseSchedulerFixture({readyState="loading", idle=true, online=true, pathname="/games/another-world/", previous=null}={}) {
  const events = new Map(), idleCallbacks = [], timers = [], requests = [], writes = [];
  const stored = new Map();
  if (previous) stored.set("ccg_public_release_fingerprint", previous);
  let time = 1_000_000, updateProbes = 0;
  const on = (area, name, callback) => {
    const key = area+":"+name;
    events.set(key,[...(events.get(key)||[]),callback]);
  };
  const fire = (area,name) => {
    for(const callback of events.get(area+":"+name)||[]) callback();
  };
  const document = {
    readyState, visibilityState:"visible",
    addEventListener(name,callback){on("document",name,callback)},
    querySelector(selector) {
      assert.equal(selector,".ccg-pwa-panel--update");
      updateProbes++;
      return {}; // Existing notice: deduplication remains authoritative.
    }
  };
  const window = {
    location:{pathname},
    localStorage:{getItem:key=>stored.get(key)||null,
      setItem(key,value){stored.set(key,value);writes.push([key,value])}},
    addEventListener(name,callback){on("window",name,callback)},
    setTimeout(callback,ms){const timer={callback,ms};timers.push(timer);return timer},
    clearTimeout(timer){const i=timers.indexOf(timer);if(i>=0)timers.splice(i,1)}
  };
  if(idle) window.requestIdleCallback=(callback,options)=>idleCallbacks.push({callback,options});
  const navigator={onLine:online};
  const fetch=async(url,options)=>{
    requests.push({url,options});
    return {ok:true,text:async()=>url.split("?")[0]};
  };
  class TestDate extends Date { static now(){return time} }
  vm.runInNewContext(releaseCheck,{window,document,navigator,fetch,Date:TestDate,console:{warn(){}}});
  const drain=()=>new Promise(resolve=>setImmediate(resolve));
  return {document,window,navigator,stored,requests,writes,idleCallbacks,timers,fire,drain,
    advance:ms=>{time+=ms},updateProbes:()=>updateProbes};
}

test("cold release fingerprint waits for page load and a bounded idle slot; all nineteen fresh requests still run", async()=>{
  const h=releaseSchedulerFixture();
  h.document.readyState="interactive";
  h.fire("document","DOMContentLoaded");
  h.fire("window","focus");
  h.fire("document","visibilitychange");
  assert.equal(h.requests.length,0);
  assert.equal(h.idleCallbacks.length,0);
  assert.equal(h.timers.length,1);
  assert.equal(h.timers[0].ms,10000);
  h.document.readyState="complete";
  h.fire("window","load");
  assert.equal(h.timers.length,0);
  assert.equal(h.idleCallbacks.length,1);
  assert.equal(h.idleCallbacks[0].options.timeout,2000);
  assert.equal(h.requests.length,0);
  h.idleCallbacks.shift().callback();
  h.fire("window","focus");
  await h.drain();
  assert.equal(h.requests.length,19);
  const paths=h.requests.map(r=>r.url.split("?")[0]);
  assert.equal(new Set(paths).size,19);
  for(const required of ["/service-worker.js","/js/ccg-release-check.js","/resources/css/ccg-master.css"]) assert.ok(paths.includes(required));
  for(const {url,options} of h.requests){
    assert.match(url,/\?ccg-release-check=\d+$/);
    assert.equal(options.cache,"no-store");
    assert.equal(options.credentials,"same-origin");
    assert.equal(options.headers["cache-control"],"no-cache");
  }
  assert.ok(h.stored.get("ccg_public_release_fingerprint"));
  assert.equal(h.stored.get("ccg_public_release_checked_at"),"1000000");
  assert.equal(h.updateProbes(),0);
  assert.equal(h.idleCallbacks.length,0);
});

test("fallback works without requestIdleCallback, preserves five-minute throttle and detects changed fingerprint",async()=>{
  const h=releaseSchedulerFixture({readyState:"complete",idle:false,previous:"stale-fingerprint"});
  assert.equal(h.requests.length,0);
  assert.equal(h.timers.length,1);
  assert.equal(h.timers[0].ms,100);
  h.timers.shift().callback();
  await h.drain();
  assert.equal(h.requests.length,19);
  assert.equal(h.updateProbes(),1);
  assert.equal(h.stored.get("ccg_public_release_fingerprint"),"stale-fingerprint");
  h.advance(299999);
  h.fire("window","focus");h.fire("document","visibilitychange");
  assert.equal(h.timers.length,1);
  h.timers.shift().callback();
  await h.drain();
  assert.equal(h.requests.length,19);
  h.advance(1);
  h.fire("window","focus");
  h.timers.shift().callback();
  await h.drain();
  assert.equal(h.requests.length,38);
  assert.equal(h.updateProbes(),2);
});

test("private pages and offline visits never start maintenance requests",()=>{
  for(const options of [{pathname:"/auth/login.html"},{pathname:"/admin/dashboard.html"},{online:false}]){
    const h=releaseSchedulerFixture({readyState:"complete",...options});
    h.fire("window","focus");h.fire("document","visibilitychange");
    assert.equal(h.requests.length,0);assert.equal(h.idleCallbacks.length,0);assert.equal(h.timers.length,0);
  }
});

test("stalled page load has a bounded fallback without double checking when load eventually fires",async()=>{
  const h=releaseSchedulerFixture({readyState:"interactive"});
  assert.equal(h.timers.length,1);
  assert.equal(h.timers[0].ms,10000);
  h.timers.shift().callback();
  assert.equal(h.idleCallbacks.length,1);
  h.document.readyState="complete";
  h.fire("window","load");
  assert.equal(h.idleCallbacks.length,1);
  h.idleCallbacks.shift().callback();
  await h.drain();
  assert.equal(h.requests.length,19);
});
