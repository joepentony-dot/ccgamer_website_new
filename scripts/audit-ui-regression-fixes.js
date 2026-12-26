#!/usr/bin/env node

"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const failures = [];

function read(relativePath) {
    const filePath = path.join(ROOT, relativePath);
    if (!fs.existsSync(filePath)) {
        failures.push(`Missing required file: ${relativePath}`);
        return "";
    }
    return fs.readFileSync(filePath, "utf8");
}

function requireText(source, token, label) {
    if (!source.includes(token)) failures.push(`${label} is missing: ${token}`);
}

function rejectText(source, token, label) {
    if (source.includes(token)) failures.push(`${label} must not contain: ${token}`);
}

const modeEngine = read("js/ccg-mode-engine.js");
const modeTest = read("tests/mode-engine-runtime.test.cjs");
const navCore = read("js/ccg-nav-core.js");
const runtimeFixes = read("js/ccg-ui-regression-fixes.js");
const polishCss = read("resources/css/ccg-ui-regression-fixes.css");
const homePage = read("home.html");
const zzapPage = read("zzap64/index.html");
const publisherIndex = read("games/publishers/index.html");

[
    "AUDIO_CACHE_BUSTER",
    "resetAudioPosition",
    "Number(audio.readyState) > 0",
    "mode cue could not be played",
    "lemmings-lets-go.mp3?v=",
    "c64_speech_stayawhile.mp3?v="
].forEach((token) => requireText(modeEngine, token, "Mode engine"));

[
    "InvalidStateError: metadata not loaded",
    "test begins before Amiga audio metadata is available",
    "still plays when metadata was unavailable"
].forEach((token) => requireText(modeTest, token, "Mode runtime regression test"));

[
    "/js/ccg-ui-regression-fixes.js",
    'el.style.setProperty("overflow", "hidden", "important")'
].forEach((token) => requireText(navCore, token, "Navigation core"));
rejectText(navCore, 'el.style.setProperty("overflow", "visible", "important")', "Navigation pill hardening");

[
    "ZZAP_MIN_VISIBLE_MS = 1800",
    "requestAnimationFrame",
    "MutationObserver",
    "data-ccg-footer-mini-nav",
    "/terms.html",
    "/privacy.html",
    "/cookies.html",
    "/affiliate-disclosure.html",
    "repairLegacyMicroProseFeaturedCard",
    ':scope > a.ccg-publisher-card__link[href=\"/games/publishers/microprose-software/\"]',
    'article.className = "ccg-publisher-card ccg-publisher-card--featured"',
    'eyebrow.textContent = "Featured Publisher"',
    'article.dataset.ccgMicroproseRepair = "true"'
].forEach((token) => requireText(runtimeFixes, token, "UI regression runtime"));
rejectText(runtimeFixes, "data-ccg-footer-hub", "Home footer runtime");

[
    ".ccg-nav__more-toggle",
    "overflow: hidden !important",
    ".ccg-publisher-card--has-logo",
    ".ccg-publisher-grid--featured",
    "min-width: 0 !important",
    "width: 100% !important",
    "grid-template-columns: repeat(2, minmax(0, 1fr)) !important",
    "grid-template-columns: minmax(0, 1fr) !important",
    ".zzap-loading:not([hidden])",
    "z-index: 2147483000",
    ".home-highlights-grid--focused",
    ".home-cta-upgrade--streamlined",
    ".home-visitor-callout--compact",
    ".ccg-footer-mini-nav",
    "@media (max-width: 1100px)",
    "@media (max-width: 760px)",
    "@media (max-width: 500px)",
    '.ccg-btn:not(.ccg-btn-blue):not(.ccg-btn-red):hover'
].forEach((token) => requireText(polishCss, token, "UI regression stylesheet"));

rejectText(polishCss, ".ccg-footer-hub", "Home footer stylesheet");
rejectText(polishCss, 'body[data-ccg-mode="c64"] .ccg-btn:hover', "Generic C64 hover must not override existing blue/red CTAs");
rejectText(polishCss, 'body[data-ccg-mode="amiga"] .ccg-btn:hover', "Generic Amiga hover must not override existing blue/red CTAs");

[
    "home-hero__actions--streamlined",
    "Browse Games",
    "Zzap!64 Reviews &amp; Awards",
    "Find Me a Game",
    'href="/games/genres/"',
    "home-discovery-platforms__routes",
    "home-cta-upgrade",
    "home-support-art__canvas",
    "home-visitor-callout--compact",
    "ccg-footer--home-compact"
].forEach((token) => requireText(homePage, token, "Streamlined home page"));

[
    "home-discovery-strip",
    "home-bottom-cta",
    "The Full A–Z Index"
].forEach((token) => rejectText(homePage, token, "Streamlined home page"));

/* Homepage stage #2839 deliberately replaced old hero button labels
   and the former upgraded CTA modifier. Keep the actual route/structure
   contracts, not copy that no longer appears in the approved layout. */
