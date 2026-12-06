#!/usr/bin/env node
/*
 * Avoid opening a new generated-output PR when an existing open PR already
 * contains the exact same complete patch. This is a conservative equality
 * check, not permission to merge or to ignore a changed sitemap/SEO record.
 * Failure to inspect an eligible branch aborts publishing rather than
 * guessing that it is safe to create another PR.
 */
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const GENERATED_BRANCH = /^automation\/games-publishing-\d+-\d+$/;
export const GENERATED_TITLE = "Publish generated game archive output";
export const SEO_GENERATED_BRANCH = /^automation\/seo-\d+-\d+$/;
export const SEO_GENERATED_TITLE = "Auto-update generated SEO and video pages";

export function findEquivalentGeneratedPr(pulls, stagedPatch, patchForPr, owner, options = {}) {
  const branchPattern = options.branchPattern || GENERATED_BRANCH;
  const title = options.title || GENERATED_TITLE;
  if (!Array.isArray(pulls) || typeof stagedPatch !== "string" ||
      !stagedPatch.includes("diff --git ") ||
      typeof patchForPr !== "function" || !owner) return null;

  const candidates = pulls.filter(pr =>
    pr.title === title &&
    branchPattern.test(pr.headRefName || "") &&
    pr.headRepositoryOwner?.login === owner &&
    pr.baseRefName === "main" &&
    Number.isSafeInteger(pr.number) && pr.number > 0
  ).sort((a, b) => b.number - a.number);

  for (const pr of candidates) {
    const patch = patchForPr(pr);
    if (patch === stagedPatch ||
        (options.allowSeoTimestampRefresh === true &&
          seoPatchesEqualExceptTimestamp(patch, stagedPatch))) return pr;
  }
  return null;
}

// A refreshed YouTube sync should not open an additional SEO draft when only
// the generated metadata timestamp (and its derived Git blob hash) changed.
// Every other patch byte, including the old blob hash, remains exact.
export function seoPatchesEqualExceptTimestamp(candidate, staged) {
  if (typeof candidate !== "string" || typeof staged !== "string" ||
      !candidate.includes("diff --git ") || !staged.includes("diff --git ")) return false;
  if (candidate === staged) return true;
  const normalize = patch => {
    let inVideoMetadata = false, removed = 0, added = 0, blobIndexes = 0;
    const lines = patch.split("\n").map(line => {
      if (line.startsWith("diff --git ")) {
        inVideoMetadata = line === "diff --git a/data/video-metadata.json b/data/video-metadata.json";
      }
      if (!inVideoMetadata) return line;
      // A one-field timestamp refresh changes the Git postimage object ID.
      // Keep the preimage ID and every other file's index byte-for-byte.
      const index = line.match(/^index ([a-f0-9]{40})\.\.[a-f0-9]{40}(\s+\d{6})?$/);
      if (index) {
        blobIndexes++;
        return "index " + index[1] + "..<generated-blob>" + (index[2] || "");
      }
      const match = line.match(/^([+-]\s*"updatedAt":\s*")\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z(",?\s*)$/);
      if (!match) return line;
      if (line.startsWith("+")) added++;
      else removed++;
      return match[1] + "<generated-refresh>" + match[2];
    });
    return {patch: lines.join("\n"), removed, added, blobIndexes};
  };
  const left = normalize(candidate), right = normalize(staged);
  return left.added === 1 && left.removed === 1 && left.blobIndexes === 1 &&
    right.added === 1 && right.removed === 1 && right.blobIndexes === 1 &&
    left.patch === right.patch;
}


