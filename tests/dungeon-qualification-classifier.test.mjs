import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync, chmodSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { classify, isOnlyCodeVersionBump } from "../scripts/classify-dungeon-qualification.mjs";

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
  const git = args => execFileSync("git", args, { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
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
