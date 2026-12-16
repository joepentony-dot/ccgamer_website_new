#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const ACTIVE_TAG = "cheekycomm00d-21";
const RETIRED_TAG = "cheekycommo0d-21";
const REQUIRED_DISCLOSURE = "As an Amazon Associate I earn from qualifying purchases.";

const failures = [];

function read(relativePath) {
    return fs.readFileSync(path.join(ROOT, relativePath), "utf8");
}

function fail(message) {
    failures.push(message);
}

function expect(condition, message) {
    if (!condition) fail(message);
}

function expectText(source, needle, message) {
    expect(source.includes(needle), message || `Missing expected text: ${needle}`);
}

const configPath = "resources/data/affiliate-products.json";
const rendererPath = "js/affiliate-products.js";
const loaderPath = "js/ccg-livestream-status.js";
const disclosurePath = "affiliate-disclosure.html";
const stylePath = "resources/css/ccg-affiliate-showcase.css";

let config;
try {
    config = JSON.parse(read(configPath));
} catch (error) {
    fail(`${configPath} is not valid JSON: ${error.message}`);
    config = {};
}

expect(config?.account?.activeTag === ACTIVE_TAG, `Active Amazon tag must be ${ACTIVE_TAG}`);
expect(Array.isArray(config?.account?.retiredTags) && config.account.retiredTags.includes(RETIRED_TAG), `Retired Amazon tag ${RETIRED_TAG} must remain deny-listed`);
expect(config?.account?.disclosure === REQUIRED_DISCLOSURE, "Amazon disclosure text does not match the required statement");
expect(config?.defaults?.enabled === true, "Affiliate catalogue must be explicitly enabled");
expect(Number(config?.defaults?.maxProducts) === 3, "Game-page recommendation limit must remain three products");

const products = config?.products && typeof config.products === "object" ? config.products : {};
expect(Object.keys(products).length >= 10, "Expected at least the agreed ten-product launch catalogue");

for (const [productId, product] of Object.entries(products)) {
    const asin = String(product?.asin || "").trim();
    const rawUrl = String(product?.url || "").trim();
    expect(Boolean(asin), `${productId}: missing ASIN`);
    expect(Boolean(rawUrl), `${productId}: missing Amazon URL`);
    if (!rawUrl) continue;

    let url;
    try {
        url = new URL(rawUrl);
    } catch (error) {
        fail(`${productId}: invalid URL (${error.message})`);
        continue;
    }

    const host = url.hostname.toLowerCase();
    const tag = (url.searchParams.get("tag") || "").toLowerCase();
    expect(url.protocol === "https:", `${productId}: Amazon link must use HTTPS`);
    expect(host === "amazon.co.uk" || host.endsWith(".amazon.co.uk"), `${productId}: link must stay on Amazon.co.uk`);
    expect(tag === ACTIVE_TAG, `${productId}: link does not use active tag ${ACTIVE_TAG}`);
    expect(tag !== RETIRED_TAG, `${productId}: retired tag must not appear in live product URL`);
    expect(!host.includes("amzn.to"), `${productId}: shortened Amazon links are not allowed in the new catalogue`);
    if (asin) {
        expect(url.pathname.toLowerCase().includes(asin.toLowerCase()), `${productId}: URL path does not contain expected ASIN ${asin}`);
    }
}

const groups = config?.groups && typeof config.groups === "object" ? config.groups : {};
for (const [groupId, group] of Object.entries(groups)) {
    const ids = Array.isArray(group?.products) ? group.products : [];
    expect(ids.length > 0, `${groupId}: recommendation group is empty`);
    expect(ids.length <= 3, `${groupId}: recommendation group exceeds the three-product conversion limit`);
    ids.forEach((productId) => {
        expect(Boolean(products[productId]), `${groupId}: references unknown product ${productId}`);
    });
}

expect(config?.systemGroups?.C64 === "c64-default", "C64 pages must map to the C64 recommendation group");
expect(config?.systemGroups?.AMIGA === "amiga-default" || config?.systemGroups?.Amiga === "amiga-default", "Amiga pages must map to the Amiga recommendation group");

