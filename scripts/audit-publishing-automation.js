#!/usr/bin/env node

"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const problems = [];

function read(relativePath) {
  const filePath = path.join(ROOT, relativePath);
  if (!fs.existsSync(filePath)) {
    problems.push(`Missing required file: ${relativePath}`);
    return "";
  }
  return fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
}

function requireText(source, expected, message) {
  if (!source.includes(expected)) problems.push(message);
}

function requirePattern(source, pattern, message) {
  if (!pattern.test(source)) problems.push(message);
}

function forbidText(source, forbidden, message) {
  if (source.includes(forbidden)) problems.push(message);
}

function requireManualValidationOnly(relativePath, description) {
  const source = read(relativePath);
  requireText(source, "workflow_dispatch:", `${description} is missing its manual recovery trigger.`);
  requirePattern(source, /permissions:\s*\n\s*contents:\s*read\b/, `${description} still has write permissions.`);
  if (/^\s{2}push:\s*$/m.test(source)) {
    problems.push(`${description} still has an automatic push trigger.`);
  }
  if (/^\s{2}pull_request:\s*$/m.test(source)) {
    problems.push(`${description} still has an automatic pull_request trigger.`);
  }
  if (/\bgit\s+push\b|\bgh\s+pr\s+(?:create|merge)\b/.test(source)) {
    problems.push(`${description} can still publish generated output.`);
  }
  return source;
}

const gamesPublishing = read(".github/workflows/games-publishing.yml");
requireText(gamesPublishing, '"games/games.json"', "Reliable Games Publishing does not trigger from games/games.json.");
requireText(gamesPublishing, "node scripts/rebuild-games.js", "Reliable Games Publishing does not run the authoritative rebuild command.");
requireText(gamesPublishing, "sitemap.xml", "Reliable Games Publishing does not stage the root sitemap index.");
requireText(gamesPublishing, "sitemap-*.xml", "Reliable Games Publishing does not stage child sitemaps.");
requireText(gamesPublishing, "node scripts/qualify-generated-publishing.mjs", "Reliable Games Publishing bypasses the generated-output independent qualification gate.");
const gamePublishMergeGuard = read("scripts/qualify-generated-publishing.mjs");
requireText(gamePublishMergeGuard, "REQUIRED_VALIDATION_WORKFLOWS", "Generated-output guard does not dispatch independent checks.");
requireText(gamePublishMergeGuard, "codeReviewPassed", "Generated-output guard lost strict exact-head review outside the scoped owner policy.");
requireText(gamePublishMergeGuard, "standingOwnerPolicy", "Generated-output guard lost the scoped owner policy.");
requireText(gamePublishMergeGuard, "reviewEvidenceClear", "Generated-output guard does not require clear GitHub review evidence.");
requireText(gamePublishMergeGuard, "reviewPolicyPassed(repo, finalPull, sha, readReviewEvidence(repo, number))", "Generated-output guard does not recheck the applicable review policy at the final exact-head gate.");
requireText(gamePublishMergeGuard, "currentPullIsSafe", "Generated-output guard lacks fresh-main and head safeguards.");
requireText(gamePublishMergeGuard, "executedRunPassed", "Generated-output guard may accept zero-job or unsuccessful checks.");
requireText(gamePublishMergeGuard, "\"commit-tree\"", "Generated-output guard does not create the pinned-parent merge commit.");
requireText(gamePublishMergeGuard, "refs/heads/main", "Generated-output guard does not atomically push a checked commit to main.");
requireText(gamePublishMergeGuard, "--force-with-lease=refs/heads/", "Generated-output guard no longer uses an atomic lease for branch cleanup.");
requirePattern(gamesPublishing, /permissions:\s*[\s\S]*?actions:\s*write\b/, "Reliable Games Publishing cannot dispatch the authoritative Pages deployment.");
requireText(gamesPublishing, "gh workflow run deploy-github-pages-omega-stable.yml", "Reliable Games Publishing does not dispatch Omega Pages after merging generated output.");
requireText(gamesPublishing, "--ref main", "Reliable Games Publishing does not dispatch Omega Pages from the merged main branch.");

