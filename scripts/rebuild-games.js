#!/usr/bin/env node

"use strict";

const path = require("path");
const { spawnSync } = require("child_process");

const repoRoot = process.env.CCG_REPO_ROOT
  ? path.resolve(process.env.CCG_REPO_ROOT)
  : path.resolve(__dirname, "..");

const steps = [
  ["validate-games-source.js"],
  ["c64/rebuild-catalogue-metadata.mjs"],
  ["build-game-description-enrichments.js"],
  ["audit-game-manuals.js"],
  ["build-magazine-review-chunks.js"],
  ["audit-magazine-review-coverage.js"],
  ["ensure-manual-viewer-polish.js", "--root", ".", "--template-only"],
  ["build-games.js"],
  ["enforce-manual-only-game-pages.js"],
  ["prepare-seo-game-routes.js", "--output-root", "."],
  ["link-c64-emulator-games.js"],
  ["c64-play-links/publish-adapter.cjs"],
  ["apply-game-review-seo.js"],
  ["ensure-magazine-review-runtime.js"],
  ["ensure-manual-viewer-polish.js", "--root", "."],
  ["prepare-seo-genre-links.js", "--root", "."],
  ["upgrade-category-pages.js"],
  ["validate-secondary-publisher-credits.js"],
  ["apply-publisher-evidence-overrides.js"],
  ["generate-publisher-pages.js"],
  ["apply-publisher-logos.js"],
  ["validate-publisher-logo-output.js"],
  ["mark-rerelease-publishers.js"],
  ["materialize-publisher-histories-tolerant.js"],
  ["link-publisher-strength-genres.js"],
  ["ensure-publisher-history-runtime.js"],
  ["audit-publisher-seo-evidence-tolerant.js"],
  ["generate-developer-pages.js"],
  ["generate-composer-pages.js"],
  ["generate-year-platform-pages.js"],
  ["integrate-year-platform-discovery.js"],
  ["upgrade-games-index.js"],
  ["generate-retro-pages.js"],
  ["generate-video-seo.js"],
  ["generate-retro-video-seo.js"],
  ["generate-video-library.js"],
  ["inject-retro-manual-schema.js"],
  ["generate-legacy-seo-redirects.js"],
  ["ensure-secondary-publisher-runtime.js"],
  ["ensure-downloads-discovery-links.js"],
  ["generate-downloads-page.js"],
  ["update-downloads-static-pages.js"],
  ["validate-downloads-page.js"],
  ["generate-sitemaps.js"],
  ["apply-seo-opportunity-plan.js"],
  ["apply-game-video-overrides.js"],
  ["ensure-magazine-review-runtime.js"],
  ["validate-materialized-magazine-reviews.js"],
  // Refresh dates against final HTML without reapplying SEO growth rewrites.
  ["generate-sitemaps.js", "--final-pass"],
  ["validate-sitemaps.js"],
  ["validate-legacy-seo-redirects.js"],
  ["validate-video-seo.js"],
  ["validate-game-review-seo.js"],
  ["validate-retro-video-seo.js"],
  ["validate-video-library.js"],
  ["apply-seo-opportunity-plan.js", "--check"],
  ["verify-seo.mjs"],
  ["validate-seo-game-routes.js", "--root", "."],
  ["validate-seo-genre-links.js", "--root", "."],
  ["validate-year-platform-discovery.js"],
  ["upgrade-games-index.js", "--check"],
  ["c64/rebuild-catalogue-metadata.mjs", "--check"],
  ["upgrade-category-pages.js", "--check"],
  ["enforce-manual-only-game-pages.js", "--check"],
  ["ensure-magazine-review-runtime.js", "--check"],
  ["ensure-secondary-publisher-runtime.js", "--check"],
  ["ensure-publisher-history-runtime.js", "--check"],
  ["ensure-manual-viewer-polish.js", "--root", ".", "--check"],
  ["validate-downloads-page.js"],
  ["link-c64-emulator-games.js", "--check"],
  ["c64-play-links/publish-adapter.cjs", "--check"],
  ["validate-game-performance-contract.mjs", "--require-generated"],
  ["normalize-public-header-shell.js", "--root", ".", "--check"],
];

function fail(message) {
  console.error(`[rebuild-games] ${message}`);
  if (process.env.GITHUB_ACTIONS === "true") {
    const safeMessage = String(message || "Reliable Games Publishing failed")
      .replace(/%/g, "%25")
      .replace(/\r/g, "%0D")
      .replace(/\n/g, "%0A");
    console.error(`::error title=Reliable Games Publishing::${safeMessage}`);
  }
  process.exit(1);
}

function runNodeScript(scriptName, args = []) {
  const scriptPath = path.join(__dirname, scriptName);
  console.log(`[rebuild-games] START ${scriptName}${args.length ? ` ${args.join(" ")}` : ""}`);
  const result = spawnSync(process.execPath, [scriptPath, ...args], {
    cwd: repoRoot,
    stdio: "inherit",
    env: { ...process.env, CCG_REPO_ROOT: repoRoot },
  });
  if (result.status !== 0) fail(`${scriptName} failed with status ${result.status ?? 1}.`);
  console.log(`[rebuild-games] PASS ${scriptName}`);
}

function main() {
  console.log(`[rebuild-games] Publishing from ${repoRoot}`);
  for (const [scriptName, ...args] of steps) runNodeScript(scriptName, args);
  console.log(`[rebuild-games] Complete publishing chain passed (${steps.length} steps).`);
}

if (require.main === module) main();

module.exports = { steps };
