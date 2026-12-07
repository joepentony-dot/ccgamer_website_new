#!/usr/bin/env node
/*
 * Generated game archive PR safety gate.
 * PRs opened with GITHUB_TOKEN may not trigger pull_request CI.
 * Run only validation-only workflows via workflow_dispatch on the exact head.
 * Require all executed checks and the applicable explicit review policy.
 * Standing owner policy is limited to this repository's bot-generated output.
 */
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

export const REQUIRED_VALIDATION_WORKFLOWS = Object.freeze([
  "ccg-site-safety.yml",
  "structured-data-validation.yml",
  "social-metadata-validation.yml",
  "publishing-automation-integrity.yml",
  "phase-4a-year-platform-audit.yml",
  "phase-6b-reliable-games-publishing.yml",
  "seo-game-route-validation.yml",
  "sitemap-child-preservation.yml"
]);

export function executedRunPassed(run, jobs, sha, previousId = 0) {
  if (!run || run.id <= previousId || run.head_sha !== sha ||
      run.event !== "workflow_dispatch" || run.status !== "completed" ||
      run.conclusion !== "success") return false;
  const total = jobs?.total_count;
  const list = jobs?.jobs;
  return Number.isSafeInteger(total) && total > 0 &&
    Array.isArray(list) && list.length === total &&
    list.some(job => job.status === "completed" && job.conclusion === "success") &&
    list.every(job => job.status === "completed" &&
      (job.conclusion === "success" || job.conclusion === "skipped"));
}

export function codeReviewPassed(comments, sha) {
  if (!Array.isArray(comments)) return false;
  return comments.some(comment => {
    if (comment.user?.login !== "chatgpt-codex-connector[bot]") return false;
    const marker = comment.body?.match(/codex-review-state:v1 (\{[^\n]*\}) -->/);
    if (!marker) return false;
    try {
      const state = JSON.parse(marker[1]).code_review;
      return state?.commit_sha === sha && state.status === "completed" &&
        state.has_any_findings === false && state.has_unresolved_findings === false;
    } catch {
      return false;
    }
  });
}

// Owner's standing sole-maintainer policy, recorded in Master Control #3216
// comments 7472535924, 7472546899 and 7489057101. This is not a claim
// that an independent review occurred and is not a repository protection override.
export function standingOwnerPolicy(repo, pull) {
  return repo === "joepentony-dot/ccgamer_website_new" &&
    pull?.head?.repo?.full_name === repo && pull?.base?.repo?.full_name === repo &&
    pull?.base?.ref === "main" && pull?.user?.login === "github-actions[bot]" &&
    pull?.title === "Publish generated game archive output" &&
    /^automation\/games-publishing-\d+-\d+$/.test(pull?.head?.ref || "");
}

export function reviewEvidenceClear(evidence, sha) {
  if (!evidence || evidence.headRefOid !== sha ||
      ![null, "APPROVED"].includes(evidence.reviewDecision) ||
      evidence.reviewThreads?.pageInfo?.hasNextPage !== false ||
      !Array.isArray(evidence.reviewThreads?.nodes) ||
      !evidence.reviewThreads.nodes.every(thread => thread?.isResolved === true) ||
      !Array.isArray(evidence.reviews) || !Array.isArray(evidence.comments)) return false;
  // REST reviews are returned chronologically. A later decisive review by
  // the same reviewer supersedes an earlier decision; comments do not.
  const decisions = new Map();
  for (const review of evidence.reviews) {
    const login = review?.user?.login;
    if (!login || !["APPROVED", "CHANGES_REQUESTED", "DISMISSED", "COMMENTED", "PENDING"].includes(review.state)) return false;
    if (["APPROVED", "CHANGES_REQUESTED", "DISMISSED"].includes(review.state)) {
      decisions.set(login, review.state);
    }
  }
  if ([...decisions.values()].includes("CHANGES_REQUESTED")) return false;
  for (const comment of evidence.comments) {
    if (comment?.user?.login !== "chatgpt-codex-connector[bot]") continue;
    if (typeof comment.body !== "string") return false;
    if (!comment.body.includes("codex-review-state:v1")) continue;
    const marker = comment.body.match(/codex-review-state:v1 (\{[^\n]*\}) -->/);
    if (!marker) return false;
    try {
      const state = JSON.parse(marker[1]).code_review;
      if (!state || typeof state.commit_sha !== "string") return false;
      if (state.commit_sha === sha &&
          (state.has_any_findings === true || state.has_unresolved_findings === true)) return false;
    } catch { return false; }
  }
  return true;
}

export function reviewPolicyPassed(repo, pull, sha, evidence) {
  return reviewEvidenceClear(evidence, sha) &&
    (standingOwnerPolicy(repo, pull) || codeReviewPassed(evidence.comments, sha));
}