const omegaPages = read(".github/workflows/deploy-github-pages-omega-stable.yml");
requirePattern(omegaPages, /permissions:\s*[\s\S]*?actions:\s*write\b/, "Omega Pages cannot dispatch the custom-domain navigation verifier.");
requireText(omegaPages, "github.event_name == 'workflow_dispatch'", "Omega Pages does not limit the explicit navigation handoff to dispatched deployments.");
requireText(omegaPages, "gh workflow run live-public-navigation.yml", "Dispatched Omega Pages releases do not start custom-domain navigation verification.");
requireText(omegaPages, "--ref main", "Omega Pages does not dispatch navigation verification from current main.");

const rebuildGames = read("scripts/rebuild-games.js");
requireText(rebuildGames, '["integrate-year-platform-discovery.js"]', "The authoritative game rebuild no longer integrates year/platform discovery.");
requireText(rebuildGames, '["generate-sitemaps.js"]', "The authoritative game rebuild no longer regenerates sitemaps.");
requireText(rebuildGames, '["validate-sitemaps.js"]', "The authoritative game rebuild no longer validates sitemaps.");
requireText(rebuildGames, '["prepare-seo-game-routes.js", "--output-root", "."]', "The authoritative game publisher no longer generates canonical pages.");
requireText(rebuildGames, '["link-c64-emulator-games.js"]', "The authoritative game publisher no longer applies approved emulator links.");
requireText(rebuildGames, '["apply-game-review-seo.js"]', "The authoritative game publisher no longer applies review SEO after generation.");
if (!(rebuildGames.indexOf('["prepare-seo-game-routes.js"') < rebuildGames.indexOf('["link-c64-emulator-games.js"]') &&
      rebuildGames.indexOf('["link-c64-emulator-games.js"]') < rebuildGames.indexOf('["apply-game-review-seo.js"]'))) {
  problems.push("Authoritative game generation must precede approved media linking and review SEO.");
}

const seoWorkflow = read(".github/workflows/seo.yml");
requirePattern(seoWorkflow, /^\s{2}push:\s*$/m, "SEO Automation no longer runs on main pushes.");
requireText(seoWorkflow, "node scripts/generate-retro-pages.js", "SEO Automation does not regenerate retro feature pages.");
requireText(seoWorkflow, "npm run generate:video-seo", "SEO Automation does not regenerate game video SEO.");
requireText(seoWorkflow, "npm run generate:retro-video-seo", "SEO Automation does not regenerate retro video SEO.");
requireText(seoWorkflow, "npm run generate:video-library", "SEO Automation does not regenerate the video library.");
requireText(seoWorkflow, "npm run generate:sitemaps", "SEO Automation does not regenerate sitemaps.");
requireText(seoWorkflow, "authoritative_game_publish", "SEO Automation is missing its game-publishing ownership guard.");
requireText(seoWorkflow, "PUBLISH_PATHS=$(awk", "SEO Automation no longer derives ownership from Reliable Games Publishing push paths.");
requireText(seoWorkflow, ".github/workflows/games-publishing.yml", "SEO Automation no longer reads the authoritative game-publishing workflow.");
requireText(seoWorkflow, '[[ "$file" == $pattern ]]', "SEO Automation no longer matches changed files against authoritative publishing path patterns.");
forbidText(seoWorkflow, "gh pr merge", "SEO Automation can still bypass exact-head checks by immediately merging generated output.");
requireText(seoWorkflow, "node scripts/deduplicate-generated-publishing.mjs --seo", "SEO Automation does not deduplicate byte-identical pending generated PRs.");
requireText(seoWorkflow, "--draft", "SEO Automation does not stage generated output as a non-merging draft PR.");
requireText(seoWorkflow, "Created DRAFT generated SEO PR", "SEO Automation no longer records its draft-only release hold.");