const spotlight = config?.homepageSpotlight || {};
expect(spotlight.enabled === false, "Retired THEA1200 home spotlight must remain disabled");
expect(spotlight.product === "thea1200", "Home spotlight must point at THEA1200");
expect(spotlight.start === "2026-09-01T00:00:00Z", "THEA1200 campaign start date changed unexpectedly");
expect(spotlight.end === "2026-12-14T23:59:59.999Z", "THEA1200 campaign must end before the 15 December shop switch");
const shop = config?.homepageRetroShop || {};
expect(shop.enabled === false, "Legacy injected Retro Shop banner must remain disabled; retain the static shop route");
expect(shop.start === "2026-12-15T00:00:00Z", "CCG shop switch must begin at midnight GMT on 15 December 2026");
expect(Date.parse(spotlight.end) + 1 === Date.parse(shop.start), "A1200 and shop campaign windows must be consecutive");
expect(shop.activeTag === "joepentony-20", "Owner-confirmed Influencer tracking ID must be preserved");
expect(Array.isArray(shop.collections) && shop.collections.length === 3, "Homepage must retain three approved CCG Amazon collections");
const expectedLists = ["1VTVYVC8X7SDE", "12HA8QPINLWST", "1OSXO76IN2A73"];
(shop.collections || []).forEach((entry, index) => {
    let url;
    try { url = new URL(String(entry?.url || "")); }
    catch (_error) { fail("Invalid home collection URL " + index); return; }
    expect(url.protocol === "https:" && url.hostname === "www.amazon.co.uk", "Home collection " + index + " must remain Amazon UK HTTPS");
    expect(url.pathname === "/shop/cheekycommodoregamer/list/" + expectedLists[index], "Home collection " + index + " has the wrong Idea List");
    expect(url.searchParams.get("tag") === shop.activeTag, "Home collection " + index + " lost its Influencer tracking ID");
});
expect(products?.thea1200?.releaseDate === "2026-12-15T00:00:00Z", "THEA1200 actual launch date must remain 15 December 2026");
expect(products?.thea1200?.badge === "AMIGA HARDWARE PICK", "THEA1200 must use an evergreen badge");
expect(!/currently expected|retailer estimate|pre-order/i.test(products?.thea1200?.description || ""), "THEA1200 product copy must not retain stale launch estimates");
expectText(String(spotlight.copy || ""), "helps support the channel", "THEA1200 home copy must explain that the affiliate link supports the channel");

const renderer = read(rendererPath);
expectText(renderer, 'link.rel = "nofollow sponsored noopener"', "Affiliate links must use sponsored/nofollow/noopener relationship attributes");
expectText(renderer, 'data-ccg-revenue-link", "amazon-associates-2026"', "New affiliate links need the 2026 revenue marker");
expectText(renderer, 'window.addEventListener("ccg:game-loaded"', "Renderer must refresh after game data is loaded");
expectText(renderer, 'window.addEventListener("load"', "Renderer must have a post-DOM legacy-cleanup recovery pass");
expectText(renderer, "ccg-affiliate-showcase.css", "Renderer must load the dedicated showcase stylesheet");
expectText(renderer, "Pre-order on Amazon", "THEA1200 pre-release CTA handling is missing");
expectText(renderer, 'shopLink.href = resolveSiteUrl("retro-shop.html")', "A1200 secondary button must open the first-party Retro Shop");
expectText(renderer, 'detailsLink.href = resolveSiteUrl("thea1200/")', "A1200 More info action must open the first-party product guide");
expectText(renderer, 'release.href = resolveSiteUrl("thea1200/")', "A1200 image/date panel must open the first-party product guide");
expectText(renderer, 'function armHomeShopSwitch(config)', "The home shop must activate automatically on 15 December");
expectText(renderer, 'data-ccg-home-spotlight-kind", "retro-shop"', "Home shop replacement marker is missing");

const loader = read(loaderPath);
expectText(loader, 'script.src = "/js/affiliate-products.js"', "Legacy loader remains available only outside the canonical static homepage");
expectText(loader, 'document.querySelector("section.ccg-amazon-home-promo")', "Canonical static shop must suppress legacy loader");
expectText(renderer, 'document.querySelector("section.ccg-amazon-home-promo")', "Canonical static shop must suppress legacy runtime insertion");
const home = read("home.html");
expect(!home.includes("ccg-thea1200-home") && !home.includes("home-thea1200.css"), "Retired homepage panel and stylesheet must stay absent");
expectText(home, 'href="/retro-shop.html"', "Home must retain the regular Retro Shop route");
expect(loader.indexOf("loadHomeAffiliateShowcase();") < loader.indexOf("if (!API_KEY)"), "Home affiliate loader must run even when the YouTube API key is absent");

const disclosure = read(disclosurePath);
expectText(disclosure, REQUIRED_DISCLOSURE, "Affiliate disclosure page is missing the required Amazon statement");
expectText(disclosure, 'rel="canonical" href="https://www.cheekycommodoregamer.co.uk/affiliate-disclosure.html"', "Affiliate disclosure must self-canonicalise");
expect(!disclosure.includes('name="robots" content="noindex,nofollow"'), "Active affiliate disclosure page must not retain the retired noindex directive");
expectText(disclosure, "Amazon affiliate links active", "Affiliate disclosure page still describes a retired programme");

const styles = read(stylePath);
expectText(styles, ".affiliate-products-section--showcase", "Game-page affiliate showcase styling is missing");
expectText(styles, ".ccg-home-affiliate-spotlight", "THEA1200 home spotlight styling is missing");
expectText(styles, "@media (max-width: 620px)", "Affiliate showcase needs small-phone responsive rules");

if (failures.length) {
    console.error(`Amazon Associates reactivation audit FAILED (${failures.length} issue${failures.length === 1 ? "" : "s"}):`);
    failures.forEach((message) => console.error(` - ${message}`));
    process.exit(1);
}

console.log(`Amazon Associates reactivation audit passed: ${Object.keys(products).length} products, ${Object.keys(groups).length} contextual groups, THEA1200 retirement, existing tracking and historical handover protected.`);