// Compare full fresh-main postimages, not partial hunks. Only date churn
// associated with exactly identical, substantively changed HTML is ignored.
export function seoRefreshPostimagesEqual(base,left,right) {
  const keys=[...new Set([...left.keys(),...right.keys()])];
  const origin="https://www.cheekycommodoregamer.co.uk";
  if (!keys.length||keys.some(k=>!base.has(k))) return false;
  const get=(map,k)=>map.has(k)?map.get(k):base.get(k);
  const equal=new Set(keys.filter(k=>get(left,k)===get(right,k)));
  const pages=new Set([...equal].filter(k=>k.endsWith(".html")&&left.has(k)&&right.has(k)&&get(left,k)!==base.get(k)).map(k=>origin+"/"+(k.endsWith("/index.html")?k.slice(0,-10):k)));
  if (!pages.size) return false;
  const day=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
  function meta(s) {
    try{
      const value=JSON.parse(s).updatedAt;
      if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value)||!day(value.slice(0,10))||Number.isNaN(Date.parse(value)))return null;
      const re=/^  "updatedAt": "[^"]+",?$/gm;
      if([...s.matchAll(re)].length!==1||!s.includes('"updatedAt": "'+value+'"'))return null;
      return s.replace(re,'  "updatedAt": "<refresh>",');
    }catch{return null;}
  }
  const metadata="data/video-metadata.json";
  if(keys.includes(metadata)&&!equal.has(metadata)){
    const a=meta(get(left,metadata)),b=meta(get(right,metadata));
    if(a===null||a!==b||!left.has(metadata)||!right.has(metadata))return false;
    equal.add(metadata);
  }
  function xml(s,tag,allowed){
    let invalid=false;const seen=new Set();
    const result=s.replace(new RegExp("<"+tag+">([\\s\\S]*?)<\\/"+tag+">","g"),(block,body)=>{
      const locs=[...body.matchAll(/<loc>([^<]+)<\/loc>/g)];
      if(locs.length!==1||seen.has(locs[0][1])){invalid=true;return block;}
      const loc=locs[0][1];seen.add(loc);
      if(!allowed.has(loc))return block;
      const dates=[...body.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)];
      if(dates.length!==1||!day(dates[0][1])){invalid=true;return block;}
      return block.replace(dates[0][0],"<lastmod><refresh></lastmod>");
    });
    return invalid||!seen.size?null:result;
  }
  const children=new Set();
  for(const k of keys){
    if(equal.has(k)||k==="sitemap.xml")continue;
    if(!["sitemap-pages.xml","sitemap-games.xml"].includes(k))return false;
    const a=xml(get(left,k),"url",pages),b=xml(get(right,k),"url",pages);
    if(a===null||a!==b)return false;
    equal.add(k);children.add(origin+"/"+k);
  }
  if(keys.includes("sitemap.xml")&&!equal.has("sitemap.xml")){
    const a=xml(get(left,"sitemap.xml"),"sitemap",children),b=xml(get(right,"sitemap.xml"),"sitemap",children);
    if(a===null||a!==b)return false;
    equal.add("sitemap.xml");
  }
  return keys.every(k=>equal.has(k));
}
function freshSeoPostimagesMatch(main,sha){
  function paths(args){
    const raw=run("git",["diff","--raw","--no-abbrev","--no-renames","-z",...args]).split("\0");
    if(raw.pop()!==""||raw.length%2)return null;
    const files=[];
    for(let i=0;i<raw.length;i+=2){
      if(!/^:100644 100644 [a-f0-9]{40} [a-f0-9]{40} M$/.test(raw[i])||
         !/^[A-Za-z0-9_.\/-]+$/.test(raw[i+1])||raw[i+1].split("/").includes(".."))return null;
      files.push(raw[i+1]);
    }
    return files;
  }
  const l=paths([main,sha]),r=paths(["--cached",main]);
  if(!l||!r)return false;
  const all=[...new Set([...l,...r])];
  if(all.length>64)return false;
  const get=(ref,files)=>new Map(files.map(f=>[f,run("git",["show",ref+":"+f])]));
  return seoRefreshPostimagesEqual(get(main,all),get(sha,l),get("",r));
}

