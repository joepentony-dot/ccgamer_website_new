/* ============================================================
   CCG PUBLIC RELEASE CHECK
   ------------------------------------------------------------
   Detects changes to the shared public shell without asking visitors
   to clear their browser cache. The fingerprint is derived from live
   shared assets, so future UI/navigation releases can announce
   themselves even when service-worker.js itself was unchanged.
============================================================ */

(function () {
    "use strict";

    if (window.CCG_RELEASE_CHECK_READY) return;
    window.CCG_RELEASE_CHECK_READY = true;

    const STORAGE_KEY = "ccg_public_release_fingerprint";
    const CHECK_KEY = "ccg_public_release_checked_at";
    const CHECK_INTERVAL = 5 * 60 * 1000;
    // Bound the entire sequential fingerprint (including response bodies),
    // well below the existing five-minute foreground retry interval.
    const FINGERPRINT_TIMEOUT = 45 * 1000;
    const CSS_PATH = "/resources/css/ccg-pwa.css";
    const RELEASE_ASSETS = [
        "/service-worker.js",
        "/js/ccg-nav-core.js",
        "/js/ccg-nav.js",
        "/js/ccg-nav-fit.js",
        "/js/ccg-header-auth-loader.js",
        "/js/ccg-auth.js",
        "/js/ccg-music-navigation.js",
        "/js/ccg-pwa-visible-install.js",
        "/js/ccg-release-check.js",
        "/resources/css/ccg-nav.css",
        "/resources/css/ccg-nav-fit.css",
        "/resources/css/ccg-responsive-safety.css",
        "/resources/css/ccg-responsive-page-polish.css",
        "/resources/css/ccg-sitewide-layout-optimization.css",
        "/resources/css/ccg-mode-identity.css",
        "/resources/css/ccg-socials.css",
        "/resources/css/ccg-community.css",
        "/resources/css/ccg-master.css",
        "/resources/css/ccg-mode.css"
    ];

    function storageGet(key) {
        try { return window.localStorage.getItem(key); }
        catch (error) { return null; }
    }

    function storageSet(key, value) {
        try { window.localStorage.setItem(key, String(value)); }
        catch (error) {}
    }

    function ensureCss() {
        if (document.querySelector(`link[href="${CSS_PATH}"]`)) return;
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = CSS_PATH;
        document.head.appendChild(link);
    }

    function isPrivateArea() {
        const path = String(window.location.pathname || "/");
        return ["/admin/", "/community/", "/auth/", "/supabase/"].some((prefix) => path.startsWith(prefix));
    }

    async function digestText(text) {
        if (window.crypto?.subtle && window.TextEncoder) {
            const bytes = new TextEncoder().encode(text);
            const digest = await window.crypto.subtle.digest("SHA-256", bytes);
            return Array.from(new Uint8Array(digest))
                .map((value) => value.toString(16).padStart(2, "0"))
                .join("");
        }

        let hash = 2166136261;
        for (let index = 0; index < text.length; index += 1) {
            hash ^= text.charCodeAt(index);
            hash = Math.imul(hash, 16777619);
        }
        return (hash >>> 0).toString(16).padStart(8, "0");
    }

    async function fetchReleaseFingerprint(attempt) {
        const parts = [];
        for (const path of RELEASE_ASSETS) {
            attempt.assertActive();
            const response = await fetch(`${path}?ccg-release-check=${Date.now()}`, {
                cache: "no-store",
                credentials: "same-origin",
                headers: { "cache-control": "no-cache" },
                ...(attempt.signal ? { signal: attempt.signal } : {})
            });
            attempt.assertActive();
            if (!response.ok) throw new Error(`${path} returned ${response.status}`);
            const text = await response.text();
            attempt.assertActive();
            parts.push(path, text);
        }
        const fingerprint = await digestText(parts.join("\n--CCG-RELEASE--\n"));
        attempt.assertActive();
        return fingerprint;
    }

    async function fetchBoundedReleaseFingerprint() {
        const controller = typeof AbortController === "function" ? new AbortController() : null;
        const timeoutError = new Error("Release fingerprint timed out");
        let expired = false;
        const attempt = {
            signal: controller?.signal,
            assertActive() {
                if (expired) throw timeoutError;
            }
        };
        let timer;
        const deadline = new Promise((resolve, reject) => {
            timer = window.setTimeout(() => {
                expired = true;
                reject(timeoutError);
                controller?.abort();
            }, FINGERPRINT_TIMEOUT);
        });

        // The deadline releases the scheduler even if an implementation
        // ignores abort. The expired flag prevents that old attempt from
        // continuing to later assets or producing a late fingerprint.
        try {
            return await Promise.race([fetchReleaseFingerprint(attempt), deadline]);
        } finally {
            window.clearTimeout(timer);
        }
    }

    function removePanel(panel) {
        if (!panel) return;
        panel.classList.add("is-leaving");
        window.setTimeout(() => panel.remove(), 180);
    }

    function requestPublicCacheClear(worker) {
        if (!worker?.postMessage) return Promise.resolve(false);

        if (typeof MessageChannel !== "function") {
            worker.postMessage({ type: "CLEAR_PUBLIC_CACHES" });
            return Promise.resolve(false);
        }

        return new Promise((resolve) => {
            const channel = new MessageChannel();
            let settled = false;

            const finish = (ok) => {
                if (settled) return;
                settled = true;
                window.clearTimeout(timeout);
                try { channel.port1.close(); } catch (error) {}
                resolve(Boolean(ok));
            };

            const timeout = window.setTimeout(() => finish(false), 2200);
            channel.port1.onmessage = (event) => {
                const data = event?.data || {};
                finish(data.type === "PUBLIC_CACHES_CLEARED" && data.ok !== false);
            };

            try {
                worker.postMessage({ type: "CLEAR_PUBLIC_CACHES" }, [channel.port2]);
            } catch (error) {
                finish(false);
            }
        });
    }

    async function clearPublicCaches(registration) {
        const worker = navigator.serviceWorker?.controller || registration?.active;
        await requestPublicCacheClear(worker);
    }

    function waitForWaitingWorker(registration, timeoutMs = 2600) {
        if (registration?.waiting) return Promise.resolve(registration.waiting);
        const worker = registration?.installing;
        if (!worker) return Promise.resolve(null);

        return new Promise((resolve) => {
            let settled = false;
            const finish = (value) => {
                if (settled) return;
                settled = true;
                window.clearTimeout(timeout);
                worker.removeEventListener?.("statechange", onStateChange);
                resolve(value);
            };
            const onStateChange = () => {
                if (registration.waiting || worker.state === "installed") {
                    finish(registration.waiting || worker);
                } else if (worker.state === "redundant") {
                    finish(null);
                }
            };
            const timeout = window.setTimeout(() => finish(registration.waiting || null), timeoutMs);
            worker.addEventListener?.("statechange", onStateChange);
            onStateChange();
        });
    }

    async function activateRelease(button, fingerprint, panel) {
        button.disabled = true;
        button.textContent = "Updating…";

        const registration = await navigator.serviceWorker?.getRegistration?.("/");
        try { await registration?.update?.(); } catch (error) {}
        const waiting = await waitForWaitingWorker(registration);
        storageSet(STORAGE_KEY, fingerprint);

        if (waiting) {
            let reloaded = false;
            navigator.serviceWorker?.addEventListener?.("controllerchange", () => {
                if (reloaded) return;
                reloaded = true;
                window.location.reload();
            }, { once: true });
            waiting.postMessage({ type: "SKIP_WAITING" });
            window.setTimeout(() => {
                if (!reloaded) window.location.reload();
            }, 2600);
            return;
        }

        // If no replacement worker is ready, clear the currently controlled
        // public caches and wait for acknowledgement before reloading.
        await clearPublicCaches(registration);
        removePanel(panel);
        window.location.reload();
    }

    function showUpdatePanel(fingerprint) {
        // The installable-app service-worker checker can display this exact
        // same update panel. Share its DOM singleton, not just this script's flag.
        if (document.querySelector(".ccg-pwa-panel--update")) return;
        ensureCss();

        const panel = document.createElement("aside");
        panel.className = "ccg-pwa-panel ccg-pwa-panel--update";
        panel.dataset.ccgReleaseUpdate = "true";
        panel.setAttribute("role", "region");
        panel.setAttribute("aria-label", "CCG update ready");

        const copy = document.createElement("div");
        copy.className = "ccg-pwa-panel__copy";

        const title = document.createElement("strong");
        title.className = "ccg-pwa-panel__title";
        title.textContent = "CCG update ready";

        const message = document.createElement("p");
        message.className = "ccg-pwa-panel__message";
        message.textContent = "A newer version of the CCG website is available. Reload to use the latest navigation, layout and shared features.";

        const actions = document.createElement("div");
        actions.className = "ccg-pwa-panel__actions";

        const update = document.createElement("button");
        update.type = "button";
        update.className = "ccg-pwa-button ccg-pwa-button--primary";
        update.textContent = "Reload now";
        update.addEventListener("click", () => void activateRelease(update, fingerprint, panel));

        const later = document.createElement("button");
        later.type = "button";
        later.className = "ccg-pwa-button";
        later.textContent = "Later";
        later.addEventListener("click", () => removePanel(panel));

        copy.append(title, message);
        actions.append(update, later);
        panel.append(copy, actions);
        document.body.appendChild(panel);
        window.requestAnimationFrame(() => panel.classList.add("is-visible"));
    }

    async function checkRelease() {
        if (isPrivateArea() || !navigator.onLine) return;

        const lastChecked = Number.parseInt(storageGet(CHECK_KEY) || "0", 10);
        if (Number.isFinite(lastChecked) && Date.now() - lastChecked < CHECK_INTERVAL) return;
        storageSet(CHECK_KEY, Date.now());

        try {
            const fingerprint = await fetchBoundedReleaseFingerprint();
            const previous = storageGet(STORAGE_KEY);

            if (!previous) {
                storageSet(STORAGE_KEY, fingerprint);
                return;
            }

            if (previous !== fingerprint) showUpdatePanel(fingerprint);
        } catch (error) {
            console.warn("[ccg-release-check] Release fingerprint unavailable", error);
        }
    }

    // The full release fingerprint deliberately re-fetches all shared assets
    // with no-store. It is maintenance work, not a first-paint dependency.
    // Keep the exact fingerprint, throttle and cache/update actions unchanged,
    // but let the requested page finish loading before starting this work.
    let releaseCheckScheduled = false;
    let releaseCheckRunning = false;

    function scheduleReleaseCheck() {
        if (releaseCheckScheduled || releaseCheckRunning || isPrivateArea() || !navigator.onLine) return;
        releaseCheckScheduled = true;

        const run = async () => {
            releaseCheckScheduled = false;
            releaseCheckRunning = true;
            try { await checkRelease(); }
            finally { releaseCheckRunning = false; }
        };
        const afterLoad = () => {
            if (typeof window.requestIdleCallback === "function") {
                window.requestIdleCallback(() => void run(), { timeout: 2000 });
            } else {
                window.setTimeout(() => void run(), 100);
            }
        };

        if (document.readyState === "complete") afterLoad();
        else {
            // A third-party resource must not postpone update detection forever.
            // Lead with load/idle, but keep a bounded fallback on a stalled page.
            let started = false;
            const startOnce = () => {
                if (started) return;
                started = true;
                window.clearTimeout(watchdog);
                afterLoad();
            };
            const watchdog = window.setTimeout(startOnce, 10000);
            window.addEventListener("load", startOnce, { once: true });
        }
    }

    function init() {
        scheduleReleaseCheck();
        window.addEventListener("focus", scheduleReleaseCheck, { passive: true });
        document.addEventListener("visibilitychange", () => {
            if (document.visibilityState === "visible") scheduleReleaseCheck();
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init, { once: true });
    } else {
        init();
    }
})();
