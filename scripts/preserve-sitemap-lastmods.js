#!/usr/bin/env node

"use strict";

const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "..");
const baselineDir = process.argv[2] ? path.resolve(process.argv[2]) : "";
const deploymentMode = process.argv.includes("--deployment");

function readRequired(filePath) {
    if (!fs.existsSync(filePath)) {
        throw new Error(`Missing required sitemap snapshot: ${filePath}`);
    }
    return fs.readFileSync(filePath, "utf8");
}

function extractValue(block, tagName) {
    const match = block.match(new RegExp(`<${tagName}>([\\s\\S]*?)<\\/${tagName}>`, "i"));
    return match ? match[1].trim() : "";
}

function collectLastmods(xml, blockName) {
    const map = new Map();
    const pattern = new RegExp(`<${blockName}>[\\s\\S]*?<\\/${blockName}>`, "gi");
    for (const block of xml.match(pattern) || []) {
        const loc = extractValue(block, "loc");
        const lastmod = extractValue(block, "lastmod");
        if (loc && lastmod) map.set(loc, lastmod);
    }
    return map;
}

// Deployment staging has no source-file Git history. Its generator may assign
// the build date to every entry. Keep committed dates, and omit optional dates
// when the source sitemap cannot establish them (rather than manufacture one).
function setLastmod(block, value) {
    const pattern = /<lastmod>[\s\S]*?<\/lastmod>/i;
    if (!value) return block.replace(/\s*<lastmod>[\s\S]*?<\/lastmod>/i, "");
    if (pattern.test(block)) return block.replace(pattern, `<lastmod>${value}</lastmod>`);
    return block.replace(/<\/loc>/i, `</loc>\n    <lastmod>${value}</lastmod>`);
}

function restoreExistingEntries(fileName, blockName) {
    const baselinePath = path.join(baselineDir, fileName);
    const currentPath = path.join(repoRoot, fileName);
    const baseline = readRequired(baselinePath);
    const generated = readRequired(currentPath);
    const baselineLastmods = collectLastmods(baseline, blockName);
    const pattern = new RegExp(`<${blockName}>[\\s\\S]*?<\\/${blockName}>`, "gi");
    let restoredCount = 0;

    const next = generated.replace(pattern, (block) => {
        const loc = extractValue(block, "loc");
        const oldLastmod = baselineLastmods.get(loc);
        if (deploymentMode) {
            const updated = setLastmod(block, oldLastmod || "");
            if (updated !== block) restoredCount += 1;
            return updated;
        }
        if (!oldLastmod) return block;

        const currentLastmod = extractValue(block, "lastmod");
        if (!currentLastmod || currentLastmod === oldLastmod) return block;
        restoredCount += 1;
        return block.replace(
            /<lastmod>[\s\S]*?<\/lastmod>/i,
            `<lastmod>${oldLastmod}</lastmod>`
        );
    });

    fs.writeFileSync(currentPath, next, "utf8");
    return {
        changedFromBaseline: next !== baseline,
        restoredCount
    };
}

function restoreSitemapIndex(pagesChanged, gamesChanged, commerceChanged = null) {
    const fileName = "sitemap.xml";
    const baseline = readRequired(path.join(baselineDir, fileName));
    const currentPath = path.join(repoRoot, fileName);
    const generated = readRequired(currentPath);
    const baselineLastmods = collectLastmods(baseline, "sitemap");
    const pattern = /<sitemap>[\s\S]*?<\/sitemap>/gi;
    let restoredCount = 0;

    const next = generated.replace(pattern, (block) => {
        const loc = extractValue(block, "loc");
        const commerceChild = commerceChanged !== null && loc.endsWith("/sitemap-commerce.xml");
        const authoritativeChild = loc.endsWith("/sitemap-pages.xml") || loc.endsWith("/sitemap-games.xml") || commerceChild;
        const childChanged = loc.endsWith("/sitemap-pages.xml")
            ? pagesChanged
            : loc.endsWith("/sitemap-games.xml")
                ? gamesChanged
                : commerceChild ? commerceChanged : true;
        if (deploymentMode && authoritativeChild) {
            // A regenerated child that is not byte-identical to its committed
            // snapshot has no authoritative sitemap publication date yet.
            const updated = setLastmod(block, childChanged ? "" : (baselineLastmods.get(loc) || ""));
            if (updated !== block) restoredCount += 1;
            return updated;
        }
        if (childChanged) return block;

        const oldLastmod = baselineLastmods.get(loc);
        const currentLastmod = extractValue(block, "lastmod");
        if (!oldLastmod || !currentLastmod || oldLastmod === currentLastmod) return block;
        restoredCount += 1;
        return block.replace(
            /<lastmod>[\s\S]*?<\/lastmod>/i,
            `<lastmod>${oldLastmod}</lastmod>`
        );
    });

    fs.writeFileSync(currentPath, next, "utf8");
    return restoredCount;
}

function main() {
    if (!baselineDir || !fs.existsSync(baselineDir)) {
        throw new Error("Usage: node scripts/preserve-sitemap-lastmods.js <baseline-sitemap-directory>");
    }

    // Keep the deployment override restricted to a disposable staged tree.
    if (deploymentMode && path.relative(baselineDir, repoRoot) !== "_site") {
        throw new Error("Deployment sitemap restoration requires the source root and its _site staging directory.");
    }

    const pages = restoreExistingEntries("sitemap-pages.xml", "url");
    const games = restoreExistingEntries("sitemap-games.xml", "url");
    // Commerce is a curated child. Its authoritative generator may also run
    // under _site, where source Git history is unavailable. Restore its dates
    // from the source snapshot, but never allow staging to change its inventory.
    let commerce = null;
    if (deploymentMode) {
        const file = "sitemap-commerce.xml";
        const sourceExists = fs.existsSync(path.join(baselineDir, file));
        const stageExists = fs.existsSync(path.join(repoRoot, file));
        if (sourceExists !== stageExists) {
            throw new Error("Commerce sitemap must be present in both source and staging, or neither.");
        }
        if (sourceExists) {
            commerce = restoreExistingEntries(file, "url");
            if (commerce.changedFromBaseline) {
                throw new Error("Staging changed curated commerce sitemap content beyond its modification dates.");
            }
        }
    }
    const indexRestored = restoreSitemapIndex(pages.changedFromBaseline, games.changedFromBaseline, commerce?.changedFromBaseline ?? null);

    console.log(JSON.stringify({
        pagesLastmodsRestored: pages.restoredCount,
        gamesLastmodsRestored: games.restoredCount,
        ...(commerce ? { commerceLastmodsRestored: commerce.restoredCount } : {}),
        sitemapIndexLastmodsRestored: indexRestored,
        pagesChangedFromBaseline: pages.changedFromBaseline,
        gamesChangedFromBaseline: games.changedFromBaseline
    }, null, 2));
}

main();
