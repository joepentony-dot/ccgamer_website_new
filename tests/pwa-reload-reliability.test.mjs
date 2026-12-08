import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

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
