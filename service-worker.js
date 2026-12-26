/* CCG public offline service worker */
"use strict";

const CACHE_VERSION = "2026-08-25-public-release-v10";
const CODE_CACHE_VERSION = "2026-12-26-public-code-v358-music-challenge-3460";
const SHELL_CACHE = `ccg-shell-${CACHE_VERSION}-${CODE_CACHE_VERSION}`;
const PAGE_CACHE = `ccg-pages-${CACHE_VERSION}-${CODE_CACHE_VERSION}`;
const CODE_CACHE = `ccg-code-${CODE_CACHE_VERSION}`;
const ASSET_CACHE = `ccg-assets-${CACHE_VERSION}`;
const DATA_CACHE = `ccg-public-data-${CACHE_VERSION}`;
const CACHE_PREFIX = "ccg-";
const OFFLINE_URL = "/offline.html";
const NAVIGATION_TIMEOUT_MS = 7000;
const SHELL_FETCH_TIMEOUT_MS = 5000;

const PUBLIC_SHELL = Object.freeze([
  OFFLINE_URL,
  "/app-launch.html",
  "/home.html",
  "/install-app.html",
  "/games/",
  "/games/discover/",
  "/music/",
  "/quiz/quiz.html",
  "/manifest.webmanifest",
  "/resources/images/ccg-app-icon-v2.svg",
  "/resources/images/ccg-app-icon-maskable-v2.svg",
  "/resources/css/ccg-app-launch.css",
  "/resources/css/ccg-global.css",
  "/resources/css/ccg-nav.css",
  "/resources/css/ccg-nav-fit.css",
  "/resources/css/ccg-responsive-safety.css",
  "/resources/css/ccg-responsive-page-polish.css",
  "/resources/css/ccg-sitewide-layout-optimization.css",
  "/resources/css/ccg-archive-directory.css",
  "/resources/css/ccg-socials.css",
  "/resources/css/ccg-footer.css",
  "/resources/css/ccg-pwa-install-page.css",
  "/js/ccg-app-launch.js",
  "/js/ccg-nav.js",
  "/js/ccg-nav-core.js",
  "/js/ccg-nav-fit.js",
  "/js/ccg-header-auth-loader.js",
  "/js/ccg-auth.js",
  "/js/ccg-music-navigation.js",
  "/js/ccg-pwa.js",
  "/js/ccg-pwa-visible-install.js",
  "/js/ccg-release-check.js"
]);

const PRIVATE_PATH_PREFIXES = Object.freeze([
  "/admin/",
  "/community/",
  "/auth/",
  "/supabase/"
]);

const LOST_SIZZLER_PATH_PREFIXES = Object.freeze([
  "/arcade/c64-dungeon-carnage/",
  "/arcade/lost-sizzler/",
  "/games/ccg-games/cheeky-commodore-quest/"
]);

const PUBLIC_DATA_PATHS = new Set([
  "/games/games.json",
  "/games/games-search.json",
  "/data/uta-game-matches.json",
  "/data/retro-specials.json",
  "/emulator/c64/library.json"
]);

const CODE_ASSET_PATTERN = /\.(?:css|js|mjs)$/i;
const STATIC_ASSET_PATTERN = /\.(?:png|jpe?g|webp|gif|svg|ico|woff2?|ttf|mp3|ogg|wav)$/i;

function isSameOrigin(url) {
  return url.origin === self.location.origin;
}

function hasSensitiveQuery(url) {
  const sensitiveKeys = [
    "access_token",
    "refresh_token",
    "token",
    "code",
    "auth",
    "session"
  ];
  return sensitiveKeys.some((key) => url.searchParams.has(key));
}

