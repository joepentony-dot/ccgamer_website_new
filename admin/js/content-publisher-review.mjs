// A review branch belongs to one logical publication and one immutable base.
// Never overwrite a branch or merge a PR from the browser.
import { readPublishingHead } from './content-publisher-write-guard.mjs?v=20261220-edit-baseline';
const SHA = /^[a-f0-9]{40}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TYPES = ['retro-specials', 'retro-events', 'amiga-demo-music'];
const path = ref => ref.split('/').map(encodeURIComponent).join('/');
const repoName = config => `${config.owner}/${config.repo}`.toLowerCase();

export function reviewIdentity(kind, slug, type = '') {
  if (!SLUG.test(slug || '') || slug.length > 180) throw new Error('Invalid publishing review identity.');
  if (kind === 'feature' && TYPES.includes(type)) return `feature/${type}/${slug}`;
  if (kind === 'game-edit') return `game-edit/${slug}`;
  if (kind === 'awards' && /^\d{4}$/.test(slug)) return `awards/${slug}`;
  throw new Error('Invalid publishing review identity.');
}
function validIdentity(identity) {
  const parts = String(identity || '').split('/');
  try { return reviewIdentity(parts[0], parts.at(-1), parts.length === 3 ? parts[1] : '') === identity; }
  catch { return false; }
}
const prefixFor = identity => {
  if (!validIdentity(identity)) throw new Error('Invalid publishing review identity.');
  return `admin/publisher-review/${identity}/`;
};
export function reviewBranch(identity, baseSha) {
  if (!SHA.test(baseSha || '')) throw new Error('Invalid publishing review base.');
  return prefixFor(identity) + baseSha;
}
function assertRepo(config) {
  if (!/^[A-Za-z0-9-]+$/.test(config.owner || '') || !/^[A-Za-z0-9_.-]+$/.test(config.repo || '') || config.branch !== 'main') {
    throw new Error('A publishing review can only target the configured main repository.');
  }
}
function verifyPr(pr, config, branch) {
  if (!Number.isSafeInteger(pr?.number) || pr.number < 1 || pr.head?.ref !== branch ||
      pr.head?.repo?.full_name?.toLowerCase() !== repoName(config) ||
      pr.base?.ref !== 'main' || pr.base?.repo?.full_name?.toLowerCase() !== repoName(config) ||
      !SHA.test(pr.head.sha || '') || !['open', 'closed'].includes(pr.state)) {
    throw new Error('Could not verify the publishing pull request identity. No additional submission was created.');
  }
  return pr;
}
function resultFor(pr, config, branch, commitSha) {
  verifyPr(pr, config, branch);
  if (pr.state !== 'open' || pr.head.sha !== commitSha) throw new Error('The publishing review changed during submission. Inspect the existing pull request.');
  return { mode: 'pr', commitSha, branch, prNumber: pr.number, prUrl: `https://github.com/${config.owner}/${config.repo}/pull/${pr.number}` };
}
async function listPulls(request, query) {
  const all = [];
  for (let page = 1; page <= 20; page++) {
    const rows = await request(`/pulls?${query}&per_page=100&page=${page}`);
    if (!Array.isArray(rows)) throw new Error('Could not verify existing publishing pull requests.');
    all.push(...rows);
    if (rows.length < 100) return all;
  }
  throw new Error('Too many pull requests to verify safely. Inspect GitHub before publishing.');
}
async function prsForBranch(request, config, branch) {
  const rows = await listPulls(request, `state=all&base=main&head=${encodeURIComponent(config.owner + ':' + branch)}`);
  return rows.map(pr => verifyPr(pr, config, branch));
}
async function readBranch(request, branch) {
  try {
    const response = await request('/git/ref/heads/' + path(branch));
    const sha = response?.object?.sha;
    if (response?.ref !== 'refs/heads/' + branch || !SHA.test(sha || '')) throw new Error('Could not verify saved publishing branch.');
    return sha;
  } catch (error) { if (error.status === 404) return null; throw error; }
}
async function exactCommit(request, sha, baseSha, treeSha) {
  const commit = await request('/git/commits/' + sha);
  return commit?.sha === sha && commit.tree?.sha === treeSha && commit.parents?.length === 1 && commit.parents[0]?.sha === baseSha;
}
function legacyPrefix(identity) {
  const [kind, ...rest] = identity.split('/');
  const slug = rest.at(-1);
  return kind === 'game-edit' ? `admin/update-${slug.slice(0, 42)}-`
    : `admin/publish-${(kind === 'awards' ? 'zzap64-' + slug : slug).slice(0, 42)}-`;
}

/** Read-only inspection. Historical closed reviews on a different base are
 * fine; an active, unsubmitted, ambiguous, or changed review is not. */
