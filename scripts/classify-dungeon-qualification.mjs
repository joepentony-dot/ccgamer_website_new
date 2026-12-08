import { execFileSync } from "node:child_process";
import { readFileSync, appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const SHA = /^[a-f0-9]{40}$/;
const VERSION = /^const CODE_CACHE_VERSION = "(20\d{2}-\d{2}-\d{2})-public-code-v([1-9]\d*)";$/;
const full = (reason, evidence = {}) => ({ mode: "full", reason, ...evidence });

function versionInfo(source) {
  const lines = source.split("\n");
  const indices = lines.map((line, i) => VERSION.test(line) ? i : -1).filter(i => i >= 0);
  if (indices.length !== 1) return null;
  const index = indices[0];
  const match = VERSION.exec(lines[index]);
  const date = match[1], number = Number(match[2]);
  const parsed = new Date(date + "T00:00:00.000Z");
  if (!Number.isSafeInteger(number) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return null;
  lines[index] = "const CODE_CACHE_VERSION = <exact-version-literal>;";
  return { date, number, normalized: lines.join("\n") };
}

export function isOnlyCodeVersionBump(before, after) {
  if (typeof before !== "string" || typeof after !== "string") return false;
  const a = versionInfo(before), b = versionInfo(after);
  return Boolean(a && b && a.normalized === b.normalized && b.number > a.number && b.date >= a.date);
}


const E11_LEAVES = new Set([
  ...["bbs","bedrooms","common","cracktro","daglish","disk-error","document-viewer","drive-1541","guru","kickstart","modem","nightmare","sid-lab","sprite-editor","workbench"].map(name => "js/easter-eggs/e11/" + name + ".js"),
  ...["","-core","-terminals","-machines","-amiga","-tools","-demo","-premium"].map(name => "resources/css/easter-eggs-e11" + name + ".css")
]);
const E11_AUDIT_ROOTS = [
  "arcade/lost-sizzler",
  "games/ccg-games/cheeky-commodore-quest/index.html",
  "games/the-lost-sizzler/index.html",
  "js/ccg-supabase-config.js",
  "js/ccg-supabase-client.js",
  "js/ccg-play-maintenance-owner-gate.js",
  "admin/js/config.js",
  "service-worker.js",
  "_redirects"
];
const E11_OWNER = ".github/workflows/easter-egg-e11-interactive-archive.yml";

// Conservative reference screen, not a general-purpose dependency resolver.
// Scan the full canonical game tree, including dynamically loaded game files.
// Focused Dungeon browser tests still run; only the six heavy shards may omit
// Chromium. Unproven shared-global changes and main pushes remain full.
export function auditE11Isolation(git, sha) {
  try {
    if (typeof sha !== "string" || !SHA.test(sha)) return { ok: false, reason: "invalid-audit-sha" };
    for (const path of E11_AUDIT_ROOTS) {
      const type = git(["cat-file", "-t", sha + ":" + path]).trim();
      if (type !== (path === "arcade/lost-sizzler" ? "tree" : "blob")) return { ok: false, reason: "missing-or-unexpected-audit-root" };
    }
    const owner = git(["show", sha + ":" + E11_OWNER]);
    if (!owner.includes("      - 'js/easter-eggs/e11/**'") ||
        !owner.includes("      - 'resources/css/easter-eggs-e11*.css'") ||
        !owner.includes("node scripts/test-easter-egg-e11-expansion.mjs") ||
        !owner.includes("node scripts/test-easter-egg-e3-registry.mjs")) return { ok: false, reason: "owning-feature-coverage-unproven" };
    // -I ignores binary assets, -l reports only matching tracked file paths.
    // Exit 1 with empty stdout/stderr is the only accepted no-match result.
    const hits = git(["grep", "-I", "-l", "-i", "-E", "easter[-_]eggs|ccg-global[.]js|e11-interactive-archive", sha, "--", ...E11_AUDIT_ROOTS]);
    if (hits.trim()) return { ok: false, reason: "possible-dungeon-feature-reference" };
    return { ok: true, reason: "no-literal-feature-reference-in-audited-roots" };
  } catch {
    return { ok: false, reason: "dependency-audit-unavailable" };
  }
}

// Only existing regular raster leaf edits; no catalogue records or generated pages.
const ARTWORK_LEAF = /^resources\/images\/(?:thumbnails\/all|games\/boxes-3d)\/[A-Za-z0-9][A-Za-z0-9_.-]*\.(?:png|jpg|jpeg|webp)$/;
const ARTWORK_ROOTS = [...E11_AUDIT_ROOTS,
  "arcade/c64-dungeon-carnage",
  "scripts/build-c64-dungeon-carnage-itch-package.mjs",
  "scripts/verify-c64-dungeon-carnage-itch-browser.mjs"
];
const ARTWORK_OWNER = ".github/workflows/image-performance-budget.yml";
const LIGHTHOUSE_OWNER = ".github/workflows/ccg-lighthouse-protocol.yml";
const ARTWORK_DIRS = new Set(["arcade/lost-sizzler", "arcade/c64-dungeon-carnage"]);

// Conservative tracked-source reference screen; it is not a general dependency
// resolver. A hit, missing source, unknown path or failed command means full.
export function auditArtworkIsolation(git, sha, files = []) {
  try {
    if (typeof sha !== "string" || !SHA.test(sha) || !Array.isArray(files) ||
        files.length > 20 || !files.every(path => ARTWORK_LEAF.test(path))) return { ok: false, reason: "invalid-artwork-audit-input" };
    for (const path of ARTWORK_ROOTS) {
      const type = git(["cat-file", "-t", sha + ":" + path]).trim();
      if (type !== (ARTWORK_DIRS.has(path) ? "tree" : "blob")) return { ok: false, reason: "missing-artwork-audit-root" };
    }
    const owner = git(["show", sha + ":" + ARTWORK_OWNER]);
    const lighthouse = git(["show", sha + ":" + LIGHTHOUSE_OWNER]);
    const hasBoth = (source, literal) => source.split(literal).length >= 3;
    if (!owner.includes("  pull_request:") || !owner.includes("  push:") ||
        !["png", "jpg", "jpeg", "webp"].every(ext => hasBoth(owner, '      - "**/*.' + ext + '"')) ||
        !owner.includes("python scripts/image-performance-budget.py") ||
        !lighthouse.includes("  pull_request:") || !lighthouse.includes("  push:") ||
        !hasBoth(lighthouse, '      - "resources/images/thumbnails/all/**"') ||
        !hasBoth(lighthouse, '      - "resources/images/games/boxes-3d/**"') ||
        !lighthouse.includes("node scripts/validate-game-performance-contract.mjs --base")) return { ok: false, reason: "artwork-owner-coverage-unproven" };
    const hits = git(["grep", "-I", "-l", "-i", "-E", "thumbnails|boxes-3d", sha, "--", ...ARTWORK_ROOTS]);
    if (hits.trim()) return { ok: false, reason: "possible-dungeon-artwork-reference", hits: hits.trim().split("\n").slice(0, 12) };
    if (files.length) {
      const names = [...new Set(files.map(path => path.split("/").at(-1)))];
      const exact = git(["grep", "-I", "-l", "-i", "-F", ...names.flatMap(name => ["-e", name]), sha, "--", ...ARTWORK_ROOTS]);
      if (exact.trim()) return { ok: false, reason: "possible-dungeon-artwork-filename-reference", hits: exact.trim().split("\n").slice(0, 12) };
    }
    return { ok: true, reason: "no-literal-artwork-reference-in-audited-roots" };
  } catch {
    return { ok: false, reason: "artwork-dependency-audit-unavailable" };
  }
}

export function classify({ eventName, event, git, checkedOut }) {
  try {
    let base, head;
    if (eventName === "pull_request") {
      base = event?.pull_request?.base?.sha;
      head = event?.pull_request?.head?.sha;
    } else if (eventName === "push") {
      base = event?.before;
      head = event?.after;
    } else return full("manual-or-unsupported-event");

    const evidence = { base, head, checkedOut };
    if (![base, head, checkedOut].every(value => typeof value === "string" && SHA.test(value) && !/^0+$/.test(value))) return full("missing-or-invalid-sha");
    // An explicit visual-baseline request must never take a reduced browser path.
    if (eventName === "pull_request") {
      const body = event?.pull_request?.body;
      if (body != null && typeof body !== "string") return full("invalid-pr-body", evidence);
      if (typeof body === "string" && body.includes("[ccg-visual-baseline]")) return full("explicit-visual-baseline", evidence);
    }
    if (base === head) return full("empty-change", evidence);
    const mergeBases = git(["merge-base", "--all", base, head]).trim().split(/\s+/);
    // Restrict exemption to a fresh base. Diverged or multiple merge bases are
    // deliberately full qualification, even if a three-dot diff looks harmless.
    if (mergeBases.length !== 1 || mergeBases[0] !== base) return full("base-not-ancestor-or-ambiguous", evidence);
    if (git(["rev-parse", "HEAD"]).trim() !== checkedOut) return full("checkout-sha-mismatch", evidence);
    if (checkedOut !== head) {
      if (eventName !== "pull_request") return full("push-checkout-mismatch", evidence);
      const parents = git(["show", "-s", "--format=%P", checkedOut]).trim();
      if (parents !== base + " " + head) return full("unexpected-pr-merge-parents", evidence);
      if (git(["rev-parse", checkedOut + "^{tree}"]).trim() !== git(["rev-parse", head + "^{tree}"]).trim()) return full("pr-merge-tree-mismatch", evidence);
    }
    const diff = git(["diff", "--raw", "-z", "--no-renames", "--no-abbrev", "--no-ext-diff", base, head, "--"]);
    const parts = diff.split("\0");
    if (parts.length < 3 || parts.length % 2 !== 1 || parts.at(-1) !== "") return full("malformed-raw-diff", evidence);
    const changed = [];
    for (let i = 0; i < parts.length - 1; i += 2) {
      if (!/^:100644 100644 [a-f0-9]{40} [a-f0-9]{40} M$/.test(parts[i])) return full("not-regular-modifications", evidence);
      changed.push(parts[i + 1]);
    }
    if (new Set(changed).size !== changed.length || !changed.includes("service-worker.js")) return full("missing-worker-or-duplicate-path", evidence);
    const featureFiles = changed.filter(path => path !== "service-worker.js");
    const artwork = featureFiles.length > 0 && featureFiles.length <= 20 && featureFiles.every(path => ARTWORK_LEAF.test(path));
    const e11 = featureFiles.length > 0 && featureFiles.every(path => E11_LEAVES.has(path));
    if (featureFiles.length && (eventName !== "pull_request" || (!e11 && !artwork))) return full("unproven-feature-or-push-change", evidence);
    const before = git(["show", base + ":service-worker.js"]);
    const after = git(["show", head + ":service-worker.js"]);
    if (!isOnlyCodeVersionBump(before, after)) return full("functional-or-unproven-worker-change", evidence);
    if (artwork) {
      const audit = auditArtworkIsolation(git, head, featureFiles);
      if (!audit.ok) return full(audit.reason, { ...evidence, hits: audit.hits });
      return { mode: "catalogue-artwork-only", reason: "artwork-and-cache-bump-with-focused-browser-retained", ...evidence, featureFiles, audit: audit.reason };
    }
    if (e11) {
      const audit = auditE11Isolation(git, head);
      if (!audit.ok) return full(audit.reason, evidence);
      return { mode: "e11-leaf-only", reason: "e11-leaf-and-cache-bump-with-focused-browser-retained", ...evidence, featureFiles, audit: audit.reason };
    }
    return { mode: "cache-only", reason: "exact-code-version-literal-only", ...evidence };
  } catch {
    return full("git-or-classification-error");
  }
}

function run() {
  let result;
  try {
    const git = args => {
      let bytes;
      try {
        bytes = execFileSync("git", ["--no-replace-objects", ...args], { maxBuffer: 16 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"], timeout: 30000 });
      } catch (error) {
        if (args[0] === "grep" && error.status === 1 && error.stdout?.length === 0 && error.stderr?.length === 0) return "";
        throw error;
      }
      const decoded = bytes.toString("utf8");
      if (!Buffer.from(decoded, "utf8").equals(bytes)) throw new Error("invalid UTF-8");
      return decoded;
    };
    const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
    result = classify({ eventName: process.env.GITHUB_EVENT_NAME, event, git, checkedOut: process.env.GITHUB_SHA });
    console.log(JSON.stringify({ e11ReferenceAudit: auditE11Isolation(git, process.env.GITHUB_SHA), artworkReferenceAudit: auditArtworkIsolation(git, process.env.GITHUB_SHA), checkedOut: process.env.GITHUB_SHA }));
  } catch {
    result = full("missing-event-or-classifier-input");
  }
  console.log(JSON.stringify(result));
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, "mode=" + result.mode + "\nreason=" + result.reason + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run();
