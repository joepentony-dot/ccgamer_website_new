// Regression guard for the standalone Amazon Influencer shop.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const html = read("retro-shop.html");
const home = read("home.html");
const support = read("support.html");
const game = read("js/affiliate-products.js");
const css = read("resources/css/retro-shop.css");
const sharedCss = read("resources/css/ccg-affiliate-showcase.css");
const manifest = JSON.parse(read("tools/seo/static-pages.json"));
const sitemap = read("sitemap-pages.xml");
const config = JSON.parse(read("resources/data/affiliate-products.json"));

assert.match(html, /<link rel="canonical" href="https:\/\/www\.cheekycommodoregamer\.co\.uk\/retro-shop\.html"/);
assert.match(html, /As an Amazon Associate I earn from qualifying purchases\./);
assert.match(html, /href="\/affiliate-disclosure\.html"/);
assert.match(home, /href="\/retro-shop\.html"/);
assert.match(home, /src="js\/ccg-livestream-status\.js" defer/);
const homeAffiliateLoader = read("js/ccg-livestream-status.js");
assert.match(homeAffiliateLoader, /script\.src = "\/js\/affiliate-products\.js"/);
assert.match(support, /href="\/retro-shop\.html"/);
assert.match(game, /data-ccg-retro-shop-link/);
assert.match(game, /header && !header\.querySelector/);
assert.match(sharedCss, /ccg-retro-shop-game-link/);
assert.match(css, /prefers-reduced-motion/);

// Before 15 December the THEA1200 retains its primary Amazon CTA, but the
// quieter MORE FROM AMAZON button opens our own shop in the same tab.
assert.match(game, /actions\.appendChild\(cta\)/);
assert.match(game, /shopLink\.href = resolveSiteUrl\("retro-shop\.html"\)/);
assert.match(game, /shopLink\.textContent = "MORE FROM AMAZON"/);
assert.doesNotMatch(game, /shopLink\.target = "_blank"/);
assert.doesNotMatch(game, /shopLink\.rel = "sponsored nofollow noopener noreferrer"/);
assert.match(game, /actions\.appendChild\(shopLink\)/);
assert.match(game, /actions\.appendChild\(detailsLink\)/);
assert.match(sharedCss, /\.ccg-home-affiliate-spotlight__details-link:focus-visible/);
assert.match(sharedCss, /\.ccg-home-affiliate-spotlight__release:focus-visible/);
assert.match(sharedCss, /\.ccg-home-affiliate-spotlight__shop-link:focus-visible/);
assert.ok(manifest.includes("retro-shop.html"), "Shop must be in the static sitemap source");
assert.match(sitemap, /https:\/\/www\.cheekycommodoregamer\.co\.uk\/retro-shop\.html/);

const listLinks = [...html.matchAll(/href="(https:\/\/www\.amazon\.co\.uk\/shop\/cheekycommodoregamer\/list\/[^"]+)"/g)]
  .map((match) => match[1].replaceAll("&amp;", "&"));