export function currentPullIsSafe(pull, sha, mainSha) {
  return pull?.state === "open" && pull.draft === false &&
    pull.head?.sha === sha && pull.base?.ref === "main" &&
    pull.base?.sha === mainSha && pull.merged !== true;
}

function gh(args) {
  return execFileSync("gh", args, {
    encoding: "utf8", stdio: ["ignore", "pipe", "inherit"],
    timeout: 120000, maxBuffer: 20 * 1024 * 1024
  }).trim();
}
function api(endpoint) {
  return JSON.parse(gh(["api", endpoint]));
}
function git(args) {
  return execFileSync("git", args, {
    encoding: "utf8", stdio: ["ignore", "pipe", "inherit"],
    timeout: 120000, maxBuffer: 20 * 1024 * 1024
  }).trim();
}
function checkFresh(repo, number, sha, expectedMainSha) {
  const pull = api("repos/" + repo + "/pulls/" + number);
  const main = api("repos/" + repo + "/git/ref/heads/main").object.sha;
  if (main !== expectedMainSha || !currentPullIsSafe(pull, sha, expectedMainSha)) {
    throw new Error("PR head or pinned main changed, or PR was closed. Leave generated PR open for fresh qualification.");
  }
  // Head must contain the qualified main commit. A changed base or stale
  // output branch must be reconciled and its checks rerun before release.
  const ancestry = api("repos/" + repo + "/compare/" + expectedMainSha + "..." + sha);
  if (ancestry.behind_by !== 0 || ancestry.merge_base_commit?.sha !== expectedMainSha) {
    throw new Error("Generated head is behind pinned main. Leave PR open and reconcile/requalify.");
  }
  return pull;
}
function latestRuns(repo, name, branch) {
  return api("repos/" + repo + "/actions/workflows/" + name + "/runs?branch=" +
    encodeURIComponent(branch) + "&event=workflow_dispatch&per_page=40").workflow_runs || [];
}
function pagedArray(endpoint) {
  const result = [];
  for (let page = 1; page <= 20; page++) {
    const batch = api(endpoint + "?per_page=100&page=" + page);
    if (!Array.isArray(batch)) throw new Error("Review evidence unavailable.");
    result.push(...batch);
    if (batch.length < 100) return result;
  }
  throw new Error("Review evidence pagination limit exceeded; leave generated PR open.");
}
function readReviewEvidence(repo, number) {
  const [owner, name] = repo.split("/");
  const query = "query($owner:String!,$name:String!,$number:Int!){" +
    "repository(owner:$owner,name:$name){pullRequest(number:$number){" +
    "headRefOid reviewDecision reviewThreads(first:100){" +
    "nodes{isResolved} pageInfo{hasNextPage}}}}}";
  const response = JSON.parse(gh(["api", "graphql", "-f", "query=" + query,
    "-f", "owner=" + owner, "-f", "name=" + name, "-F", "number=" + number]));
  if (response.errors?.length || !response.data?.repository?.pullRequest) {
    throw new Error("GitHub review evidence unavailable; leave generated PR open.");
  }
  return {...response.data.repository.pullRequest,
    reviews:pagedArray("repos/" + repo + "/pulls/" + number + "/reviews"),
    comments:pagedArray("repos/" + repo + "/issues/" + number + "/comments")};
}

