"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { getContentLastmod } = require("./git-content-lastmod");

const SITE_ORIGIN = "https://www.cheekycommodoregamer.co.uk";
const COMMERCE_FILE = "sitemap-commerce.xml";

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

// Commerce owns its existing URLs independently of the core sitemap generator.
// Refresh only the date fields, using precisely the existing Git-content policy.
// Fail closed on unexpected routes/markup instead of publishing partial results.
function refreshCommerceSitemapLastmods(repoRoot, today) {
  const filename = path.join(repoRoot, COMMERCE_FILE);
  if (!fs.existsSync(filename)) return null;
  const xml = fs.readFileSync(filename, "utf8");
  const blocks = [...xml.matchAll(/<url>[\s\S]*?<\/url>/g)];
  if (!blocks.length || blocks.length !== (xml.match(/<url(?:\s|>)/g) || []).length ||
      blocks.length !== (xml.match(/<loc>/g) || []).length ||
      blocks.length !== (xml.match(/<lastmod>/g) || []).length) {
    throw new Error("Unexpected commerce sitemap URL/date structure");
  }
  const seen = new Set();
  const dates = [];
  const updated = xml.replace(/<url>[\s\S]*?<\/url>/g, block => {
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
    const oldDate = block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1];
    if (!loc || !oldDate || !validDate(oldDate) || seen.has(loc)) {
      throw new Error("Invalid or duplicate commerce sitemap URL/date");
    }
    seen.add(loc);
    const url = new URL(loc);
    if (url.origin !== SITE_ORIGIN || loc !== SITE_ORIGIN + url.pathname ||
        !/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]+(?:\.html|\/)$/.test(url.pathname) ||
        url.pathname.endsWith("/index.html")) {
      throw new Error("Unexpected commerce sitemap route: " + loc);
    }
    const relative = url.pathname.slice(1) + (url.pathname.endsWith("/") ? "index.html" : "");
    const file = path.join(repoRoot, relative);
    if (!fs.existsSync(file) || !fs.lstatSync(file).isFile()) {
      throw new Error("Commerce sitemap page missing: " + relative);
    }
    const html = fs.readFileSync(file, "utf8");
    const canonicals = [...html.matchAll(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi)];
    if (canonicals.length !== 1 ||
        canonicals[0][0].match(/\bhref=["']([^"']+)["']/i)?.[1] !== loc) {
      throw new Error("Commerce sitemap page is not self-canonical: " + relative);
    }
    const date = getContentLastmod(repoRoot, file, today);
    if (!validDate(date)) throw new Error("Invalid content lastmod: " + relative);
    dates.push(date);
    return block.replace(/<lastmod>[^<]+<\/lastmod>/, "<lastmod>" + date + "</lastmod>");
  });
  if (updated !== xml) fs.writeFileSync(filename, updated, "utf8");
  return dates.sort().at(-1);
}

module.exports = { refreshCommerceSitemapLastmods };
