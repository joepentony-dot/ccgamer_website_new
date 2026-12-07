import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  REQUIRED_VALIDATION_WORKFLOWS, executedRunPassed,
  codeReviewPassed, currentPullIsSafe, standingOwnerPolicy, reviewEvidenceClear, reviewPolicyPassed
} from "../scripts/qualify-generated-publishing.mjs";
import { findEquivalentGeneratedPr, buildStaleGeneratedMergeCommit, remoteBranchMatches, SEO_GENERATED_BRANCH, SEO_GENERATED_TITLE, seoPatchesEqualExceptTimestamp, seoRefreshPostimagesEqual } from "../scripts/deduplicate-generated-publishing.mjs";

const SHA = "a".repeat(40);
const goodRun = {id:44, head_sha:SHA, event:"workflow_dispatch", status:"completed", conclusion:"success"};
const goodJobs = {total_count:2, jobs:[
  {status:"completed", conclusion:"success"},
  {status:"completed", conclusion:"skipped"}
]};
const goodState = {code_review:{commit_sha:SHA, status:"completed",
  has_any_findings:false, has_unresolved_findings:false}};
const review = state => [{user:{login:"chatgpt-codex-connector[bot]"},
  body:"<!-- codex-review-state:v1 " + JSON.stringify(state) + " -->"}];

test("generated output cannot merge from zero-job or missing GitHub workflows", () => {
  assert.equal(REQUIRED_VALIDATION_WORKFLOWS.length, 8);
  assert.equal(new Set(REQUIRED_VALIDATION_WORKFLOWS).size, 8);
  assert.equal(executedRunPassed(goodRun, goodJobs, SHA, 43), true);
  assert.equal(executedRunPassed(goodRun, {total_count:0, jobs:[]}, SHA, 43), false);
  assert.equal(executedRunPassed(goodRun, null, SHA, 43), false);
  assert.equal(executedRunPassed(goodRun, {total_count:3, jobs:goodJobs.jobs}, SHA, 43), false);
  assert.equal(executedRunPassed({...goodRun, status:"queued"}, goodJobs, SHA, 43), false);
  assert.equal(executedRunPassed({...goodRun, conclusion:"failure"}, goodJobs, SHA, 43), false);
  assert.equal(executedRunPassed({...goodRun, event:"pull_request"}, goodJobs, SHA, 43), false);
  assert.equal(executedRunPassed(goodRun, goodJobs, "b".repeat(40), 43), false);
  assert.equal(executedRunPassed(goodRun, goodJobs, SHA, 44), false);
  assert.equal(executedRunPassed(goodRun,
    {total_count:1, jobs:[{status:"completed", conclusion:"failure"}]}, SHA, 43), false);
  assert.equal(executedRunPassed(goodRun,
    {total_count:1, jobs:[{status:"completed", conclusion:"skipped"}]}, SHA, 43), false);
});

test("generated output requires an independent completed exact-head no-findings review", () => {
  assert.equal(codeReviewPassed(review(goodState), SHA), true);
  assert.equal(codeReviewPassed(review(goodState), "b".repeat(40)), false);
  assert.equal(codeReviewPassed(review({code_review:{...goodState.code_review, status:"running"}}), SHA), false);
  assert.equal(codeReviewPassed(review({code_review:{...goodState.code_review, has_any_findings:true}}), SHA), false);
  assert.equal(codeReviewPassed(review({code_review:{...goodState.code_review, has_unresolved_findings:true}}), SHA), false);
  assert.equal(codeReviewPassed([{user:{login:"github-actions[bot]"},
    body:review(goodState)[0].body}], SHA), false);
  assert.equal(codeReviewPassed([], SHA), false);
  assert.equal(codeReviewPassed(review({oops:"invalid"}), SHA), false);
});