function isPrivatePath(pathname) {
  return PRIVATE_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isLostSizzlerPath(value) {
  let pathname = String(value || "");
  try {
    if (/^https?:/i.test(pathname)) pathname = new URL(pathname).pathname;
  } catch (error) {}
  return LOST_SIZZLER_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isPrivateRequest(request, url) {
  if (!isSameOrigin(url)) return true;
  if (isPrivatePath(url.pathname)) return true;
  if (hasSensitiveQuery(url)) return true;
  if (request.headers.has("authorization")) return true;
  if (request.cache === "no-store") return true;
  return false;
}

function canStoreResponse(response) {
  if (!response || !response.ok || response.type !== "basic") return false;
  const cacheControl = String(response.headers.get("cache-control") || "").toLowerCase();
  if (cacheControl.includes("no-store") || cacheControl.includes("private")) return false;
  const vary = String(response.headers.get("vary") || "").toLowerCase();
  if (vary.includes("authorization") || vary.includes("cookie")) return false;
  return true;
}

function normalisedPageRequest(url) {
  return new Request(`${url.origin}${url.pathname}`, {
    method: "GET",
    headers: { accept: "text/html" },
    credentials: "same-origin"
  });
}

async function putIfPublic(cacheName, key, response) {
  if (!canStoreResponse(response)) return;
  const cache = await caches.open(cacheName);
  await cache.put(key, response.clone());
}

async function fetchShellWithTimeout(request) {
  let timeoutId = 0;
  const timeout = new Promise((_, reject) => {
    timeoutId = setTimeout(
      () => reject(new Error("CCG shell precache timeout")),
      SHELL_FETCH_TIMEOUT_MS
    );
  });

  try {
    return await Promise.race([fetch(request), timeout]);
  } finally {
    clearTimeout(timeoutId);
  }
}

async function precachePublicShell() {
  const cache = await caches.open(SHELL_CACHE);
  await Promise.all(PUBLIC_SHELL.map(async (path) => {
    try {
      const request = new Request(path, { cache: "reload", credentials: "same-origin" });
      const response = await fetchShellWithTimeout(request);
      if (canStoreResponse(response)) await cache.put(request, response);
    } catch (error) {
      // One optional shell asset must not prevent the service worker installing.
    }
  }));
}

async function deleteOldCaches() {
  const current = new Set([SHELL_CACHE, PAGE_CACHE, CODE_CACHE, ASSET_CACHE, DATA_CACHE]);
  const keys = await caches.keys();
  await Promise.all(keys.map((key) => {
    if (key.startsWith(CACHE_PREFIX) && !current.has(key)) return caches.delete(key);
    return Promise.resolve(false);
  }));
}

async function deleteLostSizzlerCacheEntries() {
  const keys = await caches.keys();
  await Promise.all(keys.map(async (key) => {
    if (!key.startsWith(CACHE_PREFIX)) return;
    const cache = await caches.open(key);
    const requests = await cache.keys();
    await Promise.all(requests.map((request) => isLostSizzlerPath(request.url) ? cache.delete(request) : Promise.resolve(false)));
  }));
}

function navigationTimeout() {
  return new Promise((resolve, reject) => {
    setTimeout(() => reject(new Error("CCG navigation network timeout")), NAVIGATION_TIMEOUT_MS);
  });
}

async function networkFirstPage(event, request, url) {
  const cacheKey = normalisedPageRequest(url);
  const cache = await caches.open(PAGE_CACHE);
  const lostSizzler = isLostSizzlerPath(url.pathname);

  try {
    // Bound the entire online navigation path. A stalled origin, navigation
    // preload, proxy or browser network request must not leave a reload hanging.
    const response = await Promise.race([
      (async () => {
        // Lost Sizzler is a rapidly iterating browser game. Never allow navigation
        // preload or the browser HTTP cache to hand its page shell an older build.
        const preloaded = lostSizzler ? null : await event.preloadResponse;
        return preloaded || await fetch(request, lostSizzler ? { cache: "reload" } : undefined);
      })(),
      navigationTimeout()
    ]);
    if (canStoreResponse(response)) await cache.put(cacheKey, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(cacheKey)
      || await caches.match(request, { ignoreSearch: true })
      || await caches.match(OFFLINE_URL);
    if (cached) return cached;
    return new Response("CCG is offline.", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8" }
    });
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request, { ignoreSearch: false });

  const network = fetch(request)
    .then(async (response) => {
      if (canStoreResponse(response)) await cache.put(request, response.clone());
      return response;
    })
    .catch(() => null);

  if (cached) {
    void network;
    return cached;
  }

  const response = await network;
  if (response) return response;
  return new Response("", { status: 504, statusText: "Offline" });
}

// Honour callers that explicitly request fresh catalogue data, rather than
// returning an older service-worker entry even while the origin is reachable.
async function networkFirstPublicData(request) {
  const cache = await caches.open(DATA_CACHE);
  try {
    const response = await Promise.race([
      fetch(request, { cache: "reload" }),
      navigationTimeout()
    ]);
    if (canStoreResponse(response)) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request, { ignoreSearch: false });
    return cached || new Response("", { status: 504, statusText: "Offline" });
  }
}

async function networkFirstAsset(request) {
  const cache = await caches.open(ASSET_CACHE);

  try {
    const response = await fetch(request, { cache: "reload" });
    if (canStoreResponse(response)) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request, { ignoreSearch: false })
      || await caches.match(request, { ignoreSearch: false });
    if (cached) return cached;
    return new Response("", { status: 504, statusText: "Offline" });
  }
}