export async function qualifyAndMerge(url, branch) {
  const repo = process.env.GITHUB_REPOSITORY;
  const number = Number(url?.match(/\/pull\/(\d+)(?:\/|$|\?)/)?.[1]);
  if (!repo || !/^[^/]+\/[^/]+$/.test(repo) ||
      !Number.isSafeInteger(number) || number < 1 ||
      !/^automation\/games-publishing-\d+-\d+$/.test(branch || "")) {
    throw new Error("Missing or unexpected repository, PR URL or generated-output branch.");
  }
  const initial = api("repos/" + repo + "/pulls/" + number);
  const sha = initial.head?.sha;
  if (!/^[a-f0-9]{40}$/.test(sha || "") || initial.head?.ref !== branch) {
    throw new Error("Generated PR head does not match expected output branch.");
  }
  const expectedMainSha = api("repos/" + repo + "/git/ref/heads/main").object.sha;
  checkFresh(repo, number, sha, expectedMainSha);
  const baseline = new Map();
  for (const name of REQUIRED_VALIDATION_WORKFLOWS) {
    baseline.set(name, Math.max(0, ...latestRuns(repo, name, branch).map(r => r.id)));
  }

  // Bot-created pull requests do not reliably schedule PR-event validation.
  // An explicit dispatch always creates a checkable, independent Actions run.
  for (const name of REQUIRED_VALIDATION_WORKFLOWS) {
    gh(["workflow", "run", name, "--repo", repo, "--ref", branch]);
    console.log("[publishing-guard] Dispatched " + name + " at " + sha.slice(0, 12));
  }

  const ownerPolicy = standingOwnerPolicy(repo, initial);
  if (ownerPolicy) {
    console.log("[publishing-guard] Standing owner policy: no external review requested; all CI and existing review findings must clear.");
  } else {
    // Only the external Codex bot's completed exact-head receipt qualifies
    // outside the explicitly scoped standing owner policy.
    gh(["api", "-X", "POST", "repos/" + repo + "/issues/" + number + "/comments",
      "-f", "body=@codex review\n\nPlease review the exact generated-output head " +
        sha + " and report findings before automated publishing merges."]);
  }
  const deadline = Date.now() + 45 * 60 * 1000;
  const passed = new Set();
  let approved = false;
  while (Date.now() < deadline) {
    checkFresh(repo, number, sha, expectedMainSha);
    for (const name of REQUIRED_VALIDATION_WORKFLOWS) {
      if (passed.has(name)) continue;
      const run = latestRuns(repo, name, branch).find(r =>
        r.id > baseline.get(name) && r.head_sha === sha);
      if (!run) continue;
      if (run.status !== "completed") continue;
      if (run.conclusion !== "success") {
        throw new Error(name + " concluded " + run.conclusion +
          " on " + sha + "; generated PR remains open.");
      }
      const jobs = api("repos/" + repo + "/actions/runs/" + run.id + "/jobs?per_page=100");
      if (!executedRunPassed(run, jobs, sha, baseline.get(name))) {
        throw new Error(name + " had no successfully executed validation jobs; generated PR remains open.");
      }
      console.log("[publishing-guard] Verified executed success: " + name +
        " (run " + run.id + ")");
      passed.add(name);
    }
    if (passed.size === REQUIRED_VALIDATION_WORKFLOWS.length) {
      const pull = checkFresh(repo, number, sha, expectedMainSha);
      const evidence = readReviewEvidence(repo, number);
      approved = reviewPolicyPassed(repo, pull, sha, evidence);
      if (approved) break;
      if (ownerPolicy) throw new Error("Standing owner policy: review evidence incomplete, required approval outstanding or findings unresolved; generated PR remains open.");
    }
    await delay(30000);
  }
  if (!approved || passed.size !== REQUIRED_VALIDATION_WORKFLOWS.length) {
    throw new Error("Qualification incomplete: " + passed.size + "/" +
      REQUIRED_VALIDATION_WORKFLOWS.length + " workflows; applicable review policy " +
      (approved ? "passed" : "missing or incomplete") +
      ". Generated PR remains open; do not bypass the gate.");
  }

  const finalPull = checkFresh(repo, number, sha, expectedMainSha);
  if (!reviewPolicyPassed(repo, finalPull, sha, readReviewEvidence(repo, number))) {
    throw new Error("Review policy no longer qualifies the exact generated head.");
  }
  // Form a true merge commit with the reviewed output head as a parent.
  // Its first parent is the pinned main commit; a normal, non-force push
  // is an atomic fast-forward-only update and will fail if main moved.
  // GitHub REST pull/merge guards the PR head only, not the qualified base.
  const tree = git(["rev-parse", sha + "^{tree}"]);
  const mergeSha = git(["-c", "user.name=github-actions[bot]",
    "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com",
    "commit-tree", tree, "-p", expectedMainSha, "-p", sha,
    "-m", "Merge validated generated game archive output (#" + number + ")"]);
  if (!/^[a-f0-9]{40}$/.test(mergeSha)) {
    throw new Error("Could not create the exact-parent publishing merge commit.");
  }
  // Reject any raced main update: the merge commit has expectedMainSha as
  // its first parent, and cannot fast-forward a different newer main head.
  git(["push", "origin", mergeSha + ":refs/heads/main"]);
  const published = api("repos/" + repo + "/git/ref/heads/main").object.sha;
  if (published !== mergeSha) {
    throw new Error("Atomic push did not produce the expected published commit; stop deployment.");
  }
  console.log("[publishing-guard] Published exact verified head " + sha +
    " via atomic, no-force merge " + mergeSha);
  // Generated branch housekeeping uses an atomic explicit SHA lease, not
  // a GET followed by unguarded DELETE. A changed branch is retained.
  // Branch cleanup failure must not suppress the already-confirmed release.
  try {
    git(["push", "--force-with-lease=refs/heads/" + branch + ":" + sha,
      "origin", ":refs/heads/" + branch]);
    console.log("[publishing-guard] Deleted merged generated ref " + branch);
  } catch (error) {
    console.warn("::warning::[publishing-guard] Published successfully; lease-protected branch cleanup was skipped: " + error.message);
  }
  return {merged:true, sha:mergeSha};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  qualifyAndMerge(process.argv[2], process.argv[3]).catch(error => {
    console.error("::error::[publishing-guard] " + error.message);
    process.exitCode = 1;
  });
}
