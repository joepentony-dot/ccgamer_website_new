#!/usr/bin/env node

/*
 * CCG rendered responsive browser audit.
 *
 * Uses ChromeDriver + the Chrome already installed on GitHub's Ubuntu runner.
 * One persistent headless browser session is resized through representative
 * phone, tablet, the historically problematic ~956px width, and wide desktop.
 *
 * Checks rendered pages for:
 *   - document-level horizontal overflow
 *   - unexpected body scroll locking
 *   - excessive shared-header height
 *   - physical overlap between top-level header controls
 *   - semantic shared-navigation state at responsive breakpoints
 *   - physical priority and overlap of Home/Games discovery sections
 */

"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");
const { spawn, spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const HOST = "127.0.0.1";
const DRIVER_PORT = 9515;

const PAGES = [
    "/home.html",
    "/games/index.html",
    "/games/game.html?id=1942",
    "/games/genres/index.html",
    "/games/publishers/index.html",
    "/games/developers/index.html",
    "/videos/index.html",
    "/zzap64/index.html",
    "/about.html",
    "/emulation.html",
    "/quiz/quiz.html",
    "/community/profile.html",
    "/contact.html",
    "/support.html"
];

const VIEWPORTS = [
    { width: 360, height: 800, label: "phone-360" },
    { width: 768, height: 1024, label: "tablet-768" },
    { width: 956, height: 900, label: "problem-width-956" },
    { width: 1024, height: 900, label: "tablet-1024" },
    { width: 1199, height: 900, label: "tablet-1199-boundary" },
    { width: 1440, height: 1000, label: "desktop-1440" }
];

const MIME = Object.freeze({
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".ico": "image/x-icon",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".mp3": "audio/mpeg",
    ".mp4": "video/mp4",
    ".pdf": "application/pdf"
});

const DIAGNOSTIC_SCRIPT = String.raw`
return (function () {
    function visible(el) {
        if (!el) return false;
        var style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return false;
        var rect = el.getBoundingClientRect();
        return rect.width > 1 && rect.height > 1;
    }

    function describe(el) {
        if (!el) return "";
        var out = el.tagName.toLowerCase();
        if (el.id) out += "#" + el.id;
        if (el.classList && el.classList.length) out += "." + Array.from(el.classList).slice(0, 4).join(".");
        return out;
    }

    function overlap(a, b) {
        var ar = a.getBoundingClientRect();
        var br = b.getBoundingClientRect();
        var width = Math.min(ar.right, br.right) - Math.max(ar.left, br.left);
        var height = Math.min(ar.bottom, br.bottom) - Math.max(ar.top, br.top);
        return width > 4 && height > 4 ? Math.round(width * height) : 0;
    }

    var root = document.documentElement;
    var body = document.body;
    var viewportWidth = root.clientWidth;
    var viewportHeight = window.innerHeight;
    var header = document.querySelector(".ccg-header");
    var headerRect = header ? header.getBoundingClientRect() : null;
    var bodyStyle = body ? getComputedStyle(body) : null;
    var locked = body && (
        body.classList.contains("ccg-body--locked") ||
        body.classList.contains("ccg-body--nav-open") ||
        body.classList.contains("modal-open")
    );

    var sharedNav = header ? header.querySelector(".ccg-nav") : null;
    var navToggle = header ? header.querySelector("[data-ccg-nav-toggle]") : null;
    var navDrawer = header ? header.querySelector("[data-ccg-nav-drawer]") : null;
    var visibleDesktopNavLinks = sharedNav
        ? Array.from(sharedNav.querySelectorAll(".ccg-nav__link")).filter(visible).map(function (link) {
            return link.textContent.replace(/\s+/g, " ").trim();
        })
        : [];

    var overflowOffenders = [];
    if (body) {
        Array.from(body.querySelectorAll("*")).forEach(function (el) {
            if (overflowOffenders.length >= 16 || !visible(el)) return;
            if (el.closest('.ccg-nav-drawer[aria-hidden="true"]')) return;
            var style = getComputedStyle(el);
            if (style.position === "fixed" && /ccg-bg|backdrop|overlay/.test(String(el.className || ""))) return;
            var rect = el.getBoundingClientRect();
            if (rect.right > viewportWidth + 4 || rect.left < -4) {
                overflowOffenders.push({
                    element: describe(el),
                    left: Math.round(rect.left),
                    right: Math.round(rect.right),
                    width: Math.round(rect.width)
                });
            }
        });
    }

    var controlSelectors = [
        ".ccg-brand",
        ".ccg-nav-toggle",
        ".ccg-mode-toggle",
        ".ccg-auth-slot",
        ".ccg-header-socials"
    ];
    var controls = controlSelectors
        .map(function (selector) { return document.querySelector(selector); })
        .filter(visible);
    var headerOverlaps = [];

    for (var i = 0; i < controls.length; i += 1) {
        for (var j = i + 1; j < controls.length; j += 1) {
            var area = overlap(controls[i], controls[j]);
            if (area > 0) {
                headerOverlaps.push({
                    a: describe(controls[i]),
                    b: describe(controls[j]),
                    area: area
                });
            }
        }
    }

    return {
        pageTitle: document.title,
        path: location.pathname + location.search,
        viewportWidth: viewportWidth,
        viewportHeight: viewportHeight,
        scrollWidth: root.scrollWidth,
        horizontalOverflow: Math.max(0, Math.round(root.scrollWidth - viewportWidth)),
        overflowOffenders: overflowOffenders,
        bodyOverflowY: bodyStyle ? bodyStyle.overflowY : "",
        bodyLocked: Boolean(locked),
        headerHeight: headerRect ? Math.round(headerRect.height) : 0,
        headerOverlaps: headerOverlaps,
        hasSharedHeader: Boolean(header),
        navVisible: visible(sharedNav),
        navToggleVisible: visible(navToggle),
        navToggleExpanded: navToggle ? navToggle.getAttribute("aria-expanded") : null,
        drawerPresent: Boolean(navDrawer),
        drawerAriaHidden: navDrawer ? navDrawer.getAttribute("aria-hidden") : null,
        visibleDesktopNavLinks: visibleDesktopNavLinks
    };
})();`;

function commandPath(command) {
    const result = spawnSync("bash", ["-lc", `command -v ${command}`], { encoding: "utf8" });
    return result.status === 0 ? result.stdout.trim() : "";
}

function findChromeDriver() {
    const candidates = [
        commandPath("chromedriver"),
        process.env.CHROMEWEBDRIVER ? path.join(process.env.CHROMEWEBDRIVER, "chromedriver") : "",
        "/usr/local/share/chromedriver-linux64/chromedriver"
    ].filter(Boolean);

    const found = candidates.find((candidate) => fs.existsSync(candidate));
    if (!found) throw new Error("ChromeDriver was not found on the GitHub runner.");
    return found;
}

function safeFileForRequest(urlPathname) {
    let decoded;
    try {
        decoded = decodeURIComponent(urlPathname);
    } catch {
        return null;
    }

    const relative = decoded.replace(/^\/+/, "");
    const absolute = path.resolve(ROOT, relative || "home.html");
    if (absolute !== ROOT && !absolute.startsWith(`${ROOT}${path.sep}`)) return null;

    let target = absolute;
    try {
        if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
            target = path.join(target, "index.html");
        }
    } catch {
        return null;
    }

    return target;
}

