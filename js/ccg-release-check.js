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

    // A receipt is only an optimisation for the atomically deployed Pages
    // artifact. Missing, invalid, redirected or incompatible receipts must
    // never suppress the existing live shared-asset verification.
    async function fetchReleaseReceipt() {
        const url = new URL("/data/public-release-receipt.json", window.location.origin);
        url.searchParams.set("ccg-release-check", String(Date.now()));
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 4000);
        try {
            const response = await fetch(url.href, {
                cache: "no-store",
                credentials: "same-origin",
                redirect: "error",
                headers: { "cache-control": "no-cache" },
                signal: controller.signal
            });
            if (response.status !== 200 || response.redirected || response.url !== url.href ||
                !/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") || "")) {
                throw new Error("Invalid release receipt response");
            }
            const length = response.headers.get("content-length");
            if (length !== null && (!/^\d+$/.test(length) || Number(length) > 1024)) {
                throw new Error("Invalid release receipt size");
            }
            const body = await response.text();
            if (body.length > 1024) throw new Error("Oversize release receipt");
            const receipt = JSON.parse(body);
            const keys = ["assetCount", "assetsLegacy", "assetsSha256", "legacy", "schema", "sha256"];
            if (!receipt || Array.isArray(receipt) ||
                Object.keys(receipt).sort().join("|") !== keys.join("|") ||
                receipt.schema !== 1 || receipt.assetCount !== RELEASE_ASSETS.length ||
                !/^[a-f0-9]{64}$/.test(receipt.assetsSha256) || !/^[a-f0-9]{64}$/.test(receipt.sha256) ||
                !/^[a-f0-9]{8}$/.test(receipt.assetsLegacy) || !/^[a-f0-9]{8}$/.test(receipt.legacy) ||
                [receipt.assetsSha256, receipt.sha256, receipt.assetsLegacy, receipt.legacy].some(value => typeof value !== "string")) {
                throw new Error("Invalid release receipt contract");
            }
            const orderedAssets = await digestText(RELEASE_ASSETS.join("\n"));
            if (orderedAssets.length === 64 && orderedAssets === receipt.assetsSha256) return receipt.sha256;
            if (orderedAssets.length === 8 && orderedAssets === receipt.assetsLegacy) return receipt.legacy;
            throw new Error("Release receipt asset list does not match this checker");
        } finally {
            window.clearTimeout(timeout);
        }
    }

    async function fetchReleaseFingerprint() {
        try {
            return await fetchReleaseReceipt();
        } catch (error) {
            // Retain the original sequential no-store live verification,
            // including its failure behaviour, for old or incomplete deploys.
            return fetchLegacyReleaseFingerprint();
        }
    }

    async function fetchLegacyReleaseFingerprint() {
        const parts = [];
        for (const path of RELEASE_ASSETS) {
            const response = await fetch(`${path}?ccg-release-check=${Date.now()}`, {
                cache: "no-store",
                credentials: "same-origin",
                headers: { "cache-control": "no-cache" }
            });
            if (!response.ok) throw new Error(`${path} returned ${response.status}`);
            parts.push(path, await response.text());
        }
        return digestText(parts.join("\n--CCG-RELEASE--\n"));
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
            const fingerprint = await fetchReleaseFingerprint();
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

    function init() {
        void checkRelease();
        window.addEventListener("focus", () => void checkRelease(), { passive: true });
        document.addEventListener("visibilitychange", () => {
            if (document.visibilityState === "visible") void checkRelease();
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init, { once: true });
    } else {
        init();
    }
})();