async function cacheFirstCodeAsset(request) {
  // Only the current public-code namespace may satisfy a CSS/JS request.
  // Searching every CCG cache can resurrect stale code during an update.
  const cache = await caches.open(CODE_CACHE);
  const cached = await cache.match(request, { ignoreSearch: false });
  if (cached) return cached;

  // PUBLIC_SHELL precaches a small set of shared CSS/JS. Permit that
  // same-generation fallback without searching older cache namespaces.
  const shellCache = await caches.open(SHELL_CACHE);
  const shellCached = await shellCache.match(request, { ignoreSearch: false });
  if (shellCached) return shellCached;

  try {
    // A cache-version bump creates a fresh namespace. The first miss must still
    // bypass any stale browser HTTP entry before the response is stored here.
    const response = await fetch(request, { cache: "reload" });
    if (canStoreResponse(response)) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    return new Response("", { status: 504, statusText: "Offline" });
  }
}

async function cacheFirstAsset(request) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request, { ignoreSearch: false });
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (canStoreResponse(response)) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    return new Response("", { status: 504, statusText: "Offline" });
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(precachePublicShell());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    await deleteOldCaches();
    if (self.registration.navigationPreload) {
      try {
        await self.registration.navigationPreload.enable();
      } catch (error) {}
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("range")) return;

  let url;
  try {
    url = new URL(request.url);
  } catch (error) {
    return;
  }

  if (isPrivateRequest(request, url)) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(event, request, url));
    return;
  }

  if (PUBLIC_DATA_PATHS.has(url.pathname)) {
    event.respondWith(request.cache === "no-cache" || request.cache === "no-store" || request.cache === "reload"
      ? networkFirstPublicData(request)
      : staleWhileRevalidate(request, DATA_CACHE));
    return;
  }

  if (CODE_ASSET_PATTERN.test(url.pathname)) {
    event.respondWith(isLostSizzlerPath(url.pathname) ? networkFirstAsset(request) : cacheFirstCodeAsset(request));
    return;
  }

  // Aliens UK replacement reused its original filename. Isolate this exact
  // exception from the existing Dungeon Carnage and general static asset policy.
  if (url.pathname === "/resources/images/thumbnails/all/aliens_the_computer_game.jpg") {
    event.respondWith(networkFirstAsset(request));
    return;
  }

  if (STATIC_ASSET_PATTERN.test(url.pathname)) {
    event.respondWith(isLostSizzlerPath(url.pathname) ? networkFirstAsset(request) : cacheFirstAsset(request));
  }
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    void self.skipWaiting();
    return;
  }

  if (event.data?.type === "CLEAR_LOST_SIZZLER_CACHES") {
    event.waitUntil(deleteLostSizzlerCacheEntries());
    return;
  }

  if (event.data?.type === "CLEAR_PUBLIC_CACHES") {
    const replyPort = event.ports?.[0];
    event.waitUntil((async () => {
      let ok = true;
      try {
        const keys = await caches.keys();
        await Promise.all(keys
          .filter((key) => key.startsWith(CACHE_PREFIX))
          .map((key) => caches.delete(key)));
      } catch (error) {
        ok = false;
      }
      replyPort?.postMessage?.({ type: "PUBLIC_CACHES_CLEARED", ok });
    })());
  }
});