const OWNER_REPO = "joepentony-dot/ccgamer_website_new";
const botPull = {
  title:"Publish generated game archive output", user:{login:"github-actions[bot]"},
  head:{ref:"automation/games-publishing-123-1",repo:{full_name:OWNER_REPO}},
  base:{ref:"main",repo:{full_name:OWNER_REPO}}
};
const clearEvidence = {
  headRefOid:SHA,reviewDecision:null,
  reviewThreads:{nodes:[],pageInfo:{hasNextPage:false}},reviews:[],comments:[]
};

test("standing owner policy is limited to same-repository bot-generated archive PRs", () => {
  assert.equal(standingOwnerPolicy(OWNER_REPO,botPull),true);
  assert.equal(standingOwnerPolicy("another/repository",botPull),false);
  for (const pull of [
    {...botPull,title:"Manual source change"},
    {...botPull,user:{login:"someone"}},
    {...botPull,head:{...botPull.head,ref:"feature/not-generated"}},
    {...botPull,head:{...botPull.head,repo:{full_name:"fork/repo"}}},
    {...botPull,base:{...botPull.base,repo:{full_name:"fork/repo"}}},
    {...botPull,base:{...botPull.base,ref:"development"}}
  ]) assert.equal(standingOwnerPolicy(OWNER_REPO,pull),false);
  assert.equal(reviewPolicyPassed(OWNER_REPO,botPull,SHA,clearEvidence),true);
  assert.equal(reviewPolicyPassed(OWNER_REPO,{...botPull,title:"Other"},SHA,clearEvidence),false);
  assert.equal(reviewPolicyPassed("another/repository",botPull,SHA,clearEvidence),false);
  assert.equal(reviewPolicyPassed("another/repository",botPull,SHA,
    {...clearEvidence,comments:review(goodState)}),true);
});

test("standing policy never treats missing review evidence or required approvals as clear", () => {
  for (const evidence of [
    null,{}, {...clearEvidence,headRefOid:"b".repeat(40)},
    {...clearEvidence,reviewDecision:"REVIEW_REQUIRED"},
    {...clearEvidence,reviewDecision:"CHANGES_REQUESTED"},
    {...clearEvidence,reviewDecision:undefined},
    {...clearEvidence,reviewThreads:{nodes:[],pageInfo:{hasNextPage:true}}},
    {...clearEvidence,reviewThreads:{nodes:[{isResolved:false}],pageInfo:{hasNextPage:false}}},
    {...clearEvidence,reviewThreads:{nodes:[{}],pageInfo:{hasNextPage:false}}},
    {...clearEvidence,reviews:null},{...clearEvidence,comments:null}
  ]) assert.equal(reviewPolicyPassed(OWNER_REPO,botPull,SHA,evidence),false);
  assert.equal(reviewEvidenceClear({...clearEvidence,reviewDecision:"APPROVED"},SHA),true);
});

test("standing owner policy blocks known findings and active changes requested", () => {
  const decision = state => ({user:{login:"reviewer"},state});
  assert.equal(reviewPolicyPassed(OWNER_REPO,botPull,SHA,
    {...clearEvidence,reviews:[decision("CHANGES_REQUESTED"),decision("COMMENTED")]}),false);
  assert.equal(reviewPolicyPassed(OWNER_REPO,botPull,SHA,
    {...clearEvidence,reviews:[decision("CHANGES_REQUESTED"),decision("APPROVED")]}),true);
  assert.equal(reviewPolicyPassed(OWNER_REPO,botPull,SHA,
    {...clearEvidence,reviews:[decision("APPROVED"),decision("CHANGES_REQUESTED")]}),false);
  for (const field of ["has_any_findings","has_unresolved_findings"]) {
    assert.equal(reviewPolicyPassed(OWNER_REPO,botPull,SHA,
      {...clearEvidence,comments:review({code_review:{...goodState.code_review,[field]:true}})}),false);
  }
  assert.equal(reviewPolicyPassed(OWNER_REPO,botPull,SHA,
    {...clearEvidence,comments:[{user:{login:"chatgpt-codex-connector[bot]"},body:"codex-review-state:v1 invalid"}]}),false);
  assert.equal(reviewPolicyPassed(OWNER_REPO,botPull,SHA,
    {...clearEvidence,comments:[...review(goodState),...review({code_review:{...goodState.code_review,has_any_findings:true}})]}),false);
});

