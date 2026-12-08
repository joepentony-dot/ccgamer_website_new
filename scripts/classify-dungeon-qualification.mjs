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
    if (parts.length !== 3 || parts[1] !== "service-worker.js" || parts[2] !== "" ||
        !/^:100644 100644 [a-f0-9]{40} [a-f0-9]{40} M$/.test(parts[0])) return full("not-exactly-one-regular-worker-modification", evidence);
    const before = git(["show", base + ":service-worker.js"]);
    const after = git(["show", head + ":service-worker.js"]);
    if (!isOnlyCodeVersionBump(before, after)) return full("functional-or-unproven-worker-change", evidence);
    return { mode: "cache-only", reason: "exact-code-version-literal-only", ...evidence };
  } catch {
    return full("git-or-classification-error");
  }
}

function run() {
  let result;
  try {
    const git = args => {
      const bytes = execFileSync("git", ["--no-replace-objects", ...args], { maxBuffer: 16 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"], timeout: 30000 });
      const decoded = bytes.toString("utf8");
      if (!Buffer.from(decoded, "utf8").equals(bytes)) throw new Error("invalid UTF-8");
      return decoded;
    };
    const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
    result = classify({ eventName: process.env.GITHUB_EVENT_NAME, event, git, checkedOut: process.env.GITHUB_SHA });
  } catch {
    result = full("missing-event-or-classifier-input");
  }
  console.log(JSON.stringify(result));
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, "mode=" + result.mode + "\nreason=" + result.reason + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run();