requireManualValidationOnly(
  ".github/workflows/build-games-on-games-json-change.yml",
  "Legacy lightweight game builder"
);
requireManualValidationOnly(
  ".github/workflows/generate-collection-stubs.yml",
  "Legacy retro collection stub builder"
);
const priorityWorkflow = requireManualValidationOnly(
  ".github/workflows/priority-genre-navigation-publisher-logos.yml",
  "Legacy priority genre/publisher validator"
);
requireText(priorityWorkflow, "node --check scripts/rebuild-games.js", "Legacy priority validation no longer checks the authoritative rebuild command syntax.");
requireText(priorityWorkflow, "node scripts/apply-priority-discovery-navigation.js", "Legacy priority validation no longer checks its historical migration tooling.");

const manualRetro = read(".github/workflows/rebuild-retro-on-data-change.yml");
requireText(manualRetro, "workflow_dispatch:", "Manual retro recovery workflow is missing workflow_dispatch.");
if (/^\s{2}push:\s*$/m.test(manualRetro)) {
  problems.push("Manual retro recovery workflow unexpectedly has an automatic push trigger.");
}
requireText(manualRetro, "node scripts/generate-retro-pages.js", "Manual retro recovery no longer regenerates retro pages.");
requireText(manualRetro, "node scripts/generate-sitemaps.js", "Manual retro recovery no longer regenerates sitemaps.");

const zzapWorkflow = read(".github/workflows/zzap64-review-links-refresh.yml");
requireText(zzapWorkflow, '"data/zzap64-awards/**"', "Zzap review refresh does not trigger when award-year source data changes.");
requireText(zzapWorkflow, "node scripts/audit-zzap64-awards.js", "Zzap review refresh no longer audits award data.");
requireText(zzapWorkflow, "node scripts/audit-game-badges.js", "Zzap review refresh no longer validates game award badges.");
requireText(zzapWorkflow, "gh pr merge", "Zzap review refresh does not merge generated review-data output.");

const deploy = read(".github/workflows/deploy-github-pages-omega-stable.yml");
requirePattern(deploy, /^\s{2}push:\s*$/m, "GitHub Pages deployment no longer runs on main pushes.");
requireText(deploy, "rsync -a --prune-empty-dirs", "Deployment no longer stages the publisher-completed public pages.");
forbidText(deploy, "node scripts/prepare-seo-game-routes.js --output-root _site", "Deployment overwrites publisher-completed game pages with the generic template.");
requireText(deploy, "validate-seo-game-routes.js --root _site", "Deployment no longer validates staged canonical game pages.");
requireText(deploy, "python3 scripts/ccg_game_page_release_audit.py", "Deployment lacks all-game source/staged SEO and emulator parity checks.");
requireText(deploy, "--media-check", "Deployment parity gate no longer verifies approved media using its owning generator.");
const parityGate = deploy.indexOf("python3 scripts/ccg_game_page_release_audit.py");
if (!(parityGate > deploy.indexOf("node scripts/normalize-public-header-shell.js --root _site --check") &&
      parityGate < deploy.indexOf("uses: actions/upload-pages-artifact@v4"))) {
  problems.push("All-game parity/media checks must run after normalization and before Pages upload.");
}
requireText(deploy, "generate-retro-pages.js --root _site", "Deployment does not materialize retro pages in the public artifact.");
requireText(deploy, "validate-sitemaps.js", "Deployment does not validate sitemap structure before publishing.");
const deployedVerification = deploy.slice(deploy.indexOf("- name: Verify deployed public pages"));
requireText(deployedVerification, "<<< \"$game_body\"", "Deployment verification no longer checks canonical game responses without a pipefail-prone pipeline.");
forbidText(deployedVerification, "printf '%s' \"$game_body\" | grep", "Deployment verification pipes large game responses into grep -q under pipefail.");
forbidText(deployedVerification, "printf '%s' \"$shell_body\" | grep", "Deployment verification pipes large shell responses into grep -q under pipefail.");

