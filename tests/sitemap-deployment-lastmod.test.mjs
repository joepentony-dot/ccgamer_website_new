import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const sourceScript = fileURLToPath(new URL("../scripts/preserve-sitemap-lastmods.js", import.meta.url));
const origin = "https://www.cheekycommodoregamer.co.uk";
const block = (tag, url, date) => [
  `  <${tag}>`, `    <loc>${origin}/${url}</loc>`,
  ...(date ? [`    <lastmod>${date}</lastmod>`] : []), `  </${tag}>`,
].join("\n");
const xml = (root, entries) => [
  '<?xml version="1.0" encoding="UTF-8"?>',
  `<${root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
  ...entries, `</${root}>`, "",
].join("\n");
const child = (entries) => xml("urlset", entries.map(([url, date]) => block("url", url, date)));
const index = (entries) => xml("sitemapindex", entries.map(([url, date]) => block("sitemap", url, date)));
const old = "2024-05-10", changed = "2026-12-20", build = "2026-12-21";

function fixture(fn) {
  const source = fs.mkdtempSync(path.join(os.tmpdir(), "ccg-deploy-sitemap-"));
  const stage = path.join(source, "_site");
  const scripts = path.join(stage, "scripts");
  fs.mkdirSync(scripts, { recursive: true });
  const script = path.join(scripts, "preserve-sitemap-lastmods.js");
  fs.copyFileSync(sourceScript, script);
  const read = (root, file) => fs.readFileSync(path.join(root, file), "utf8");
  const write = (root, files) => {
    for (const [file, bytes] of Object.entries(files)) fs.writeFileSync(path.join(root, file), bytes);
  };
  const run = () => execFileSync(process.execPath, [script, "..", "--deployment"], { cwd: stage, encoding: "utf8" });
  try { fn({ source, stage, read, write, run, script }); } finally {
    fs.rmSync(source, { recursive: true, force: true });
  }
}

test("deployment restores exact source dates for unchanged and recently changed URLs, not checkout date", () => {
  fixture(({ source, stage, read, write, run }) => {
    const baseline = {
      "sitemap-pages.xml": child([["home.html", old], ["games/developers/mastertronic/", changed], ["about.html", old]]),
      "sitemap-games.xml": child([["games/1942/", old]]),
      "sitemap.xml": index([["sitemap-pages.xml", changed], ["sitemap-games.xml", old], ["sitemap-commerce.xml", changed]]),
    };
    write(source, baseline);
    write(stage, {
      "sitemap-pages.xml": child([["home.html", build], ["games/developers/mastertronic/", build], ["about.html", build]]),
      "sitemap-games.xml": child([["games/1942/", build]]),
      "sitemap.xml": index([["sitemap-pages.xml", build], ["sitemap-games.xml", build], ["sitemap-commerce.xml", changed]]),
    });
    run();
    for (const [file, bytes] of Object.entries(baseline)) {
      assert.equal(read(stage, file), bytes, file);
      assert.equal(read(source, file), bytes, "source sitemap remains untouched");
    }
    run();
    for (const [file, bytes] of Object.entries(baseline)) assert.equal(read(stage, file), bytes);
  });
});

test("new and removed staged URLs preserve generated inventory but do not invent modification dates", () => {
  fixture(({ source, stage, read, write, run }) => {
    const baseline = {
      "sitemap-pages.xml": child([["home.html", old], ["about.html", ""], ["retired/", changed]]),
      "sitemap-games.xml": child([["games/1942/", changed]]),
      "sitemap.xml": index([["sitemap-pages.xml", changed], ["sitemap-games.xml", changed], ["sitemap-videos.xml", old]]),
    };
    write(source, baseline);
    write(stage, {
      "sitemap-pages.xml": child([["home.html", build], ["about.html", build], ["new-route/", build]]),
      "sitemap-games.xml": child([["games/1942/", ""]]),
      "sitemap.xml": index([["sitemap-pages.xml", build], ["sitemap-games.xml", build], ["sitemap-videos.xml", old]]),
    });
    run();
    assert.equal(read(stage, "sitemap-pages.xml"), child([["home.html", old], ["about.html", ""], ["new-route/", ""]]));
    assert.equal(read(stage, "sitemap-games.xml"), baseline["sitemap-games.xml"]);
    assert.equal(read(stage, "sitemap.xml"), index([["sitemap-pages.xml", ""], ["sitemap-games.xml", changed], ["sitemap-videos.xml", old]]));
    for (const [file, bytes] of Object.entries(baseline)) assert.equal(read(source, file), bytes);
  });
});

test("deployment mode cannot be invoked on the committed source checkout", () => {
  fixture(({ source }) => {
    const sourceScripts = path.join(source, "scripts");
    fs.mkdirSync(sourceScripts);
    const script = path.join(sourceScripts, "preserve-sitemap-lastmods.js");
    fs.copyFileSync(sourceScript, script);
    const failed = spawnSync(process.execPath, [script, ".", "--deployment"], { cwd: source, encoding: "utf8" });
    assert.notEqual(failed.status, 0);
    assert.match(failed.stderr, /requires the source root and its _site staging directory/);
  });
});

test("ordinary publishing restoration still retains new URL dates", () => {
  fixture(({ source, stage, read, write, script }) => {
    write(source, {
      "sitemap-pages.xml": child([["home.html", old]]),
      "sitemap-games.xml": child([["games/1942/", old]]),
      "sitemap.xml": index([["sitemap-pages.xml", old], ["sitemap-games.xml", old]]),
    });
    write(stage, {
      "sitemap-pages.xml": child([["home.html", build], ["new-route/", build]]),
      "sitemap-games.xml": child([["games/1942/", build]]),
      "sitemap.xml": index([["sitemap-pages.xml", build], ["sitemap-games.xml", build]]),
    });
    execFileSync(process.execPath, [script, ".."], { cwd: stage });
    assert.equal(read(stage, "sitemap-pages.xml"), child([["home.html", old], ["new-route/", build]]));
    assert.equal(read(stage, "sitemap.xml"), index([["sitemap-pages.xml", build], ["sitemap-games.xml", old]]));
  });
});

test("Pages deployment restores staged sitemap dates before validation and artifact upload", () => {
  const workflow = fs.readFileSync(new URL("../.github/workflows/deploy-github-pages-omega-stable.yml", import.meta.url), "utf8");
  const generate = workflow.indexOf("(cd _site && node scripts/generate-sitemaps.js)");
  const restore = workflow.indexOf("(cd _site && node scripts/preserve-sitemap-lastmods.js .. --deployment)");
  const validate = workflow.indexOf("(cd _site && node ../scripts/validate-sitemaps.js)");
  const upload = workflow.indexOf("- name: Upload Pages artifact");
  assert.ok(generate >= 0 && restore > generate && validate > restore && upload > validate);
});

test("deployment also restores the independently generated commerce child and index date", () => {
  fixture(({ source, stage, read, write, run }) => {
    const curated = [["support.html", old], ["supporters.html", old], ["thea1200/", changed], ["work-with-ccg.html", old]];
    const baseline = {
      "sitemap-pages.xml": child([["home.html", old]]),
      "sitemap-games.xml": child([["games/1942/", old]]),
      "sitemap-commerce.xml": child(curated),
      "sitemap-videos.xml": "<video-sitemap-owned-by-video-generator/>",
      "sitemap.xml": index([["sitemap-pages.xml", old], ["sitemap-games.xml", old], ["sitemap-commerce.xml", changed], ["sitemap-videos.xml", "2026-11-11"]]),
    };
    write(source, baseline);
    write(stage, {
      ...baseline,
      "sitemap-commerce.xml": child(curated.map(([url]) => [url, build])),
      "sitemap.xml": index([["sitemap-pages.xml", build], ["sitemap-games.xml", build], ["sitemap-commerce.xml", build], ["sitemap-videos.xml", "2026-11-11"]]),
    });
    const result = JSON.parse(run());
    assert.equal(result.commerceLastmodsRestored, 4);
    for (const [file, bytes] of Object.entries(baseline)) {
      assert.equal(read(stage, file), bytes, file);
      assert.equal(read(source, file), bytes);
    }
    assert.equal(JSON.parse(run()).commerceLastmodsRestored, 0);
  });
});

test("deployment fails closed on missing or altered curated commerce inventory", () => {
  fixture(({ source, stage, read, write, run }) => {
    const baseline = {
      "sitemap-pages.xml": child([["home.html", old]]),
      "sitemap-games.xml": child([["games/1942/", old]]),
      "sitemap-commerce.xml": child([["support.html", old], ["thea1200/", changed]]),
      "sitemap.xml": index([["sitemap-pages.xml", old], ["sitemap-games.xml", old], ["sitemap-commerce.xml", changed]]),
    };
    write(source, baseline);
    const { "sitemap-commerce.xml": ignored, ...withoutCommerce } = baseline;
    write(stage, withoutCommerce);
    assert.throws(run, /Commerce sitemap must be present/);
    write(stage, { "sitemap-commerce.xml": child([["support.html", build]]) });
    assert.throws(run, /Staging changed curated commerce sitemap content/);
    assert.equal(read(source, "sitemap-commerce.xml"), baseline["sitemap-commerce.xml"]);
  });
});