function run(command, args) {
  return execFileSync(command, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    timeout: 120000,
    maxBuffer: 64 * 1024 * 1024
  });
}

function git(args) { return run("git", args).trim(); }
function gh(args) { return run("gh", args).trim(); }

// Construct an ordinary fast-forward commit on the existing generated PR.
// Its tree is exactly the staged current-main output, and both old PR head
// and current main are parents. This never rewrites branch history or merges
// unqualified output into main.
export function buildStaleGeneratedMergeCommit(main, oldHead, stagedPatch, exec = args => run("git", args)) {
  const shaPattern = /^[a-f0-9]{40}$/;
  if (!shaPattern.test(main) || !shaPattern.test(oldHead) ||
      typeof stagedPatch !== "string" || !stagedPatch.includes("diff --git ")) {
    throw new Error("Invalid generated-output reconciliation inputs.");
  }
  const tree = exec(["write-tree"]).trim();
  if (!shaPattern.test(tree)) throw new Error("Could not write staged generated-output tree.");
  const mergeSha = exec(["-c", "user.name=github-actions[bot]",
    "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com",
    "commit-tree", tree, "-p", oldHead, "-p", main,
    "-m", "Reconcile identical generated output with current main"]).trim();
  if (!shaPattern.test(mergeSha)) throw new Error("Could not create reconciliation commit.");
  exec(["merge-base", "--is-ancestor", oldHead, mergeSha]);
  exec(["merge-base", "--is-ancestor", main, mergeSha]);
  const effectivePatch = exec(["diff", "--no-color", "--no-ext-diff",
    "--binary", "--full-index", main, mergeSha]);
  if (effectivePatch !== stagedPatch) {
    throw new Error("Reconciled tree differs from exact staged generated output.");
  }
  return mergeSha;
}

export function remoteBranchMatches(output, branch, expectedSha) {
  if (typeof output !== "string" || typeof branch !== "string" ||
      !/^[a-f0-9]{40}$/.test(expectedSha || "")) return false;
  const parts = output.trim().split(/\s+/);
  return parts.length === 2 && parts[0] === expectedSha &&
    parts[1] === "refs/heads/" + branch;
}