function createServer() {
    return http.createServer((req, res) => {
        const requestUrl = new URL(req.url || "/", `http://${HOST}`);
        const filePath = safeFileForRequest(requestUrl.pathname);

        if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
            res.writeHead(404, { "content-type": "text/html; charset=utf-8" });
            res.end("<!doctype html><html><head><title>CCG_AUDIT_404</title></head><body>Not found</body></html>");
            return;
        }

        const extension = path.extname(filePath).toLowerCase();
        const contentType = MIME[extension] || "application/octet-stream";

        try {
            const content = fs.readFileSync(filePath);
            res.writeHead(200, { "content-type": contentType, "cache-control": "no-store" });
            res.end(content);
        } catch (error) {
            res.writeHead(500, { "content-type": "text/html; charset=utf-8" });
            res.end(`<!doctype html><html><head><title>CCG_AUDIT_500</title></head><body>${String(error && error.message ? error.message : error)}</body></html>`);
        }
    });
}

async function webdriver(method, pathname, body) {
    const response = await fetch(`http://${HOST}:${DRIVER_PORT}${pathname}`, {
        method,
        headers: body === undefined ? undefined : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(45000)
    });

    const text = await response.text();
    let payload = {};
    try {
        payload = text ? JSON.parse(text) : {};
    } catch {
        throw new Error(`ChromeDriver returned non-JSON for ${method} ${pathname}: ${text.slice(0, 500)}`);
    }

    if (!response.ok || payload.value?.error) {
        const message = payload.value?.message || text || `${response.status} ${response.statusText}`;
        throw new Error(`ChromeDriver ${method} ${pathname} failed: ${message}`);
    }

    return payload;
}