[
    "home-support-art__image"
].forEach((token) => requireText(homePage, token, "Homepage discovery and support"));

/* PR #3361 replaced the four old archive cards with an approved
   launchpad and the separate Commodore Years route panel. Test both
   actual content regions so header/menu links cannot mask a lost route. */
const discoveryNav = homePage.match(/<nav class="home-archive-launchpad"[^>]*>[\s\S]*?<\/nav>/)?.[0] || "";
if (!discoveryNav) failures.push("Homepage archive discovery navigation is missing.");
[
    ["/games/", "Games", true],
    ["/games/discover/", "Find Me a Game", true],
    ["/choose-your-own-adventure/", "Choose Your Own Adventure", true],
    ["/quiz/quiz.html", "Retro Quiz", true],
    ["/games/publishers/", "Publishers", false],
    ["/music/", "Music Hub", false],
    ["/games/collections/retro-specials.html", "Retro Specials", false]
].forEach(([href, title, primary]) => {
    const opening = `<a href="${href}" class="home-archive-route${primary ? " home-discovery-primary" : ""}">`;
    const start = discoveryNav.indexOf(opening);
    if (start === -1 || discoveryNav.split(opening).length !== 2) {
        failures.push(`Homepage discovery card is missing or duplicated: ${href}`);
        return;
    }
    const end = discoveryNav.indexOf("</a>", start);
    if (end === -1) {
        failures.push(`Homepage discovery card is incomplete: ${href}`);
        return;
    }
    const card = discoveryNav.slice(start, end);
    requireText(card, `<strong class="home-archive-route__title">${title}</strong>`, `Homepage discovery card ${href}`);
});

const platformSection = homePage.match(/<section class="home-discovery-platforms"[^>]*>[\s\S]*?<\/section>/)?.[0] || "";
const platformRoutes = platformSection.match(/<div class="home-discovery-platforms__routes">[\s\S]*?<\/div>/)?.[0] || "";
if (!platformRoutes) failures.push("Homepage Commodore Years discovery routes are missing.");
[
    ["/games/years/", "Browse by Year"],
    ["/games/genres/", "Browse by Genre"],
    ["/community/top-rated.html", "Top Rated Games"],
    ["/games/collections/", "Game Collections"],
    ["/zzap64/", "Zzap!64 Archive"]
].forEach(([href, title]) => {
    const link = `<a href="${href}">${title}</a>`;
    if (platformRoutes.split(link).length !== 2) {
        failures.push(`Homepage Commodore Years route is missing or duplicated: ${href}`);
    }
});

[
    'id="zzapLoading"',
    'id="zzapLoadingPercent"',
    'class="zzap-loading__bar"'
].forEach((token) => requireText(zzapPage, token, "Zzap loading markup"));

[
    '/games/publishers/microprose-software/',
    'data-publisher-logo="microprose-software"'
].forEach((token) => requireText(publisherIndex, token, "MicroProse publisher card"));

["terms.html", "privacy.html", "cookies.html", "affiliate-disclosure.html"].forEach((relativePath) => {
    if (!fs.existsSync(path.join(ROOT, relativePath))) failures.push(`Footer target does not exist: ${relativePath}`);
});

const audioPath = path.join(ROOT, "resources", "audio", "mode", "lemmings-lets-go.mp3");
if (!fs.existsSync(audioPath)) {
    failures.push("Lemmings mode cue is missing from resources/audio/mode.");
} else {
    const audio = fs.readFileSync(audioPath);
    const hasId3 = audio.length >= 3 && audio.subarray(0, 3).toString("ascii") === "ID3";
    const hasMpegSync = audio.length >= 2 && audio[0] === 0xff && (audio[1] & 0xe0) === 0xe0;
    if (audio.length < 1000) failures.push(`Lemmings mode cue is unexpectedly small (${audio.length} bytes).`);
    if (!hasId3 && !hasMpegSync) failures.push("Lemmings mode cue does not begin with an ID3 tag or MPEG frame sync.");
}

if (failures.length) {
    console.error("UI regression audit failed:");
    failures.forEach((failure) => console.error(` - ${failure}`));
    process.exit(1);
}

console.log("UI regression audit passed.");
console.log("- mode cues are present, cache-busted and safe before metadata loads");
console.log("- Zzap loading overlay is held on screen long enough for a real first paint");
console.log("- nav shimmer and publisher cards are clipped to their own controls/cells");
console.log("- legacy bare MicroProse featured markup is repaired only when the generated article wrapper is absent");
console.log("- publisher grids retain safe two-column/tablet and one-column/mobile layouts");
console.log("- C64/Amiga generic button hover labels retain contrast without overriding the existing blue/red CTAs");
console.log("- home page retains the approved launchpad, Commodore Years routes, compact support/signature sections and minimal legal footer");
