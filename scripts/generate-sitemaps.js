#!/usr/bin/env node

"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const SITE_ORIGIN = "https://www.cheekycommodoregamer.co.uk";
const repoRoot = path.resolve(__dirname, "..");
const sitemapIndexPath = path.join(repoRoot, "sitemap.xml");
const sitemapPagesPath = path.join(repoRoot, "sitemap-pages.xml");
const composerMetadataPath = path.join(repoRoot, "music", "composers", "composers.json");
const CORE_SITEMAPS = new Set(["sitemap-pages.xml", "sitemap-games.xml"]);
const CHILD_SITEMAP_PATTERN = /^sitemap-[a-z0-9-]+\.xml$/i;

function fail(message) {
  console.error(`[generate-sitemaps] ${message}`);
  process.exit(1);
}

function runNodeScript(scriptName) {
  const scriptPath = path.join(__dirname, scriptName);
  const result = spawnSync(process.execPath, [scriptPath], {
    cwd: repoRoot,
    stdio: "inherit",
    env: { ...process.env, CCG_REPO_ROOT: repoRoot },
  });
  if (result.status !== 0) {
    fail(`${scriptName} failed with status ${result.status ?? 1}.`);
  }
}

function composerArchivesNeedEnrichment() {
  if (!fs.existsSync(composerMetadataPath)) return false;

  let metadata;
  try {
    metadata = JSON.parse(fs.readFileSync(composerMetadataPath, "utf8"));
  } catch (error) {
    fail(`Could not parse music/composers/composers.json: ${error.message}`);
  }

  if (!Array.isArray(metadata)) {
    fail("music/composers/composers.json must contain an array.");
  }

  return metadata.some((entry) => {
    if (!entry || !entry.generated || !entry.slug) return false;
    const filePath = path.join(repoRoot, "music", entry.slug, "index.html");
    if (!fs.existsSync(filePath)) return true;
    const html = fs.readFileSync(filePath, "utf8");
    return !html.includes('data-ccg-research-profile="true"');
  });
}

function synchronizeComposerArchives() {
  // generate-composer-pages.js deliberately rebuilds generated routes from the
  // current games catalogue. That base output does not contain the research
  // profile marker, so enrich it once before the sitemap is emitted. Standalone
  // sitemap rebuilds leave already-enriched composer pages byte-for-byte alone.
  if (composerArchivesNeedEnrichment()) {
    runNodeScript("apply-curated-composer-research.js");
    runNodeScript("enrich-generated-composer-pages.js");
  }

  // Always enforce that visible counts, archive summaries and SEO descriptions
  // agree with the current composer metadata before publishing sitemap URLs.
  runNodeScript("validate-composer-count-sync.js");
}

function latestLastmodFromSitemap(filename) {
  const localPath = path.join(repoRoot, filename);
  if (!fs.existsSync(localPath)) return "";
  const xml = fs.readFileSync(localPath, "utf8");
  const dates = [...xml.matchAll(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/gi)]
    .map((match) => match[1])
    .sort();
  return dates.at(-1) || "";
}