assert.equal(listLinks.length, 3, "All three curated collection links must be present once");
const expectedIds = ["1VTVYVC8X7SDE", "12HA8QPINLWST", "1OSXO76IN2A73"];
assert.deepEqual(
  listLinks.map((href) => new URL(href).pathname.split("/").at(-1)),
  expectedIds,
  "Collection links must match the owner-supplied Amazon URLs in their supplied order"
);
for (const href of listLinks) {
  const url = new URL(href);
  assert.equal(url.protocol, "https:");
  assert.equal(url.hostname, "www.amazon.co.uk");
  assert.equal(url.searchParams.get("tag"), "joepentony-20");
  assert.equal(url.searchParams.get("originMarketplaceId"), "A1F83G8C2ARO7P");
}
const ukAnchors = [...html.matchAll(/<a\b[^>]*href="https:\/\/www\.amazon\.co\.uk\/[^"]+"[^>]*>/g)].map(m => m[0]);
assert.equal(ukAnchors.length, 24, "Ten photo links, ten purchase buttons and four storefront links");
for (const anchor of ukAnchors) {
  assert.match(anchor, /rel="sponsored nofollow noopener noreferrer"/);
  assert.match(anchor, /data-ccg-revenue-link="amazon-(?:associates-2026|influencer)"/);
}
assert.equal((html.match(/rel="sponsored nofollow noopener noreferrer"/g) || []).length, ukAnchors.length);


assert.equal(config.homepageSpotlight.end, "2026-12-14T23:59:59.999Z");
assert.equal(config.products.thea1200.releaseDate, "2026-12-15T00:00:00Z");
assert.equal(config.products.thea1200.badge, "AMIGA HARDWARE PICK");
assert.equal(config.homepageSpotlight.enabled, false);
assert.equal(config.homepageRetroShop.enabled, false);
assert.doesNotMatch(config.products.thea1200.description, /currently expected|retailer estimate|pre-order/i);
assert.match(config.homepageSpotlight.headline, /15 DECEMBER 2026/);
assert.match(config.homepageSpotlight.copy, /15 December 2026/);
assert.equal(config.homepageRetroShop.start, "2026-12-15T00:00:00Z");
assert.equal(Date.parse(config.homepageRetroShop.start), Date.parse(config.homepageSpotlight.end) + 1);
assert.equal(config.homepageRetroShop.activeTag, "joepentony-20");
assert.deepEqual(config.homepageRetroShop.collections.map((item) => item.url), listLinks);
assert.match(game, /function armHomeShopSwitch\(config\)/);
assert.match(game, /document\.addEventListener\("visibilitychange"/);
assert.match(game, /window\.addEventListener\("pageshow"/);
assert.match(sharedCss, /\.ccg-home-affiliate-spotlight--retro-shop::after/);
assert.match(sharedCss, /\.ccg-home-retro-shop__links/);

// The shop must list every unique game-page affiliate product with the same
// live URL, ASIN and original CCG Associates tracking ID.
const products = Object.entries(config.products);
const productCards = [...html.matchAll(/<article class="ccg-retro-shop__pick" id="([^"]+)" data-ccg-game-pick="\1">([\s\S]*?)<\/article>/g)];
assert.equal(products.length, 10);
assert.equal(productCards.length, products.length);
assert.equal(productCards[0][1], "thea1200", "Featured product must lead");
assert.deepEqual(productCards.map(m => m[1]).sort(), products.map(([id]) => id).sort());
for (const [id, product] of products) {
  const article = productCards.find(m => m[1] === id)[2];
  const anchors = [...article.matchAll(/<a\b[^>]*href="(https:\/\/www\.amazon\.co\.uk\/[^"]+)"[^>]*>/g)];
  assert.equal(anchors.length, 2, "Photo and purchase links required for " + id);
  for (const [anchor, rawHref] of anchors) {
    const href = rawHref.replaceAll("&amp;", "&");
    assert.equal(href, product.url, "Existing URL parameters changed for " + id);
    assert.equal(new URL(href).searchParams.get("tag"), config.account.activeTag);
    assert.match(anchor, /rel="sponsored nofollow noopener noreferrer"/);
    assert.match(anchor, /data-ccg-revenue-link="amazon-associates-2026"/);
  }
  assert.match(article, /<figure class="ccg-retro-shop__photo">[\s\S]*?<a\b[^>]*>[\s\S]*?<img\b[^>]*>[\s\S]*?<\/a>/);
  assert.match(anchors[1][0], /ccg-retro-shop__pick-button/);
}
assert.match(css, /\.ccg-retro-shop__picks-grid/);

// Exercise the actual homepage renderer at the precise UK release boundary
// with a minimal DOM instead of relying only on source-code string checks.
let clock = Date.parse("2026-12-14T23:59:59.999Z");
class TestClock extends Date {
  static now() { return clock; }
}
let currentSpotlight = null;
let canonicalFeature = null;
let canonicalShop = null;
let compactShop = null;
const timerQueue = [];
const listeners = {};
const element = (tag) => ({
  tagName: tag,
  className: "",
  children: [],
  attributes: {},
  textContent: "",
  setAttribute(name, value) { this.attributes[name] = value; },
  getAttribute(name) { return this.attributes[name] ?? null; },
  append(...nodes) { this.children.push(...nodes); },
  appendChild(node) { this.children.push(node); return node; },
  remove() { if (currentSpotlight === this) currentSpotlight = null; }
});
const hero = {
  parentElement: {},
  insertAdjacentElement(_where, node) { currentSpotlight = node; }
};
const documentMock = {
  readyState: "complete",
  hidden: false,
  documentElement: { getAttribute(name) { return name === "data-ccg-page" ? "home" : null; } },
  head: { appendChild() {} },
  createElement: element,
  createTextNode(value) { return { textContent: value }; },
  getElementById() { return null; },
  querySelector(selector) {
    if (selector === "[data-ccg-home-affiliate-spotlight]") return currentSpotlight;
    if (selector === ".home-hero") return hero;
    if (selector === "section.ccg-thea1200-home") return canonicalFeature;
    if (selector === "section.ccg-amazon-home-promo") return canonicalShop;
    if (selector === "section.home-discovery-shops") return compactShop;
    return null;
  },
  addEventListener(name, callback) { listeners[name] = callback; }
};
const windowMock = {
  location: { href: "https://www.cheekycommodoregamer.co.uk/home.html" },
  setTimeout(callback, delay) {
    const entry = { callback, delay, cancelled: false };
    timerQueue.push(entry);
    return timerQueue.length;
  },
  clearTimeout(id) { if (timerQueue[id - 1]) timerQueue[id - 1].cancelled = true; },
  addEventListener(name, callback) { listeners[name] = callback; }
};
// Exercise the historic enabled campaign as a fixture without changing live config.
const historicalConfig = JSON.parse(JSON.stringify(config));
historicalConfig.homepageSpotlight.enabled = true;
historicalConfig.homepageRetroShop.enabled = true;
runInNewContext(game, {
  document: documentMock, window: windowMock, URL, Date: TestClock,
  fetch: async () => ({ ok: true, json: async () => historicalConfig }),
  requestAnimationFrame: (callback) => callback()
}, { filename: "js/affiliate-products.js" });
assert.equal(timerQueue[0]?.delay, 0, "Home render should be scheduled at startup");
timerQueue[0].callback();
await new Promise((resolve) => setImmediate(resolve));
assert.ok(currentSpotlight?.className.includes("ccg-home-affiliate-spotlight"));
assert.ok(!currentSpotlight.className.includes("--retro-shop"), "A1200 must remain until midnight");
const findLinks = (node) => {
  const found = node?.tagName === "a" ? [node] : [];
  for (const child of node?.children || []) found.push(...findLinks(child));
  return found;
};
const beforeLinks = findLinks(currentSpotlight);
assert.ok(beforeLinks.some((link) => link.textContent === "MORE FROM AMAZON" && link.href === "/retro-shop.html" && !link.target));
assert.ok(beforeLinks.some((link) => String(link.href).includes("B0G1L9Q7WK")), "A1200 primary Amazon link missing");
assert.ok(beforeLinks.some((link) => link.textContent === "MORE INFO" && link.href === "/thea1200/" && !link.target), "Home more-info link must open the CCG guide");
assert.ok(beforeLinks.some((link) => link.className === "ccg-home-affiliate-spotlight__release" && link.href === "/thea1200/"), "Home product image/date panel must link to the CCG guide");
const datePanel = beforeLinks.find((link) => link.className === "ccg-home-affiliate-spotlight__release");
const dateElement = datePanel?.children.find((child) => child.tagName === "time");
assert.equal(dateElement?.dateTime, "2026-12-15", "Date element must derive from the single product release date");
assert.equal(dateElement?.textContent, "15 · 12 · 2026", "Visible homepage date must show 15 December 2026");
const switchTimer = timerQueue.find((item) => !item.cancelled && item.delay > 0);
assert.ok(switchTimer, "A timer for 15 December must be armed");
clock = Date.parse("2026-12-15T00:00:00Z");
switchTimer.callback();
assert.ok(currentSpotlight?.className.includes("--retro-shop"), "The A1200 must be replaced at midnight");
const afterLinks = findLinks(currentSpotlight);
assert.equal(afterLinks.filter((link) => link.rel === "sponsored nofollow noopener noreferrer").length, 3);
assert.ok(afterLinks.some((link) => link.href === "/retro-shop.html" && link.textContent === "BROWSE ALL CCG PICKS"));
assert.ok(!afterLinks.some((link) => String(link.href).includes("B0G1L9Q7WK")), "A1200 advert must be gone after midnight");
listeners.visibilitychange();
assert.ok(currentSpotlight?.className.includes("--retro-shop"), "Returning from sleep must retain the shop");

// The static feature is now authoritative; no second advertisement before or
// after the legacy deadline, including returning from sleep or old DOM state.
canonicalFeature = element("section");
clock = Date.parse("2026-12-14T23:59:59.999Z");
listeners.visibilitychange();
assert.equal(currentSpotlight, null, "Static THEA1200 feature suppresses duplicate runtime spotlight");
assert.equal(canonicalFeature.tagName, "section", "Canonical hardware panel remains");
clock = Date.parse("2026-12-15T00:00:00Z");
listeners.pageshow();
assert.equal(currentSpotlight, null, "Legacy shop switch cannot insert another banner on the canonical home");
// The retired canonical home suppresses stale cached campaigns even when they
// are enabled in the historical fixture, on sleep/resume and page restoration.
canonicalFeature = null;
canonicalShop = element("section");
clock = Date.parse("2026-12-14T23:59:59.999Z");
listeners.visibilitychange();
assert.equal(currentSpotlight, null, "Canonical shop suppresses stale launch banner");
clock = Date.parse("2026-12-15T00:00:00Z");
listeners.pageshow();
assert.equal(currentSpotlight, null, "Canonical shop suppresses replacement advertising banner");
// The new compact shop pair must likewise suppress old cached enabled campaigns.
canonicalShop = null;
compactShop = element("section");
clock = Date.parse("2026-12-14T23:59:59.999Z");
listeners.visibilitychange();
assert.equal(currentSpotlight, null, "Compact shop suppresses stale launch banner");
clock = Date.parse("2026-12-15T00:00:00Z");
listeners.pageshow();
assert.equal(currentSpotlight, null, "Compact shop suppresses replacement banner");
compactShop = null;
// Live disabled flags also prevent both campaigns without any static guard.
canonicalShop = null;
historicalConfig.homepageSpotlight.enabled = config.homepageSpotlight.enabled;
historicalConfig.homepageRetroShop.enabled = config.homepageRetroShop.enabled;
clock = Date.parse("2026-12-14T23:59:59.999Z");
listeners.visibilitychange();
assert.equal(currentSpotlight, null);
clock = Date.parse("2026-12-15T00:00:00Z");
listeners.pageshow();
assert.equal(currentSpotlight, null);
assert.doesNotMatch(home, /ccg-thea1200-home|home-thea1200\.css/);
const compactPanel = home.match(/<section class="home-discovery-shops"[\s\S]*?<\/section>/)?.[0];
assert.ok(compactPanel, "Compact canonical shop pair must be present");
assert.match(compactPanel, /href="\/retro-shop\.html"/);
assert.match(compactPanel, /Some retro-shop links earn a commission\./);
assert.ok(homeAffiliateLoader.includes('document.querySelector("section.ccg-amazon-home-promo")'));
assert.ok(homeAffiliateLoader.includes('document.querySelector("section.home-discovery-shops")'));
const thea = productCards.find(match => match[1] === "thea1200")[2];
assert.ok(thea.includes('href="https://www.amazon.com/dp/B0G2T59RMN"'));
assert.ok(thea.includes('non-affiliate link'));
assert.ok(thea.includes('href="/thea1200/"'));
assert.ok(html.includes('id="thea1200"'));
const guide = read("thea1200/index.html");
assert.ok(guide.includes('href="/retro-shop.html#thea1200"'));
assert.doesNotMatch(guide, /pre-order|currently expected|pre-release/i);
console.log("[retro-shop] Retired home campaign, historical handover, original UK tracking, and regional links validated.");