test("standing policy still requires all exact-head workflows and final review evidence before publish", () => {
  const source = fs.readFileSync("scripts/qualify-generated-publishing.mjs","utf8");
  const final = source.indexOf("const finalPull = checkFresh");
  const lastGate = source.indexOf("if (!reviewPolicyPassed(repo, finalPull, sha, readReviewEvidence(repo, number)))");
  const publish = source.indexOf('mergeSha + ":refs/heads/main"');
  assert.ok(final >= 0 && lastGate > final && publish > lastGate);
  assert.match(source,/if \(!approved \|\| passed\.size !== REQUIRED_VALIDATION_WORKFLOWS\.length\)/);
  assert.match(source,/const ownerPolicy = standingOwnerPolicy\(repo, initial\)/);
  assert.match(source,/if \(ownerPolicy\) \{\s*console\.log/);
  assert.match(source,/readReviewEvidence\(repo, number\)/);
});

test("generated output requires an open exact-head PR with fresh main", () => {
  const p = {state:"open", draft:false, head:{sha:SHA},
    base:{ref:"main", sha:"b".repeat(40)}, merged:false};
  assert.equal(currentPullIsSafe(p, SHA, p.base.sha), true);
  assert.equal(currentPullIsSafe({...p,draft:true}, SHA, p.base.sha), false);
  assert.equal(currentPullIsSafe({...p,state:"closed"}, SHA, p.base.sha), false);
  assert.equal(currentPullIsSafe({...p,merged:true}, SHA, p.base.sha), false);
  assert.equal(currentPullIsSafe(p, "c".repeat(40), p.base.sha), false);
  assert.equal(currentPullIsSafe(p, SHA, "d".repeat(40)), false);
});

test("qualified generated output must preserve pinned main and its ancestry", () => {
  const source = fs.readFileSync("scripts/qualify-generated-publishing.mjs", "utf8");
  assert.match(source, /const expectedMainSha = api\(/);
  assert.match(source, /main !== expectedMainSha/);
  assert.match(source, /currentPullIsSafe\(pull, sha, expectedMainSha\)/);
  assert.match(source, /compare\/" \+ expectedMainSha \+ "\.\.\." \+ sha/);
  assert.match(source, /ancestry\.behind_by !== 0/);
  assert.match(source, /ancestry\.merge_base_commit\?\.sha !== expectedMainSha/);
  assert.match(source, /checkFresh\(repo, number, sha, expectedMainSha\)/);
});

test("publishing-integrity CI executes guard tests on guard-only pull requests", () => {
  const workflow = fs.readFileSync(".github/workflows/publishing-automation-integrity.yml", "utf8");
  const prStart = workflow.indexOf("  pull_request:");
  const prEnd = workflow.indexOf("  workflow_dispatch:", prStart);
  assert.ok(prStart > 0 && prEnd > prStart);
  const prFilter = workflow.slice(prStart, prEnd);
  assert.match(prFilter, /scripts\/qualify-generated-publishing\.mjs/);
  assert.match(prFilter, /tests\/generated-publishing-guard\.test\.mjs/);
  assert.match(workflow, /run: node --test tests\/generated-publishing-guard\.test\.mjs/);
});

test("guarded publication uses fast-forward-only main update and atomic cleanup lease", () => {
  const source = fs.readFileSync("scripts/qualify-generated-publishing.mjs", "utf8");
  const ancestry = source.indexOf("checkFresh(repo, number, sha, expectedMainSha);", source.indexOf("const deadline"));
  const commit = source.indexOf('"commit-tree"');
  const publish = source.indexOf('mergeSha + ":refs/heads/main"');
  const confirmation = source.indexOf('published !== mergeSha');
  const cleanup = source.indexOf('"--force-with-lease=refs/heads/" + branch + ":" + sha');
  assert.ok(ancestry >= 0 && commit > ancestry && publish > commit &&
    confirmation > publish && cleanup > confirmation);
  assert.match(source, /"commit-tree", tree, "-p", expectedMainSha, "-p", sha/);
  assert.match(source, /git\(\["push", "origin", mergeSha \+ ":refs\/heads\/main"\]\)/);
  assert.doesNotMatch(source, /gh\(\["api", "-X", "PUT"/);
  assert.doesNotMatch(source, /"DELETE", "repos\//);
  assert.match(source, /lease-protected branch cleanup was skipped/);
});

test("authoritative publishing executes the guard before dispatching deployment", () => {
  const workflow = fs.readFileSync(".github/workflows/games-publishing.yml", "utf8");
  assert.match(workflow, /node --test tests\/generated-publishing-guard\.test\.mjs/);
  assert.match(workflow, /node scripts\/qualify-generated-publishing\.mjs "\$PR_URL" "\$OUTPUT_BRANCH"/);
  const guardIndex = workflow.indexOf("node scripts/qualify-generated-publishing.mjs");
  const deployIndex = workflow.indexOf("gh workflow run deploy-github-pages-omega-stable.yml");
  assert.ok(guardIndex > 0 && deployIndex > guardIndex);
  assert.doesNotMatch(workflow.slice(guardIndex), /gh pr merge/);
});

test("generated publisher reuses only an exactly equivalent same-repository open PR", () => {
  const patch = "diff --git a/games/test/index.html b/games/test/index.html\\n-index\\n+poster\\n";
  const make = (number, extras = {}) => ({
    number, title:"Publish generated game archive output",
    headRefName:"automation/games-publishing-" + number + "-1",
    headRepositoryOwner:{login:"joepentony-dot"}, baseRefName:"main", ...extras
  });
  const newer = make(3002);
  const older = make(3001);
  const matching = findEquivalentGeneratedPr([older, newer], patch,
    pr => pr.number === 3002 ? patch : patch + "different sitemap", "joepentony-dot");
  assert.equal(matching?.number, 3002);
  assert.equal(findEquivalentGeneratedPr([older], patch, () => patch, "joepentony-dot")?.number, 3001);
  assert.equal(findEquivalentGeneratedPr([newer], patch, () => patch + "lastmod", "joepentony-dot"), null);
  assert.equal(findEquivalentGeneratedPr([newer], "", () => patch, "joepentony-dot"), null);
  assert.equal(findEquivalentGeneratedPr([newer], patch, () => patch, ""), null);
  assert.equal(findEquivalentGeneratedPr([
    make(3003, {headRepositoryOwner:{login:"untrusted-fork"}}),
    make(3004, {headRefName:"other/branch"}),
    make(3005, {baseRefName:"development"}),
    make(3006, {title:"Different change"})
  ], patch, () => patch, "joepentony-dot"), null);
});

test("authoritative publisher checks staged patch equivalence before creating a new branch", () => {
  const workflow = fs.readFileSync(".github/workflows/games-publishing.yml", "utf8");
  const stage = workflow.indexOf("git diff --cached --quiet");
  const dedup = workflow.indexOf("node scripts/deduplicate-generated-publishing.mjs");
  const branch = workflow.indexOf('OUTPUT_BRANCH="automation/games-publishing-');
  assert.ok(stage > 0 && dedup > stage && branch > dedup);
  assert.ok(workflow.includes('duplicate_pr=$DUPLICATE_PR'));
  assert.ok(workflow.includes('GH_TOKEN: ${{ github.token }}'));
  assert.ok(workflow.includes('node scripts/qualify-generated-publishing.mjs'));
  const dedupSource = fs.readFileSync("scripts/deduplicate-generated-publishing.mjs", "utf8");
  assert.ok(dedupSource.includes("if (base === main) return patch;"));
  assert.ok(dedupSource.includes("if (patch === stagedPatch)"));
  assert.ok(dedupSource.includes("buildStaleGeneratedMergeCommit(main, sha, stagedPatch)"));
  assert.ok(dedupSource.includes('git(["push", "origin", mergeSha + ":refs/heads/" + pr.headRefName])'));
  assert.doesNotMatch(dedupSource, /git\(\["push", "--force"/);
  assert.ok(dedupSource.includes('live.head?.sha !== sha'));
  assert.ok(dedupSource.includes('live.head?.repo?.full_name !== repo'));
  assert.ok(dedupSource.includes('const stagedPatch = run("git", ["diff"'));
  assert.ok(dedupSource.includes('const patch = run("git", ["diff"'));
  assert.ok(!dedupSource.includes('trimEnd()'));
});

test("SEO generated output reuses only byte-identical fresh same-repository draft PRs", () => {
  const patch = "diff --git a/sitemap-pages.xml b/sitemap-pages.xml\\n-old\\n+new\\n";
  const make = (number, extras = {}) => ({
    number, title: SEO_GENERATED_TITLE,
    headRefName: "automation/seo-" + number + "-1",
    headRepositoryOwner: {login:"joepentony-dot"},
    baseRefName:"main", ...extras
  });
  const options = {branchPattern:SEO_GENERATED_BRANCH, title:SEO_GENERATED_TITLE};
  assert.equal(findEquivalentGeneratedPr([make(4001)], patch, () => patch,
    "joepentony-dot", options)?.number, 4001);
  assert.equal(findEquivalentGeneratedPr([make(4001)], patch, () => patch + "different lastmod",
    "joepentony-dot", options), null);
  assert.equal(findEquivalentGeneratedPr([
    make(4002, {headRefName:"automation/games-publishing-4002-1"}),
    make(4003, {title:"Publish generated game archive output"}),
    make(4004, {headRepositoryOwner:{login:"another-owner"}})
  ], patch, () => patch, "joepentony-dot", options), null);
  assert.equal(findEquivalentGeneratedPr([make(4001)], patch, () => patch,
    "joepentony-dot"), null);
});

test("SEO timestamp refresh reuses a draft without ignoring actual content or sitemap changes", () => {
  const p = [
    "diff --git a/data/video-metadata.json b/data/video-metadata.json",
    "index " + "a".repeat(40) + ".." + "b".repeat(40) + " 100644",
    "--- a/data/video-metadata.json", "+++ b/data/video-metadata.json",
    "@@ -1,6 +1,6 @@", '-  "updatedAt": "2026-11-07T21:17:26.490Z",',
    '+  "updatedAt": "2026-11-08T18:37:58.483Z",',
    '   "videos": {"v": {"description": "Original video copy"}}',
    "diff --git a/sitemap-pages.xml b/sitemap-pages.xml",
    "index " + "c".repeat(40) + ".." + "d".repeat(40) + " 100644",
    "--- a/sitemap-pages.xml", "+++ b/sitemap-pages.xml",
    "@@ -1,3 +1,3 @@", "-<lastmod>2026-11-06</lastmod>",
    "+<lastmod>2026-11-08</lastmod>", ""
  ].join("\n");
  const next = p.replace("2026-11-08T18:37:58.483Z", "2026-11-08T20:38:58.632Z")
    .replace(".." + "b".repeat(40) + " 100644", ".." + "e".repeat(40) + " 100644");
  assert.equal(seoPatchesEqualExceptTimestamp(p,next),true);
  assert.equal(seoPatchesEqualExceptTimestamp(next,p),true);
  assert.equal(seoPatchesEqualExceptTimestamp(p,p),true);
  assert.equal(seoPatchesEqualExceptTimestamp("",next),false);
  assert.equal(seoPatchesEqualExceptTimestamp(p,next.replace("Original video copy","New video copy")),false);
  assert.equal(seoPatchesEqualExceptTimestamp(p,next.replace("index " + "a".repeat(40),"index " + "f".repeat(40))),false,"source Git blob must match");
  assert.equal(seoPatchesEqualExceptTimestamp(p,next.replace(".." + "d".repeat(40),".." + "e".repeat(40))),false,"unrelated sitemap Git blob must match");
  assert.equal(seoPatchesEqualExceptTimestamp(p,next.replace("+<lastmod>2026-11-08</lastmod>","+<lastmod>2026-11-09</lastmod>")),false);
  assert.equal(seoPatchesEqualExceptTimestamp(p,next.replace("sitemap-pages.xml","sitemap-games.xml")),false);
  assert.equal(seoPatchesEqualExceptTimestamp(p,next.replace("2026-11-08T20:38:58.632Z","invalid-date")),false);
  const pr={number:5050,title:SEO_GENERATED_TITLE,headRefName:"automation/seo-5050-1",
    headRepositoryOwner:{login:"joepentony-dot"},baseRefName:"main"};
  const guarded={branchPattern:SEO_GENERATED_BRANCH,title:SEO_GENERATED_TITLE,allowSeoTimestampRefresh:true};
  assert.equal(findEquivalentGeneratedPr([pr],p,()=>next,"joepentony-dot",guarded)?.number,5050);
  assert.equal(findEquivalentGeneratedPr([pr],p,()=>next,"joepentony-dot",{
    branchPattern:SEO_GENERATED_BRANCH,title:SEO_GENERATED_TITLE}),null);
  assert.equal(findEquivalentGeneratedPr([pr],p,()=>next.replace("Original video copy","Changed"),"joepentony-dot",guarded),null);
  assert.equal(findEquivalentGeneratedPr([{...pr,headRepositoryOwner:{login:"other"}}],p,()=>next,"joepentony-dot",guarded),null);
});

test("SEO automation never merges generated output before independent exact-head qualification", () => {
  const workflow = fs.readFileSync(".github/workflows/seo.yml", "utf8");
  const audit = fs.readFileSync("scripts/audit-publishing-automation.js", "utf8");
  const dedup = workflow.indexOf("node scripts/deduplicate-generated-publishing.mjs --seo");
  const branch = workflow.indexOf('OUTPUT_BRANCH="automation/seo-');
  const create = workflow.indexOf("gh pr create");
  assert.ok(dedup > 0 && branch > dedup && create > branch);
  assert.match(workflow, /--draft/);
  assert.match(workflow, /Created DRAFT generated SEO PR/);
  assert.doesNotMatch(workflow, /gh pr merge/);
  assert.match(audit, /forbidText\(seoWorkflow, "gh pr merge"/);
  assert.match(audit, /node scripts\/deduplicate-generated-publishing\.mjs --seo/);
});


test("stale identical generated PR can be reconciled without rewriting history or changing output", () => {
  const dir = fs.mkdtempSync(join(tmpdir(), "ccg-generated-dedup-"));
  const gitRaw = args => execFileSync("git", ["-C", dir, ...args], {encoding:"utf8"});
  const git = args => gitRaw(args).trim();
  try {
    git(["init", "-b", "main"]);
    git(["config", "user.name", "CCG Fixture"]);
    git(["config", "user.email", "fixture@example.invalid"]);
    fs.writeFileSync(join(dir, "sitemap-pages.xml"), "old\n");
    git(["add", "."]);
    git(["commit", "-m", "baseline"]);
    const oldMain = git(["rev-parse", "HEAD"]);

    git(["checkout", "-b", "automation/seo-123-1"]);
    fs.writeFileSync(join(dir, "sitemap-pages.xml"), "new\n");
    git(["add", "."]);
    git(["commit", "-m", "generated sitemap"]);
    const oldHead = git(["rev-parse", "HEAD"]);

    git(["checkout", "main"]);
    fs.writeFileSync(join(dir, "unrelated.txt"), "newer main content\n");
    git(["add", "."]);
    git(["commit", "-m", "unrelated main update"]);
    const main = git(["rev-parse", "HEAD"]);
    fs.writeFileSync(join(dir, "sitemap-pages.xml"), "new\n");
    git(["add", "sitemap-pages.xml"]);
    const flags = ["--no-color", "--no-ext-diff", "--binary", "--full-index"];
    const stagedPatch = gitRaw(["diff", "--cached", ...flags]);
    assert.equal(gitRaw(["diff", ...flags, oldMain, oldHead]), stagedPatch);

    const mergeSha = buildStaleGeneratedMergeCommit(main, oldHead, stagedPatch, gitRaw);
    assert.equal(gitRaw(["diff", ...flags, main, mergeSha]), stagedPatch);
    assert.equal(git(["merge-base", main, mergeSha]), main);
    assert.equal(git(["rev-parse", "automation/seo-123-1"]), oldHead,
      "helper must not move the PR ref itself");
    const parents = git(["rev-list", "--parents", "-n", "1", mergeSha]).split(" ");
    assert.deepEqual(parents, [mergeSha, oldHead, main]);
    assert.throws(() => buildStaleGeneratedMergeCommit(main, oldHead,
      stagedPatch + "different sitemap", gitRaw), /differs from exact staged/);
    assert.equal(git(["rev-parse", "main"]), main);
  } finally {
    fs.rmSync(dir, {recursive:true, force:true});
  }
});


test("remote branch confirmation uses actual Git ref, not a lagging PR REST snapshot", () => {
  const dir = fs.mkdtempSync(join(tmpdir(), "ccg-dedup-remote-"));
  const bare = fs.mkdtempSync(join(tmpdir(), "ccg-dedup-bare-"));
  const gitRaw = args => execFileSync("git", ["-C", dir, ...args], {encoding:"utf8"});
  const git = args => gitRaw(args).trim();
  try {
    execFileSync("git", ["init", "--bare", bare], {encoding:"utf8"});
    git(["init", "-b", "main"]);
    git(["config", "user.name", "CCG Fixture"]);
    git(["config", "user.email", "fixture@example.invalid"]);
    fs.writeFileSync(join(dir, "sitemap-pages.xml"), "old\n");
    git(["add", "."]);
    git(["commit", "-m", "baseline"]);
    const base = git(["rev-parse", "HEAD"]);
    git(["checkout", "-b", "automation/seo-456-1"]);
    fs.writeFileSync(join(dir, "sitemap-pages.xml"), "new\n");
    git(["add", "."]);
    git(["commit", "-m", "generated"]);
    const oldHead = git(["rev-parse", "HEAD"]);
    git(["checkout", "main"]);
    fs.writeFileSync(join(dir, "other.txt"), "main advanced\n");
    git(["add", "."]);
    git(["commit", "-m", "new main"]);
    const main = git(["rev-parse", "HEAD"]);
    fs.writeFileSync(join(dir, "sitemap-pages.xml"), "new\n");
    git(["add", "sitemap-pages.xml"]);
    const staged = gitRaw(["diff", "--cached", "--no-color", "--no-ext-diff", "--binary", "--full-index"]);
    assert.notEqual(base, main);
    const reconciled = buildStaleGeneratedMergeCommit(main, oldHead, staged, gitRaw);
    git(["remote", "add", "origin", bare]);
    git(["push", "origin", oldHead + ":refs/heads/automation/seo-456-1"]);
    git(["push", "origin", reconciled + ":refs/heads/automation/seo-456-1"]);
    const actual = gitRaw(["ls-remote", "--heads", "origin", "automation/seo-456-1"]);
    assert.equal(remoteBranchMatches(actual, "automation/seo-456-1", reconciled), true);
    assert.equal(remoteBranchMatches(actual, "automation/seo-456-1", oldHead), false);
    assert.equal(remoteBranchMatches(actual, "automation/seo-999-1", reconciled), false);
    assert.equal(remoteBranchMatches("", "automation/seo-456-1", reconciled), false);
    assert.equal(remoteBranchMatches(actual + actual, "automation/seo-456-1", reconciled), false);
  } finally {
    fs.rmSync(dir, {recursive:true, force:true});
    fs.rmSync(bare, {recursive:true, force:true});
  }
});

test("cross-day generated SEO dedup preserves exact substantive output and only related dates",()=>{
  const host="https://www.cheekycommodoregamer.co.uk",game=host+"/games/dungeon-master/",video=host+"/videos/",other=host+"/games/other/";
  const url=(loc,d)=>"<url><loc>"+loc+"</loc><lastmod>"+d+"</lastmod></url>";
  const idx=(loc,d)=>"<sitemap><loc>"+host+"/"+loc+"</loc><lastmod>"+d+"</lastmod></sitemap>";
  const xml=(loc,d)=>"<urlset>"+url(loc,d)+url(other,"2026-12-01")+"</urlset>";
  const index=d=>"<sitemapindex>"+idx("sitemap-pages.xml",d)+idx("sitemap-games.xml",d)+idx("sitemap-videos.xml","2026-12-02")+"</sitemapindex>";
  const meta=(d,c)=>'{\n  "updatedAt": "'+d+'T07:30:04.083Z",\n  "videos": {"id":{"description":"'+c+'"}}\n}\n';
  const base=new Map([["games/dungeon-master/index.html","old game"],["videos/index.html","old list"],["data/video-metadata.json",meta("2026-12-01","old")],["sitemap-pages.xml",xml(video,"2026-12-01")],["sitemap-games.xml",xml(game,"2026-12-02")],["sitemap.xml",index("2026-12-02")]]);
  const a=new Map([["games/dungeon-master/index.html","new game"],["videos/index.html","new list"],["data/video-metadata.json",meta("2026-12-02","new")],["sitemap-pages.xml",xml(video,"2026-12-02")]]);
  const b=new Map([...a,["data/video-metadata.json",meta("2026-12-03","new")],["sitemap-pages.xml",xml(video,"2026-12-03")],["sitemap-games.xml",xml(game,"2026-12-03")],["sitemap.xml",index("2026-12-03")]]);
  assert.equal(seoRefreshPostimagesEqual(base,a,b),true);
  assert.equal(seoRefreshPostimagesEqual(base,b,a),true);
  for(const [file,value] of [
    ["games/dungeon-master/index.html","different game"],
    ["data/video-metadata.json",meta("2026-12-03","different")],
    ["sitemap-games.xml",xml(game,"2026-12-03").replace(other,host+"/games/added/")],
    ["sitemap-games.xml",xml(game,"2026-12-03").replace("2026-12-01","2026-12-03")],
    ["sitemap-games.xml",xml(game,"2026-02-30")],
    ["sitemap.xml",index("2026-12-03").replace("2026-12-02","2026-12-03")],
    ["sitemap-games.xml",xml(game,"2026-12-03").replace(/<lastmod>[^<]+<\/lastmod>/,"")],
    ["new-file.html","new"]])assert.equal(seoRefreshPostimagesEqual(base,a,new Map([...b,[file,value]])),false,file);
  assert.equal(seoRefreshPostimagesEqual(base,new Map([["sitemap-pages.xml",xml(video,"2026-12-02")]]),new Map([["sitemap-pages.xml",xml(video,"2026-12-03")]])),false);
});