const robots = read("robots.txt");
requireText(robots, "User-agent: *", "robots.txt is missing the default crawler group.");
requirePattern(robots, /^Allow:\s*\/$/m, "robots.txt does not explicitly allow the public site.");
requirePattern(robots, /^Disallow:\s*\/admin\/?$/m, "robots.txt does not keep the admin area out of crawling.");
requireText(robots, "Sitemap: https://www.cheekycommodoregamer.co.uk/sitemap.xml", "robots.txt does not advertise the canonical sitemap index.");
[
  "/games",
  "/retro-specials",
  "/retro-events",
  "/amiga-demo-music",
  "/videos",
  "/music",
  "/quiz",
].forEach((publicPath) => {
  if (new RegExp(`^Disallow:\\s*${publicPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:/|$)`, "m").test(robots)) {
    problems.push(`robots.txt blocks public discovery content: ${publicPath}`);
  }
});

const headers = read("_headers");
forbidText(headers, "/games/*\n  X-Robots-Tag: index, follow", "_headers applies an unnecessary blanket index directive to all game routes.");
requireText(headers, "/games/game.html\n  X-Robots-Tag: noindex, follow", "_headers is missing the dynamic game-shell noindex safeguard.");
requireText(headers, "/404.html\n  X-Robots-Tag: noindex, follow", "_headers is missing the 404 noindex safeguard.");

const sitemapGenerator = read("tools/seo/generate-sitemap.js");
requireText(sitemapGenerator, "if (/noindex/i.test(seoMeta.robots))", "Sitemap generation no longer excludes noindex pages.");
requireText(sitemapGenerator, "if (seoMeta.isRedirect)", "Sitemap generation no longer excludes redirect pages.");

const sitemapCoordinator = read("scripts/generate-sitemaps.js");
requireText(sitemapCoordinator, "pruneUnmaterializedRetroHubUrls()", "Sitemap generation no longer removes unmaterialized retro hub roots.");
requireText(sitemapCoordinator, 'runNodeScript("audit-sitemap-indexability.js")', "Sitemap generation does not run the noindex/redirect eligibility audit.");

const sitemapAudit = read("scripts/audit-sitemap-indexability.js");
requireText(sitemapAudit, "includes a ${directive.name}=noindex page", "Sitemap indexability audit is missing its noindex failure guard.");
requireText(sitemapAudit, "includes a meta-refresh redirect page", "Sitemap indexability audit is missing its redirect failure guard.");

const publisherDocs = read("admin/CONTENT_PUBLISHER.md");
requireText(publisherDocs, "Reliable Games Publishing", "Content Publisher documentation no longer identifies the authoritative game workflow.");
requireText(publisherDocs, "SEO Automation", "Content Publisher documentation no longer identifies the authoritative video/SEO workflow.");
requireText(publisherDocs, "data/retro-specials.json", "Content Publisher documentation is missing Retro Specials source ownership.");
requireText(publisherDocs, "data/retro-events.json", "Content Publisher documentation is missing Retro Events source ownership.");
requireText(publisherDocs, "data/amiga-demo-music.json", "Content Publisher documentation is missing Amiga Demo Music source ownership.");

const publisherJs = read("admin/js/content-publisher.js");
requireText(publisherJs, "games-publishing.yml", "Content Publisher no longer monitors Reliable Games Publishing.");
requireText(publisherJs, "seo.yml", "Content Publisher no longer monitors SEO Automation.");
requireText(publisherJs, "data/zzap64-awards/", "Content Publisher no longer writes Zzap award-year source data to the expected directory.");

const reconciler = read("admin/js/content-publisher-status-reconciler.js");
requireText(reconciler, "actions/workflows/games-publishing.yml/runs", "Content Publisher status reconciler no longer targets Reliable Games Publishing.");
requireText(reconciler, "Run authoritative publishing command", "Content Publisher status reconciler is out of sync with the game workflow step names.");

if (problems.length) {
  console.error("Publishing automation and indexing audit failed:");
  problems.forEach((problem) => console.error(` - ${problem}`));
  process.exit(1);
}

console.log("Publishing automation ownership, game/retro/Zzap pipelines, robots, sitemap eligibility and admin workflow contracts passed.");