function readAdditionalSitemaps(commerceLastmod) {
  const entriesByFilename = new Map();

  if (fs.existsSync(sitemapIndexPath)) {
    const xml = fs.readFileSync(sitemapIndexPath, "utf8");
    const regex = /<sitemap>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?\s*<\/sitemap>/gi;
    let match;

    while ((match = regex.exec(xml)) !== null) {
      const loc = match[1].trim();
      const filename = loc.split("/").pop();
      if (!filename || CORE_SITEMAPS.has(filename) || !CHILD_SITEMAP_PATTERN.test(filename)) continue;

      const localPath = path.join(repoRoot, filename);
      if (!fs.existsSync(localPath)) {
        console.warn(`[generate-sitemaps] Skipping missing additional sitemap: ${filename}`);
        continue;
      }

      entriesByFilename.set(filename, {
        loc,
        lastmod: filename === "sitemap-commerce.xml" && commerceLastmod
          ? commerceLastmod
          : String(match[2] || "").trim() || latestLastmodFromSitemap(filename),
      });
    }
  }

  for (const filename of fs.readdirSync(repoRoot).sort()) {
    if (CORE_SITEMAPS.has(filename) || !CHILD_SITEMAP_PATTERN.test(filename)) continue;
    if (entriesByFilename.has(filename)) continue;

    entriesByFilename.set(filename, {
      loc: `${SITE_ORIGIN}/${filename}`,
      lastmod: filename === "sitemap-commerce.xml" && commerceLastmod
        ? commerceLastmod : latestLastmodFromSitemap(filename),
    });
    console.log(`[generate-sitemaps] Discovered unindexed local child sitemap: ${filename}`);
  }

  return [...entriesByFilename.values()];
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function restoreAdditionalSitemaps(entries) {
  if (!entries.length) return;
  let xml = fs.readFileSync(sitemapIndexPath, "utf8");
  const missing = entries.filter((entry) => !xml.includes(`<loc>${escapeXml(entry.loc)}</loc>`));
  if (!missing.length) return;

  const blocks = missing.map((entry) => [
    "  <sitemap>",
    `    <loc>${escapeXml(entry.loc)}</loc>`,
    ...(entry.lastmod ? [`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`] : []),
    "  </sitemap>",
  ].join("\n"));

  xml = xml.replace(
    "</sitemapindex>",
    `${blocks.join("\n")}\n</sitemapindex>`
  );
  fs.writeFileSync(sitemapIndexPath, xml, "utf8");
  console.log(`[generate-sitemaps] Restored additional sitemap children: ${missing.map((entry) => entry.loc).join(", ")}`);
}

function pruneUnmaterializedRetroHubUrls() {
  if (!fs.existsSync(sitemapPagesPath)) return;
  let xml = fs.readFileSync(sitemapPagesPath, "utf8");
  const pruned = [];

  for (const root of ["retro-events", "amiga-demo-music"]) {
    const indexPath = path.join(repoRoot, root, "index.html");
    if (fs.existsSync(indexPath)) continue;

    const loc = `${SITE_ORIGIN}/${root}/`;
    const pattern = new RegExp(
      `\\s*<url>\\s*<loc>${escapeRegExp(escapeXml(loc))}<\\/loc>[\\s\\S]*?<\\/url>`,
      "g"
    );
    const nextXml = xml.replace(pattern, "");
    if (nextXml !== xml) {
      xml = nextXml;
      pruned.push(loc);
    }
  }

  if (pruned.length) {
    xml = xml.replace(/<urlset([^>]*)>\s*/, "<urlset$1>\n");
    xml = xml.replace(/\n?<\/urlset>\s*$/, "\n</urlset>\n");
    fs.writeFileSync(sitemapPagesPath, xml, "utf8");
    console.log(`[generate-sitemaps] Removed unmaterialized retro hub URLs: ${pruned.join(", ")}`);
  }
}

// The final pass must preserve the established /home.html canonical sitemap
// entry without repeating the SEO-growth HTML/metadata rewrites.
function restoreHomepageCanonicalSitemapEntry() {
  const homePath = path.join(repoRoot, "home.html");
  if (!fs.existsSync(homePath) || !fs.existsSync(sitemapPagesPath)) return;
  const homeHtml = fs.readFileSync(homePath, "utf8");
  const homeCanonical = homeHtml.match(/<link\b[^>]*\brel=["']canonical["'][^>]*\bhref=["']([^"']+)["']/i);
  const expected = `${SITE_ORIGIN}/home.html`;
  if (!homeCanonical || homeCanonical[1] !== expected) {
    fail("Final sitemap pass requires the existing /home.html canonical.");
  }
  const xml = fs.readFileSync(sitemapPagesPath, "utf8");
  const rootEntry = `<loc>${SITE_ORIGIN}/</loc>`;
  const homeEntry = `<loc>${expected}</loc>`;
  if (!xml.includes(rootEntry) && !xml.includes(homeEntry)) {
    fail("Final sitemap pass cannot find the homepage sitemap entry.");
  }
  if (xml.includes(rootEntry)) {
    fs.writeFileSync(sitemapPagesPath, xml.replace(rootEntry, homeEntry), "utf8");
  }
}

const finalPass = process.argv.includes("--final-pass");
// The final pass must only read final HTML and regenerate sitemap XML.
// Composer synchronization rewrites page metadata and invalidates the later
// authoritative SEO opportunity plan; it belongs to the initial pass only.
if (!finalPass) synchronizeComposerArchives();
// The commerce child is curated separately; refresh only its content dates
// before preserving its location and newest date in the regenerated index.
const commerceLastmod = fs.existsSync(path.join(repoRoot, "sitemap-commerce.xml"))
  ? require("../tools/seo/commerce-sitemap-lastmod.js").refreshCommerceSitemapLastmods(repoRoot)
  : null;
const additionalSitemaps = readAdditionalSitemaps(commerceLastmod);
require("../tools/seo/generate-sitemap.js");
pruneUnmaterializedRetroHubUrls();
restoreAdditionalSitemaps(additionalSitemaps);
if (finalPass) restoreHomepageCanonicalSitemapEntry();
// The final pass updates lastmod from final HTML. Re-running SEO growth here
// would undo the later, authoritative SEO opportunity metadata pass.
if (!finalPass) {
  runNodeScript("apply-seo-growth-repair-v4.js");
}
runNodeScript("audit-sitemap-indexability.js");
