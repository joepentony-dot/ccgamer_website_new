import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync, chmodSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { auditArtworkIsolation, auditE11Isolation, classify, isOnlyCodeVersionBump } from "../scripts/classify-dungeon-qualification.mjs";

const old = 'const CODE_CACHE_VERSION = "2026-12-08-public-code-v291";\nconst CACHE_VERSION = "unchanged";\nfetch("/games/games.json");\n';
const next = old.replace("v291", "v292");
test("only the exact anchored public code version literal may change", () => {
  assert.equal(isOnlyCodeVersionBump(old, next), true);
  for (const changed of [
    old, old.replace("v291", "v290"), next + "// comment\n",
    next.replace("fetch(", "otherFetch("), next.replace("unchanged", "different"),
    next.replace("2026-12-08", "2026-13-08"), next.replace("2026-12-08", "2026-12-07"),
    next.replace("const CODE_CACHE_VERSION", "let CODE_CACHE_VERSION"),
    next.replace("v292", "v9007199254740993"), next.replace("\n", "\r\n"),
    next + next.split("\n")[0] + "\n"
  ]) assert.equal(isOnlyCodeVersionBump(old, changed), false, changed);
  assert.equal(isOnlyCodeVersionBump(old + old, next + old), false);
});

function fixture(fn) {
  const dir = mkdtempSync(join(tmpdir(), "ccg-ci-classifier-"));
  const git = args => {
    try { return execFileSync("git", args, { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); }
    catch (error) {
      if (args[0] === "grep" && error.status === 1 && error.stdout === "" && error.stderr === "") return "";
      throw error;
    }
  };
  const commit = message => { git(["add", "-A"]); git(["commit", "-qm", message]); return git(["rev-parse", "HEAD"]).trim(); };
  const write = (path, content) => writeFileSync(join(dir, path), content);
  try {
    git(["init", "-q", "-b", "main"]);
    git(["config", "user.name", "CCG fixture"]); git(["config", "user.email", "fixture@example.invalid"]);
    git(["config", "core.filemode", "true"]);
    write("service-worker.js", old);
    const base = commit("base");
    fn({ dir, git, commit, write, base });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const pr = (git, base, head, checkedOut = head) => classify({ eventName: "pull_request", event: { pull_request: { base: { sha: base }, head: { sha: head } } }, git, checkedOut });
const push = (git, base, head) => classify({ eventName: "push", event: { before: base, after: head }, git, checkedOut: head });

test("fresh PR and push cache-only bump can be exempt; merge candidate is checked", () => fixture(({ git, commit, write, base }) => {
  git(["checkout", "-qb", "feature"]);
  write("service-worker.js", next);
  const head = commit("cache bump");
  assert.equal(pr(git, base, head).mode, "cache-only");
  assert.equal(push(git, base, head).mode, "cache-only");
  git(["checkout", "-q", "main"]);
  git(["merge", "--no-ff", "-qm", "synthetic merge", head]);
  const merge = git(["rev-parse", "HEAD"]).trim();
  assert.equal(pr(git, base, head, merge).mode, "cache-only");
  assert.equal(pr(git, base, head, head).mode, "full");
}));

test("functional, additional, renamed, mode-only and uncertain changes remain full", () => fixture(({ dir, git, commit, write, base }) => {
  write("service-worker.js", next.replace("fetch(", "networkFirst("));
  let head = commit("functional Aliens-style cache change");
  assert.equal(pr(git, base, head).mode, "full");
  git(["reset", "--hard", base]);
  write("service-worker.js", next); write("unrelated.txt", "content");
  head = commit("mixed change");
  assert.equal(pr(git, base, head).mode, "full");
  git(["reset", "--hard", base]);
  write("service-worker.js", next); chmodSync(join(dir, "service-worker.js"), 0o755);
  head = commit("mode change"); assert.equal(pr(git, base, head).mode, "full");
  git(["reset", "--hard", base]);
  git(["mv", "service-worker.js", "renamed.js"]);
  head = commit("rename"); assert.equal(pr(git, base, head).mode, "full");
  assert.equal(pr(git, "f".repeat(40), head).mode, "full");
  assert.equal(pr(git, "0".repeat(40), head).mode, "full");
  assert.equal(classify({ eventName: "workflow_dispatch" }).mode, "full");
  assert.equal(classify({ eventName: "pull_request", event: {}, git }).mode, "full");
  assert.equal(pr(() => { throw new Error("unavailable"); }, base, head).mode, "full");
}));

test("aggregate multi-commit diff and diverged PR fail closed", () => fixture(({ git, commit, write, base }) => {
  git(["checkout", "-qb", "feature"]);
  write("service-worker.js", next); commit("bump");
  write("service-worker.js", next.replace("fetch(", "different("));
  const head = commit("functional follow-up");
  assert.equal(pr(git, base, head).mode, "full");
  git(["checkout", "-q", "main"]);
  write("new-main.txt", "new main");
  const advanced = commit("base advanced");
  git(["checkout", "-q", "feature"]);
  assert.equal(pr(git, advanced, head).mode, "full");
}));

test("Dungeon runtime or classifier/workflow changes always require full", () => fixture(({ dir, git, commit, write, base }) => {
  mkdirSync(join(dir, "arcade/lost-sizzler/js"), { recursive: true });
  write("arcade/lost-sizzler/js/game-main.js", "runtime");
  let head = commit("Dungeon");
  assert.equal(pr(git, base, head).mode, "full");
  git(["reset", "--hard", base]);
  mkdirSync(join(dir, "scripts"), { recursive: true });
  write("service-worker.js", next);
  write("scripts/classify-dungeon-qualification.mjs", "changed classifier");
  head = commit("classifier");
  assert.equal(pr(git, base, head).mode, "full");
}));

const featurePath = "js/easter-eggs/e11/bbs.js";
function e11Baseline({ dir, write, commit }) {
  const sources = [
    "arcade/lost-sizzler/index.html",
    "arcade/lost-sizzler/js/dynamic.js",
    "games/ccg-games/cheeky-commodore-quest/index.html",
    "games/the-lost-sizzler/index.html",
    "js/ccg-supabase-config.js",
    "js/ccg-supabase-client.js",
    "js/ccg-play-maintenance-owner-gate.js",
    "admin/js/config.js",
    "_redirects",
    featurePath,
    ".github/workflows/easter-egg-e11-interactive-archive.yml"
  ];
  for (const path of sources) {
    const slash = path.lastIndexOf("/");
    if (slash >= 0) mkdirSync(join(dir, path.slice(0, slash)), { recursive: true });
    write(path, "// fixture\n");
  }
  write(".github/workflows/easter-egg-e11-interactive-archive.yml", "      - 'js/easter-eggs/e11/**'\n      - 'resources/css/easter-eggs-e11*.css'\nnode scripts/test-easter-egg-e11-expansion.mjs\nnode scripts/test-easter-egg-e3-registry.mjs\n");
  return commit("E11 and Dungeon dependency fixture");
}

test("only existing E11 leaf plus cache bump can reduce six shards on PR", () => fixture(ctx => {
  const base = e11Baseline(ctx);
  const { git, write, commit } = ctx;
  write(featurePath, "// isolated feature change\n");
  write("service-worker.js", next);
  const head = commit("E11 leaf and cache bump");
  assert.equal(auditE11Isolation(git, head).ok, true);
  assert.equal(pr(git, base, head).mode, "e11-leaf-only");
  assert.equal(push(git, base, head).mode, "full");
}));

test("reference evidence, unknown dependencies, shared files and workflow edits fail closed", () => fixture(ctx => {
  const base = e11Baseline(ctx);
  const { git, write, commit } = ctx;
  for (const path of ["js/ccg-global.js", "js/easter-eggs/e11-interactive-archive.js", ".github/workflows/easter-egg-e11-interactive-archive.yml", "arcade/lost-sizzler/js/dynamic.js", "games/games.json"]) {
    git(["reset", "--hard", base]);
    const slash = path.lastIndexOf("/");
    if (slash >= 0) mkdirSync(join(ctx.dir, path.slice(0, slash)), { recursive: true });
    write(path, "// additional change\n");
    write(featurePath, "// feature change\n"); write("service-worker.js", next);
    assert.equal(pr(git, base, commit("mixed change")).mode, "full");
  }
  git(["reset", "--hard", base]);
  write("arcade/lost-sizzler/js/dynamic.js", 'import("/js/easter-eggs/e11/bbs.js");\n');
  const linkedBase = commit("existing runtime dependency");
  write(featurePath, "// changed dependency\n"); write("service-worker.js", next);
  const linkedHead = commit("feature edit");
  assert.equal(auditE11Isolation(git, linkedHead).ok, false);
  assert.equal(pr(git, linkedBase, linkedHead).mode, "full");
  assert.equal(auditE11Isolation(() => { throw new Error("unknown"); }, linkedHead).ok, false);
}));

test("new leaf, deleted leaf and missing owning browser test do not qualify", () => fixture(ctx => {
  const base = e11Baseline(ctx);
  const { git, write, commit } = ctx;
  write("js/easter-eggs/e11/new.js", "// new\n"); write("service-worker.js", next);
  assert.equal(pr(git, base, commit("new leaf")).mode, "full");
  git(["reset", "--hard", base]);
  git(["rm", featurePath]); write("service-worker.js", next);
  assert.equal(pr(git, base, commit("deleted leaf")).mode, "full");
  git(["reset", "--hard", base]);
  write(".github/workflows/easter-egg-e11-interactive-archive.yml", "// no browser test\n");
  const broken = commit("missing coverage");
  write(featurePath, "// leaf edit\n"); write("service-worker.js", next);
  const head = commit("leaf edit");
  assert.equal(pr(git, broken, head).mode, "full");
}));

test("explicit visual baseline overrides cache-only and E11 exemptions without changing other routing", () => fixture(ctx => {
  const base = e11Baseline(ctx);
  const { git, write, commit } = ctx;
  const requested = (head, body) => classify({
    eventName: "pull_request",
    event: { pull_request: { base: { sha: base }, head: { sha: head }, body } },
    git, checkedOut: head
  });
  write("service-worker.js", next);
  const cacheHead = commit("cache bump");
  assert.equal(requested(cacheHead, "[ccg-visual-baseline]").reason, "explicit-visual-baseline");
  assert.equal(requested(cacheHead, "[ccg-visual-baseline]").mode, "full");
  assert.equal(requested(cacheHead, null).mode, "cache-only");
  assert.equal(requested(cacheHead, "ordinary description").mode, "cache-only");
  assert.equal(requested(cacheHead, { unexpected: true }).mode, "full");
  write(featurePath, "// isolated feature change\n");
  const featureHead = commit("E11 leaf and cache bump");
  assert.equal(requested(featureHead, "Capture evidence: [ccg-visual-baseline]").mode, "full");
  assert.equal(requested(featureHead, "Capture evidence: [ccg-visual-baseline]").reason, "explicit-visual-baseline");
  assert.equal(requested(featureHead, null).mode, "e11-leaf-only");
  assert.equal(push(git, base, featureHead).mode, "full");
}));

const artworkPath = "resources/images/thumbnails/all/fixture-art.webp";
const boxPath = "resources/images/games/boxes-3d/fixture-box.png";
function artworkBaseline(ctx) {
  e11Baseline(ctx);
  const { dir, write, commit } = ctx;
  for (const p of [
    artworkPath, boxPath, "arcade/c64-dungeon-carnage/index.html",
    "scripts/build-c64-dungeon-carnage-itch-package.mjs",
    "scripts/verify-c64-dungeon-carnage-itch-browser.mjs"
  ]) {
    mkdirSync(join(dir, p.slice(0, p.lastIndexOf("/"))), { recursive: true });
    write(p, "fixture");
  }
  const imgPaths = ["png", "jpg", "jpeg", "webp"].map(ext => '      - "**/*.' + ext + '"').join("\n");
  const lhPaths = '      - "resources/images/thumbnails/all/**"\n      - "resources/images/games/boxes-3d/**"';
  write(".github/workflows/image-performance-budget.yml", "  pull_request:\n" + imgPaths + "\n  push:\n" + imgPaths + "\npython scripts/image-performance-budget.py\n");
  write(".github/workflows/ccg-lighthouse-protocol.yml", "  pull_request:\n" + lhPaths + "\n  push:\n" + lhPaths + "\nnode scripts/validate-game-performance-contract.mjs --base\n");
  return commit("artwork dependency and owner fixture");
}
test("existing raster artwork plus literal cache bump can reduce heavy shards on PR only", () => fixture(ctx => {
  const base = artworkBaseline(ctx);
  const { git, write, commit } = ctx;
  write(artworkPath, "new artwork"); write(boxPath, "new box"); write("service-worker.js", next);
  const head = commit("existing raster modifications");
  assert.equal(auditArtworkIsolation(git, head, [artworkPath, boxPath]).ok, true);
  assert.equal(pr(git, base, head).mode, "catalogue-artwork-only");
  assert.equal(push(git, base, head).mode, "full");
  assert.equal(classify({eventName:"pull_request",event:{pull_request:{base:{sha:base},head:{sha:head},body:"[ccg-visual-baseline]"}},git,checkedOut:head}).mode,"full");
}));
test("artwork references, missing coverage, mixed paths and non-modifications stay full", () => fixture(ctx => {
  const base = artworkBaseline(ctx);
  const { git, write, commit } = ctx;
  for (const [path, value] of [
    ["arcade/lost-sizzler/js/dynamic.js", 'load("resources/images/thumbnails/all/");'],
    ["arcade/c64-dungeon-carnage/index.html", 'load("fixture-art.webp");'],
    [".github/workflows/image-performance-budget.yml", "// missing coverage"],
    [".github/workflows/ccg-lighthouse-protocol.yml", "// missing coverage"]
  ]) {
    git(["reset", "--hard", base]); write(path, value);
    const linkedBase = commit("dependency or missing owner");
    write(artworkPath, "new art"); write("service-worker.js", next);
    assert.equal(pr(git, linkedBase, commit("art edit")).mode, "full", path);
  }
  git(["reset", "--hard", base]);
  write(artworkPath, "new art"); write("service-worker.js", next); write(featurePath, "mixed E11");
  assert.equal(pr(git, base, commit("mixed feature")).mode, "full");
  git(["reset", "--hard", base]);
  write(artworkPath, "new art"); write("service-worker.js", next);
  mkdirSync(join(ctx.dir,"games"),{recursive:true}); write("games/games.json","[]");
  assert.equal(pr(git, base, commit("metadata")).mode, "full");
  git(["reset", "--hard", base]);
  write("resources/images/thumbnails/all/new.webp","new"); write("service-worker.js", next);
  assert.equal(pr(git, base, commit("new art")).mode, "full");
  git(["reset", "--hard", base]);
  git(["rm",artworkPath]); write("service-worker.js",next);
  assert.equal(pr(git,base,commit("deleted art")).mode,"full");
  git(["reset","--hard",base]);
  write(artworkPath,"new art");write("service-worker.js",next.replace("fetch(","otherFetch("));
  assert.equal(pr(git,base,commit("functional cache")).mode,"full");
  assert.equal(auditArtworkIsolation(()=>{throw Error("missing git")},base,[artworkPath]).ok,false);
}));