export function findExistingPrFromCheckout(repo, options = {}) {
  if (!/^[^/]+\/[^/]+$/.test(repo || "")) {
    throw new Error("Expected GITHUB_REPOSITORY owner/name.");
  }
  const owner = repo.split("/")[0];
  const stagedPatch = run("git", ["diff", "--cached", "--no-color", "--no-ext-diff", "--binary", "--full-index"]);
  if (!stagedPatch.includes("diff --git ")) return null;
  const main = git(["rev-parse", "HEAD"]);
  const remoteMain = JSON.parse(gh(["api", "repos/" + repo + "/git/ref/heads/main"])).object?.sha;
  if (remoteMain !== main) {
    throw new Error("Main moved since generated output was staged; rerun on fresh main.");
  }

  const pulls = JSON.parse(gh(["pr", "list", "--repo", repo,
    "--state", "open", "--limit", "200", "--json",
    "number,title,headRefName,headRepositoryOwner,baseRefName"]));
  const staleMatches = [];
  const freshMatch = findEquivalentGeneratedPr(pulls, stagedPatch, pr => {
    const ref = "refs/remotes/origin/" + pr.headRefName;
    let sha;
    try {
      sha = git(["rev-parse", "--verify", ref + "^{commit}"]);
    } catch {
      git(["fetch", "--no-tags", "--quiet", "origin",
        "refs/heads/" + pr.headRefName + ":" + ref]);
      sha = git(["rev-parse", "--verify", ref + "^{commit}"]);
    }
    const live = JSON.parse(gh(["api", "repos/" + repo + "/pulls/" + pr.number]));
    if (live.state !== "open" || live.head?.sha !== sha ||
        live.head?.ref !== pr.headRefName ||
        live.head?.repo?.full_name !== repo ||
        live.base?.ref !== "main") return "";
    const base = git(["merge-base", main, sha]);
    if (base === main && options.allowSeoTimestampRefresh === true && freshSeoPostimagesMatch(main,sha)) return stagedPatch;
    const patch = run("git", ["diff", "--no-color", "--no-ext-diff",
      "--binary", "--full-index", base, sha]);
    if (base === main) return patch;
    let equalGeneratedOutput = false;
    if (patch === stagedPatch) {
      equalGeneratedOutput = true;
    } else if (options.allowSeoTimestampRefresh === true &&
               seoPatchesEqualExceptTimestamp(patch, stagedPatch)) {
      equalGeneratedOutput = true;
    }
    if (equalGeneratedOutput) {
      if (live.draft !== true) {
        throw new Error("Matching stale generated PR #" + pr.number +
          " is not draft; owner must reconcile it before new publication.");
      }
      staleMatches.push({pr, sha});
    }
    return "";
  }, owner, options);
  if (freshMatch) return freshMatch;
  if (staleMatches.length === 0) return null;

  // Reuse the newest byte-identical DRAFT PR instead of opening a duplicate.
  // Never force-push or merge; a changed PR head or moved main aborts.
  const {pr, sha} = staleMatches[0];
  const check = () => JSON.parse(gh(["api", "repos/" + repo + "/pulls/" + pr.number]));
  const before = check();
  if (before.state !== "open" || before.draft !== true ||
      before.head?.sha !== sha || before.head?.ref !== pr.headRefName ||
      before.head?.repo?.full_name !== repo || before.base?.ref !== "main") {
    throw new Error("Generated PR changed before reconciliation; abort.");
  }
  if (JSON.parse(gh(["api", "repos/" + repo + "/git/ref/heads/main"])).object?.sha !== main) {
    throw new Error("Main changed before reconciliation; abort.");
  }
  const mergeSha = buildStaleGeneratedMergeCommit(main, sha, stagedPatch);
  const beforePush = check();
  if (beforePush.state !== "open" || beforePush.draft !== true ||
      beforePush.head?.sha !== sha || beforePush.head?.ref !== pr.headRefName ||
      beforePush.head?.repo?.full_name !== repo || beforePush.base?.ref !== "main" ||
      JSON.parse(gh(["api", "repos/" + repo + "/git/ref/heads/main"])).object?.sha !== main) {
    throw new Error("Generated PR or main changed before fast-forward push; abort.");
  }
  git(["push", "origin", mergeSha + ":refs/heads/" + pr.headRefName]);
  // GitHub's PR REST view may lag behind an acknowledged Git push. Verify
  // the actual remote Git branch, not an eventually consistent PR snapshot.
  // A changed or missing remote ref still fails closed without a new PR.
  let confirmed = false;
  for (let attempt = 0; attempt < 5; attempt++) {
    const remote = git(["ls-remote", "--heads", "origin", pr.headRefName]);
    if (remoteBranchMatches(remote, pr.headRefName, mergeSha)) {
      confirmed = true;
      break;
    }
    if (attempt < 4) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
  }
  if (!confirmed) {
    throw new Error("Generated PR remote branch was not confirmed after fast-forward; stop publication.");
  }
  console.error("::notice::[publishing-dedup] Reconciled identical DRAFT PR #" +
    pr.number + " onto current main by non-force fast-forward; fresh exact-head qualification remains required.");
  return pr;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const seoMode = process.argv.slice(2).includes("--seo");
    const options = seoMode
      ? {branchPattern: SEO_GENERATED_BRANCH, title: SEO_GENERATED_TITLE, allowSeoTimestampRefresh: true}
      : {};
    const match = findExistingPrFromCheckout(process.env.GITHUB_REPOSITORY, options);
    if (match) process.stdout.write(String(match.number) + "\n");
  } catch (error) {
    console.error("::error::[publishing-dedup] " + error.message);
    process.exitCode = 1;
  }
}