async function waitForDriver() {
    let lastError = null;
    for (let attempt = 0; attempt < 80; attempt += 1) {
        try {
            const response = await fetch(`http://${HOST}:${DRIVER_PORT}/status`, { signal: AbortSignal.timeout(1000) });
            if (response.ok) return;
        } catch (error) {
            lastError = error;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`ChromeDriver did not become ready: ${lastError ? lastError.message : "unknown error"}`);
}

function startDriver(driverPath) {
    const child = spawn(driverPath, [`--port=${DRIVER_PORT}`, `--allowed-ips=${HOST}`], {
        cwd: ROOT,
        stdio: ["ignore", "pipe", "pipe"]
    });

    let tail = "";
    const remember = (chunk) => {
        tail = (tail + chunk.toString("utf8")).slice(-6000);
    };
    child.stdout.on("data", remember);
    child.stderr.on("data", remember);
    child.auditLogTail = () => tail;
    return child;
}

async function createSession() {
    const payload = await webdriver("POST", "/session", {
        capabilities: {
            alwaysMatch: {
                browserName: "chrome",
                pageLoadStrategy: "eager",
                "goog:chromeOptions": {
                    args: [
                        "--headless=new",
                        "--no-sandbox",
                        "--disable-gpu",
                        "--disable-dev-shm-usage",
                        "--disable-extensions",
                        "--disable-sync",
                        "--disable-default-apps",
                        "--no-first-run",
                        "--mute-audio",
                        "--disable-background-networking"
                    ]
                }
            }
        }
    });

    const sessionId = payload.value?.sessionId || payload.sessionId;
    if (!sessionId) throw new Error("ChromeDriver created a session without returning a session id.");
    return sessionId;
}

async function setViewport(sessionId, viewport) {
    await webdriver("POST", `/session/${sessionId}/window/rect`, {
        x: 0,
        y: 0,
        width: viewport.width,
        height: viewport.height
    });
}

async function navigate(sessionId, url) {
    await webdriver("POST", `/session/${sessionId}/url`, { url });
    await new Promise((resolve) => setTimeout(resolve, 1300));
}

async function executeDiagnostics(sessionId) {
    const payload = await webdriver("POST", `/session/${sessionId}/execute/sync`, {
        script: DIAGNOSTIC_SCRIPT,
        args: []
    });
    return payload.value;
}

/* Guard the on-screen hierarchy at every existing audit breakpoint. */
const DISCOVERY_PRIORITY_SCRIPT = String.raw`
return (function () {
    var pathname = location.pathname;
    var selectors = pathname === "/home.html"
        ? [".home-hero", ".home-section--archive-dashboard", ".home-community-latest", ".home-discovery-shops"]
        : [".games-hero", ".games-tools", ".games-omega-discovery", ".games-library"];
    return selectors.map(function (selector) {
        var element = document.querySelector(selector);
        if (!element) return { selector: selector, present: false };
        var rect = element.getBoundingClientRect();
        return { selector: selector, present: true, top: Math.round(rect.top + window.scrollY),
            bottom: Math.round(rect.bottom + window.scrollY),
            width: Math.round(rect.width), height: Math.round(rect.height) };
    });
})();`;

async function auditDiscoveryPriority(sessionId, page, viewport) {
    const response = await webdriver("POST", `/session/${sessionId}/execute/sync`, {
        script: DISCOVERY_PRIORITY_SCRIPT, args: []
    });
    const sections = response.value;
    if (!Array.isArray(sections) || sections.length !== 4 || sections.some((s) => !s.present || s.height <= 0 || s.width <= 0)) {
        throw new Error(`${page} @ ${viewport.label}: missing or invisible priority section: ${JSON.stringify(sections)}`);
    }
    for (let i = 1; i < sections.length; i += 1) {
        if (sections[i].top + 4 < sections[i - 1].bottom) {
            throw new Error(`${page} @ ${viewport.label}: priority sections overlap: ${JSON.stringify(sections[i - 1])} / ${JSON.stringify(sections[i])}`);
        }
    }
    if (page === "/games/index.html") {
        const response = await webdriver("POST", `/session/${sessionId}/execute/sync`, {
            script: `
                const input = document.getElementById("gamesSearchInput");
                const browse = document.querySelector(".games-omega-discovery");
                const divider = browse?.nextElementSibling;
                if (!input || !browse || !divider?.classList.contains("ccg-omega-divider")) return { exists: false };
                input.value = "1942";
                input.dispatchEvent(new Event("input", { bubbles: true }));
                const hiddenDuringSearch = getComputedStyle(browse).display === "none"
                    && getComputedStyle(divider).display === "none";
                input.value = "";
                input.dispatchEvent(new Event("input", { bubbles: true }));
                return { exists: true, hiddenDuringSearch: hiddenDuringSearch,
                    restoredAfterClear: getComputedStyle(browse).display !== "none"
                        && getComputedStyle(divider).display !== "none" };
            `,
            args: []
        });
        const state = response.value;
        if (!state?.exists || !state.hiddenDuringSearch || !state.restoredAfterClear) {
            throw new Error(`Games Archive @ ${viewport.label}: active-search discovery placement failed: ${JSON.stringify(state)}`);
        }
    }
}

async function auditPublisherDirectory(sessionId, viewport) {
    const execute = async (script) => {
        const payload = await webdriver("POST", `/session/${sessionId}/execute/sync`, {
            script,
            args: []
        });
        return payload.value;
    };
    // Ground browser expectations in the generated static publisher HTML.
    // Catalogue growth or pruning must not make the rendered audit stale.
    const indexHtml = fs.readFileSync(path.join(ROOT, "games", "publishers", "index.html"), "utf8");
    const publisherLinks = Array.from(indexHtml.matchAll(/class="ccg-publisher-card__link" href="([^"]+)"/g), (match) => match[1]);
    const expectedPublisherCount = new Set(publisherLinks).size;
    const gridStart = indexHtml.indexOf('id="publisherGrid"');
    const gridEnd = indexHtml.indexOf('id="publisherEmptyState"', gridStart);
    if (gridStart < 0 || gridEnd <= gridStart) {
        throw new Error("Generated publisher index lacks an intact static directory.");
    }
    const expectedDirectoryCount = (indexHtml.slice(gridStart, gridEnd).match(/\bdata-publisher-card\b/g) || []).length;
    const expectedFeaturedCount = (indexHtml.match(/<article class="ccg-publisher-card ccg-publisher-card--featured" data-publisher-card/g) || []).length;
    if (!expectedPublisherCount || !expectedDirectoryCount || expectedDirectoryCount + expectedFeaturedCount !== expectedPublisherCount) {
        throw new Error(`Generated publisher archive count mismatch: total=${expectedPublisherCount}, featured=${expectedFeaturedCount}, remaining=${expectedDirectoryCount}`);
    }

    const initial = await execute(`
        const disclosure = document.querySelector('[data-publisher-directory-disclosure]');
        const grid = document.querySelector('#publisherGrid');
        const nav = disclosure?.querySelector('[data-publisher-alphabet]');
        return {
            disclosure: Boolean(disclosure),
            closed: disclosure ? !disclosure.open : false,
            hasNativeSummary: disclosure?.firstElementChild?.tagName === 'SUMMARY',
            fullLinkCount: document.querySelectorAll('a.ccg-publisher-card__link[href]').length,
            otherDirectoryCount: grid?.querySelectorAll('a.ccg-publisher-card__link[href]').length || 0,
            alphabetInside: Boolean(nav && disclosure.contains(nav)),
            search: Boolean(document.querySelector('#publisherSearchInput')),
            featuredOutside: Boolean(document.querySelector('.ccg-publishers-section--featured') && !disclosure?.contains(document.querySelector('.ccg-publishers-section--featured')))
        };
    `);
    if (!initial.disclosure || !initial.closed || !initial.hasNativeSummary
        || initial.fullLinkCount !== expectedPublisherCount || initial.otherDirectoryCount !== expectedDirectoryCount || !initial.alphabetInside || !initial.search || !initial.featuredOutside) {
        throw new Error(`Publisher disclosure baseline failed at ${viewport.label}: ${JSON.stringify(initial)}`);
    }

    const matching = await execute(`
        const search = document.querySelector('#publisherSearchInput');
        search.value = 'ocean';
        search.dispatchEvent(new Event('input', { bubbles: true }));
        const disclosure = document.querySelector('[data-publisher-directory-disclosure]');
        return {
            open: disclosure.open,
            matches: disclosure.querySelectorAll('[data-publisher-search-result]').length,
            oceanLink: Boolean(disclosure.querySelector('[data-publisher-search-result] a[href="/games/publishers/ocean-software/"]')),
            featuredHidden: document.querySelector('.ccg-publishers-section--featured')?.hidden
        };
    `);
    if (!matching.open || matching.matches < 1 || !matching.oceanLink || !matching.featuredHidden) {
        throw new Error(`Publisher typed-search disclosure failed at ${viewport.label}: ${JSON.stringify(matching)}`);
    }

    const restored = await execute(`
        const search = document.querySelector('#publisherSearchInput');
        search.value = '';
        search.dispatchEvent(new Event('input', { bubbles: true }));
        const disclosure = document.querySelector('[data-publisher-directory-disclosure]');
        return {
            closed: !disclosure.open,
            resultClones: disclosure.querySelectorAll('[data-publisher-search-result]').length,
            originalCards: Array.from(disclosure.querySelectorAll('#publisherGrid > [data-publisher-card]'))
                .filter((card) => !card.hidden).length,
            featuredVisible: !document.querySelector('.ccg-publishers-section--featured')?.hidden
        };
    `);
    if (!restored.closed || restored.resultClones !== 0 || restored.originalCards !== expectedDirectoryCount || !restored.featuredVisible) {
        throw new Error(`Publisher clear-search restoration failed at ${viewport.label}: ${JSON.stringify(restored)}`);
    }
}


async function auditDeveloperDirectory(sessionId, viewport) {
    const execute = async (callback) => {
        const payload = await webdriver("POST", "/session/" + sessionId + "/execute/sync", {
            script: "return (" + callback.toString() + ")();",
            args: []
        });
        return payload.value;
    };

    const indexHtml = fs.readFileSync(path.join(ROOT, "games", "developers", "index.html"), "utf8");
    const staticCards = Array.from(indexHtml.matchAll(/<a class="ccg-developer-card [^"]*"\s+href="\/games\/developers\/([^/]+)\//g), (match) => match[1]);
    const expectedCount = new Set(staticCards).size;
    const gridStart = indexHtml.indexOf('id="developerGrid"');
    const gridEnd = indexHtml.indexOf('id="developerEmptyState"', gridStart);
    if (gridStart < 0 || gridEnd <= gridStart || staticCards.length !== expectedCount) {
        throw new Error("Generated developer index must contain one static link per credited developer.");
    }
    const expectedOtherCount = (indexHtml.slice(gridStart, gridEnd).match(/\bdata-developer-card\b/g) || []).length;
    const expectedFeaturedCount = (indexHtml.match(/class="ccg-developer-card ccg-developer-card--featured"/g) || []).length;
    if (!expectedCount || !expectedFeaturedCount || !expectedOtherCount ||
        expectedFeaturedCount + expectedOtherCount !== expectedCount) {
        throw new Error("Generated developer archive has inconsistent featured/other credits.");
    }

    const initial = await execute(() => {
        const disclosure = document.querySelector("[data-developer-directory-disclosure]");
        const featured = document.querySelector('[aria-labelledby="represented-developers-title"]');
        return {
            closed: Boolean(disclosure && !disclosure.open),
            summary: disclosure?.firstElementChild?.tagName === "SUMMARY",
            fullLinkCount: document.querySelectorAll("a[data-developer-card][href]").length,
            otherCount: document.querySelectorAll("#developerGrid > [data-developer-card]").length,
            featuredCount: featured?.querySelectorAll("[data-developer-card]").length,
            availableCount: Number(document.getElementById("developerVisibleCount")?.textContent),
            featuredVisible: Boolean(featured && !featured.hidden)
        };
    });
    if (!initial.closed || !initial.summary || !initial.featuredVisible ||
        initial.fullLinkCount !== expectedCount || initial.otherCount !== expectedOtherCount ||
        initial.featuredCount !== expectedFeaturedCount || initial.availableCount !== expectedCount) {
        throw new Error("Developer baseline failed at " + viewport.label + ": " + JSON.stringify(initial));
    }

    const searched = await execute(() => {
        const first = document.querySelector(".ccg-developer-grid--featured [data-developer-card]");
        const search = document.getElementById("developerSearchInput");
        const directory = document.querySelector("[data-developer-directory-disclosure]");
        const targetHref = first.getAttribute("href");
        search.value = first.dataset.developerName;
        search.dispatchEvent(new Event("input", { bubbles: true }));
        const matches = Array.from(directory.querySelectorAll("[data-developer-search-result]"));
        const matchingLink = matches.some((card) => card.getAttribute("href") === targetHref);
        directory.querySelector("summary").click();
        return {
            open: directory.open,
            matchingLink,
            uniqueMatches: new Set(matches.map((card) => card.getAttribute("href"))).size === matches.length,
            matches: matches.length,
            featuredHidden: document.querySelector('[aria-labelledby="represented-developers-title"]')?.hidden,
            count: Number(document.getElementById("developerVisibleCount")?.textContent)
        };
    });
    if (!searched.open || !searched.matchingLink || !searched.uniqueMatches ||
        !searched.matches || !searched.featuredHidden || searched.count !== searched.matches) {
        throw new Error("Developer featured search failed at " + viewport.label + ": " + JSON.stringify(searched));
    }

    const restored = await execute(() => {
        const search = document.getElementById("developerSearchInput");
        search.value = "";
        search.dispatchEvent(new Event("input", { bubbles: true }));
        const directory = document.querySelector("[data-developer-directory-disclosure]");
        return {
            closed: !directory.open,
            leftoverClones: directory.querySelectorAll("[data-developer-search-result]").length,
            originalCards: Array.from(directory.querySelectorAll("#developerGrid > [data-developer-card]")).filter((card) => !card.hidden).length,
            featuredVisible: !document.querySelector('[aria-labelledby="represented-developers-title"]')?.hidden,
            totalCount: Number(document.getElementById("developerVisibleCount")?.textContent)
        };
    });
    if (!restored.closed || restored.leftoverClones || !restored.featuredVisible ||
        restored.originalCards !== expectedOtherCount || restored.totalCount !== expectedCount) {
        throw new Error("Developer clear-search restore failed at " + viewport.label + ": " + JSON.stringify(restored));
    }

    const filtered = await execute(() => {
        const allCards = Array.from(document.querySelectorAll("[data-developer-card]"));
        const matchingAmiga = allCards.filter((card) => Number(card.dataset.amigaCount || 0) > 0).length;
        document.querySelector('[data-developer-system="amiga"]').click();
        const directory = document.querySelector("[data-developer-directory-disclosure]");
        directory.querySelector("summary").click();
        const expandedAndProtected = directory.open;
        const counted = Number(document.getElementById("developerVisibleCount")?.textContent);
        document.querySelector('[data-developer-system="all"]').click();
        return { expandedAndProtected, counted, matchingAmiga, restoredClosed: !directory.open };
    });
    if (!filtered.expandedAndProtected || filtered.counted !== filtered.matchingAmiga || !filtered.restoredClosed) {
        throw new Error("Developer system filter failed at " + viewport.label + ": " + JSON.stringify(filtered));
    }

    const manuallyOpened = await execute(() => {
        const directory = document.querySelector("[data-developer-directory-disclosure]");
        directory.querySelector("summary").click();
        const expanded = directory.open;
        const search = document.getElementById("developerSearchInput");
        search.value = "mastertronic";
        search.dispatchEvent(new Event("input", { bubbles: true }));
        search.value = "";
        search.dispatchEvent(new Event("input", { bubbles: true }));
        const preserved = directory.open;
        directory.querySelector("summary").click();
        return { expanded, preserved, closed: !directory.open };
    });
    if (!manuallyOpened.expanded || !manuallyOpened.preserved || !manuallyOpened.closed) {
        throw new Error("Developer manual disclosure state failed at " + viewport.label + ": " + JSON.stringify(manuallyOpened));
    }
}

function validateResult(result, page, viewport) {
    const failures = [];
    const maxHeaderHeight = Math.min(300, Math.round(viewport.height * 0.34));

    if (!result || typeof result !== "object") {
        throw new Error(`${page} @ ${viewport.label}: no diagnostics object was returned`);
    }

    if (result.pageTitle === "CCG_AUDIT_404" || result.pageTitle === "CCG_AUDIT_500") {
        failures.push(`local test server returned ${result.pageTitle}`);
    }

    if (result.horizontalOverflow > 4) {
        failures.push(`horizontal overflow ${result.horizontalOverflow}px`);
    }

    if (!result.bodyLocked && /hidden/i.test(result.bodyOverflowY || "")) {
        failures.push(`body unexpectedly has overflow-y:${result.bodyOverflowY}`);
    }

    if (result.headerHeight > maxHeaderHeight) {
        failures.push(`header ${result.headerHeight}px exceeds ${maxHeaderHeight}px budget`);
    }

    if (Array.isArray(result.headerOverlaps) && result.headerOverlaps.length) {
        failures.push(`header controls overlap: ${result.headerOverlaps.map((item) => `${item.a} ↔ ${item.b}`).join(", ")}`);
    }

    if (result.hasSharedHeader) {
        if (viewport.width <= 1199) {
            if (result.navVisible) failures.push("desktop shared navigation is visible at a responsive Menu width");
            if (!result.navToggleVisible) failures.push("responsive Menu toggle is not visible");
            if (Array.isArray(result.visibleDesktopNavLinks) && result.visibleDesktopNavLinks.length) {
                failures.push(`desktop navigation links remain visible: ${result.visibleDesktopNavLinks.join(", ")}`);
            }
            if (!result.drawerPresent) failures.push("responsive navigation drawer is missing");
            if (result.drawerPresent && result.drawerAriaHidden !== "true") {
                failures.push(`navigation drawer is not closed at rest (aria-hidden=${result.drawerAriaHidden})`);
            }
            if (result.navToggleExpanded !== "false") {
                failures.push(`Menu toggle is not collapsed at rest (aria-expanded=${result.navToggleExpanded})`);
            }
        } else {
            if (!result.navVisible) failures.push("desktop shared navigation is not visible");
            if (result.navToggleVisible) failures.push("responsive Menu toggle remains visible on desktop");
        }
    }

    if (failures.length) {
        const offenderText = result.overflowOffenders && result.overflowOffenders.length
            ? ` | overflow candidates: ${result.overflowOffenders.map((item) => `${item.element}[${item.left},${item.right}]`).join(", ")}`
            : "";
        throw new Error(`${page} @ ${viewport.label} (${viewport.width}x${viewport.height}): ${failures.join("; ")}${offenderText}`);
    }
}

async function main() {
    PAGES.forEach((pageUrl) => {
        const pathname = new URL(pageUrl, "http://local").pathname;
        const filePath = safeFileForRequest(pathname);
        if (!filePath || !fs.existsSync(filePath)) {
            throw new Error(`Rendered audit page does not exist in the repository: ${pageUrl}`);
        }
    });

    const driverPath = findChromeDriver();
    const server = createServer();
    const driver = startDriver(driverPath);
    let sessionId = "";

    await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, HOST, resolve);
    });

    const address = server.address();
    const sitePort = address && typeof address === "object" ? address.port : 0;
    const failures = [];
    let checks = 0;
    let widestHeader = 0;

    try {
        await waitForDriver();
        sessionId = await createSession();

        console.log(`CCG rendered responsive audit using ChromeDriver: ${driverPath}`);
        console.log(`Pages: ${PAGES.length} | Viewports: ${VIEWPORTS.length}`);

        for (const viewport of VIEWPORTS) {
            await setViewport(sessionId, viewport);

            for (const page of PAGES) {
                checks += 1;
                const url = `http://${HOST}:${sitePort}${page}`;
                try {
                    await navigate(sessionId, url);
                    const result = await executeDiagnostics(sessionId);
                    validateResult(result, page, viewport);
                    if (page === "/home.html" || page === "/games/index.html") {
                        await auditDiscoveryPriority(sessionId, page, viewport);
                    }
                    if (page === "/games/publishers/index.html") {
                        await auditPublisherDirectory(sessionId, viewport);
                    }
                    if (page === "/games/developers/index.html") {
                        await auditDeveloperDirectory(sessionId, viewport);
                    }
                    widestHeader = Math.max(widestHeader, result.headerHeight || 0);
                    const navState = result.hasSharedHeader
                        ? ` | nav ${result.navVisible ? "desktop" : "menu"}`
                        : "";
                    console.log(`PASS ${viewport.label.padEnd(17)} ${page} | overflow ${result.horizontalOverflow}px | header ${result.headerHeight}px${navState}`);
                } catch (error) {
                    failures.push(error.message);
                    console.error(`FAIL ${error.message}`);
                }
            }
        }
    } finally {
        if (sessionId) {
            try {
                await webdriver("DELETE", `/session/${sessionId}`);
            } catch {}
        }
        driver.kill("SIGTERM");
        await new Promise((resolve) => server.close(resolve));
    }

    console.log("\nCCG rendered responsive summary");
    console.log(`Rendered viewport checks: ${checks}`);
    console.log(`Largest measured header: ${widestHeader}px`);
    console.log(`Errors: ${failures.length}`);

    if (failures.length) {
        const driverTail = driver.auditLogTail ? driver.auditLogTail() : "";
        if (driverTail) console.error(`\nChromeDriver tail:\n${driverTail}`);
        process.exit(1);
    }

    console.log("Rendered responsive browser checks passed.");
}

main().catch((error) => {
    console.error(error && error.stack ? error.stack : error);
    process.exit(1);
});