export async function inspectPublisherReview({ request, config, identity, baseSha, treeSha }) {
  assertRepo(config);
  if (!SHA.test(treeSha || '')) throw new Error('Invalid publishing review tree.');
  const branch = reviewBranch(identity, baseSha), prefix = prefixFor(identity);
  const refs = await request('/git/matching-refs/heads/' + path(prefix));
  if (!Array.isArray(refs)) throw new Error('Could not verify saved publishing branches.');
  const found = refs.filter(ref => String(ref?.ref || '').startsWith('refs/heads/' + prefix));
  // Detect old timestamp-style reviews too. Their ownership cannot be inferred
  // from the name alone, so block and ask the editor to inspect it.
  const oldPrefix = legacyPrefix(identity);
  const open = await listPulls(request, 'state=open&base=main');
  const legacy = open.find(pr => pr.head?.repo?.full_name?.toLowerCase() === repoName(config) &&
    String(pr.head.ref || '').startsWith(oldPrefix) && /^\d+$/.test(pr.head.ref.slice(oldPrefix.length)));
  if (legacy) throw new Error(`An earlier publisher review (#${legacy.number}) is still open for this content. Inspect it before submitting another.`);
  const unresolvedWithoutRef = open.find(pr => pr.head?.repo?.full_name?.toLowerCase() === repoName(config) &&
    String(pr.head.ref || '').startsWith(prefix) && !found.some(ref => ref.ref === 'refs/heads/' + pr.head.ref));
  if (unresolvedWithoutRef) throw new Error(`Open review #${unresolvedWithoutRef.number} has no verified branch. Inspect GitHub before proceeding.`);
  let active = null;
  for (const ref of found) {
    const name = ref.ref.slice('refs/heads/'.length);
    if (!SHA.test(name.slice(prefix.length)) || !SHA.test(ref.object?.sha || '')) throw new Error('Unexpected publishing review branch. Inspect GitHub before proceeding.');
    const rows = await prsForBranch(request, config, name);
    const pending = rows.filter(pr => pr.state === 'open');
    if (pending.length > 1) throw new Error('Multiple open reviews exist for the same publication.');
    if (!pending.length && rows.length) {
      if (name === branch) throw new Error('A review for this source revision was closed. Resolve that review before creating another submission.');
      continue;
    }
    if (active) throw new Error('Multiple unresolved publisher branches exist. Inspect them before proceeding.');
    const currentSha = await readBranch(request, name);
    if (!currentSha || currentSha !== ref.object.sha || (pending.length && pending[0].head.sha !== currentSha)) throw new Error('A publishing review branch changed. Inspect GitHub before retrying.');
    if (name !== branch || !await exactCommit(request, currentSha, baseSha, treeSha)) {
      const handle = pending.length ? `#${pending[0].number}` : name;
      throw new Error(`Another saved review (${handle}) already exists for this content. Resume it or resolve it in GitHub; no competing submission was created.`);
    }
    active = { branch, commitSha: currentSha, pr: pending[0] || null };
  }
  return active;
}

/** Only called after the existing protected-main writer decides to request
 * review, or when an exact unfinished review already exists. Every recovery
 * read is fail-closed. POST is never retried blindly. */
export async function ensurePublisherReview({ request, config, identity, baseSha, treeSha, commitSha, title }) {
  assertRepo(config);
  const branch = reviewBranch(identity, baseSha);
  if (!SHA.test(treeSha || '') || !SHA.test(commitSha || '') || !await exactCommit(request, commitSha, baseSha, treeSha)) throw new Error('Could not verify the intended review commit.');
  let saved = await inspectPublisherReview({ request, config, identity, baseSha, treeSha });
  if (saved?.pr) return resultFor(saved.pr, config, branch, saved.commitSha);
  if (await readPublishingHead(request, 'main') !== baseSha) throw new Error('Main changed before the review was opened. Refresh and review the saved source.');
  let savedSha = saved?.commitSha;
  if (!savedSha) {
    try {
      await request('/git/refs', { method: 'POST', body: { ref: 'refs/heads/' + branch, sha: commitSha } });
    } catch (error) {
      // An ambiguous response may still have created the branch.
      const observed = await readBranch(request, branch);
      if (!observed) throw new Error('Review branch creation could not be confirmed. Check GitHub before retrying.', { cause: error });
    }
    savedSha = await readBranch(request, branch);
    if (!savedSha || !await exactCommit(request, savedSha, baseSha, treeSha)) throw new Error('The saved review branch contains different content. No competing submission was created.');
  }
  // A concurrent caller may have opened the same review while we waited.
  const existing = await prsForBranch(request, config, branch);
  if (existing.length) {
    if (existing.length === 1 && existing[0].state === 'open') return resultFor(existing[0], config, branch, savedSha);
    throw new Error('A review already exists for this branch. Inspect it before publishing.');
  }
  if (await readPublishingHead(request, 'main') !== baseSha || await readBranch(request, branch) !== savedSha) throw new Error('The publishing base or review branch changed. No new pull request was opened.');
  try {
    const pr = await request('/pulls', { method: 'POST', body: {
      title, head: branch, base: 'main',
      body: 'Created by the CCG Content Publisher. Independent validation and existing merge protections remain mandatory.'
    } });
    return resultFor(pr, config, branch, savedSha);
  } catch (error) {
    const recovered = await prsForBranch(request, config, branch);
    if (recovered.length === 1 && recovered[0].state === 'open') return resultFor(recovered[0], config, branch, savedSha);
    throw new Error('Review creation could not be confirmed. A saved branch may exist; inspect GitHub before retrying.', { cause: error });
  }
}

// Even if main now allows direct writes, never bypass a saved review.
export async function findPendingPublisherReview(options) {
  if (options.config.branch !== 'main') return null;
  const active = await inspectPublisherReview(options);
  return active ? ensurePublisherReview(options) : null;
}

export async function readSavedPublisherReview({ request, config, identity, baseSha, treeSha }) {
  assertRepo(config);
  const branch = reviewBranch(identity, baseSha);
  const sha = await readBranch(request, branch);
  const rows = await prsForBranch(request, config, branch);
  if (rows.length > 1) return { state: 'ambiguous', branch };
  const pr = rows[0];
  if (pr?.state === 'closed') return { state: 'closed', prNumber: pr.number, branch };
  if (!sha) return { state: pr ? 'ambiguous' : 'missing', branch };
  if (!await exactCommit(request, sha, baseSha, treeSha)) return { state: 'different', branch };
  if (!pr) return { state: 'branch-saved', branch };
  if (pr.head.sha !== sha) return { state: 'different', branch };
  return { state: 'open', ...resultFor(pr, config, branch, sha) };
}
