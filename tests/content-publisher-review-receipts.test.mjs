import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { reviewIdentity, reviewBranch, inspectPublisherReview, ensurePublisherReview, readSavedPublisherReview } from '../admin/js/content-publisher-review.mjs';
import { openFeatureReceipts, checkFeatureReceipt } from '../admin/js/content-publisher-feature-receipts.mjs';

const base = 'a'.repeat(40), tree = 'b'.repeat(40), candidate = 'c'.repeat(40), retryCommit = 'd'.repeat(40);
const changedTree = 'e'.repeat(40), changedCommit = 'f'.repeat(40), newer = '1'.repeat(40);
const config = { owner: 'owner', repo: 'repo', branch: 'main', token: 'not-stored' };
const identity = reviewIdentity('feature', 'example', 'retro-events');
const branch = reviewBranch(identity, base);
const rejection = status => Object.assign(new Error('request failed'), { status });
function fakeGitHub({ lostBranch = false, lostPr = false } = {}) {
  const refs = new Map([['main', base]]);
  const commits = new Map([
    [candidate, { sha: candidate, tree: { sha: tree }, parents: [{ sha: base }] }],
    [retryCommit, { sha: retryCommit, tree: { sha: tree }, parents: [{ sha: base }] }],
    [changedCommit, { sha: changedCommit, tree: { sha: changedTree }, parents: [{ sha: base }] }]
  ]);
  const prs = [], mutations = [];
  const repo = { full_name: 'owner/repo' };
  const makePr = (branch, sha, state = 'open') => ({ number: prs.length + 1, state,
    head: { ref: branch, sha, repo }, base: { ref: 'main', repo } });
  const request = async (endpoint, options = {}) => {
    const url = new URL(endpoint, 'https://api.test');
    const pathname = decodeURIComponent(url.pathname);
    if (options.method) mutations.push({ pathname, ...options });
    if (pathname.startsWith('/git/matching-refs/heads/')) {
      const prefix = pathname.slice('/git/matching-refs/heads/'.length);
      return [...refs].filter(([name]) => name.startsWith(prefix)).map(([name, sha]) => ({ ref: 'refs/heads/' + name, object: { sha } }));
    }
    if (pathname.startsWith('/git/ref/heads/')) {
      const branch = pathname.slice('/git/ref/heads/'.length), sha = refs.get(branch);
      if (!sha) throw rejection(404);
      return { ref: 'refs/heads/' + branch, object: { sha } };
    }
    if (pathname.startsWith('/git/commits/')) {
      const commit = commits.get(pathname.split('/').at(-1));
      if (!commit) throw rejection(404);
      return commit;
    }
    if (pathname === '/git/refs' && options.method === 'POST') {
      const name = options.body.ref.slice('refs/heads/'.length);
      if (refs.has(name)) throw rejection(422);
      refs.set(name, options.body.sha);
      if (lostBranch) { lostBranch = false; throw new Error('lost response'); }
      return { ref: options.body.ref, object: { sha: options.body.sha } };
    }
    if (pathname === '/pulls' && options.method === 'POST') {
      const name = options.body.head;
      if (prs.some(pr => pr.head.ref === name && pr.state === 'open')) throw rejection(422);
      const pr = makePr(name, refs.get(name)); prs.push(pr);
      if (lostPr) { lostPr = false; throw new Error('lost response'); }
      return pr;
    }
    if (pathname === '/pulls') {
      const head = url.searchParams.get('head')?.slice('owner:'.length);
      const state = url.searchParams.get('state');
      return prs.filter(pr => (!head || pr.head.ref === head) && (state === 'all' || pr.state === state));
    }
    throw new Error('Unexpected endpoint: ' + endpoint);
  };
  const options = { request, config, identity, baseSha: base, treeSha: tree, commitSha: candidate, title: 'Add example' };
  return { refs, commits, prs, mutations, makePr, request, options };
}
test('deterministic review identities separate sections, games and awards', () => {
  assert.equal(branch, 'admin/publisher-review/feature/retro-events/example/' + base);
  assert.notEqual(reviewBranch(reviewIdentity('feature', 'example', 'retro-specials'), base), branch);
  assert.notEqual(reviewBranch(reviewIdentity('game-edit', 'example'), base), branch);
  assert.throws(() => reviewIdentity('feature', '../malicious', 'retro-events'), /Invalid/);
  assert.throws(() => reviewIdentity('awards', 'example'), /Invalid/);
});
test('exact repeat reuses a single branch and PR even if commit object was recreated', async () => {
  const f = fakeGitHub();
  const first = await ensurePublisherReview(f.options);
  const second = await ensurePublisherReview({ ...f.options, commitSha: retryCommit });
  assert.deepEqual(first, second);
  assert.equal(first.commitSha, candidate);
  assert.equal(f.prs.length, 1);
  assert.equal(f.mutations.length, 2);
  assert.equal((await inspectPublisherReview(f.options)).pr.number, first.prNumber);
});
test('lost branch and PR responses are reconciled without blind duplicate POSTs', async () => {
  const f = fakeGitHub({ lostBranch: true, lostPr: true });
  const first = await ensurePublisherReview(f.options);
  assert.equal(first.prNumber, 1);
  assert.equal(f.mutations.length, 2);
  assert.equal((await readSavedPublisherReview(f.options)).state, 'open');
});
test('two concurrent review requests converge on one branch and one open PR', async () => {
  const f = fakeGitHub();
  const result = await Promise.all([ensurePublisherReview(f.options), ensurePublisherReview({ ...f.options, commitSha: retryCommit })]);
  assert.equal(result[0].prNumber, result[1].prNumber);
  assert.equal(result[0].commitSha, result[1].commitSha);
  assert.equal(f.prs.length, 1);
  assert.equal(f.refs.size, 2);
  assert.equal(f.mutations.every(call => call.method === 'POST'), true);
});
test('different pending content or a changed base cannot create a competing PR', async () => {
  const f = fakeGitHub();
  await ensurePublisherReview(f.options);
  await assert.rejects(ensurePublisherReview({ ...f.options, treeSha: changedTree, commitSha: changedCommit }), /Another saved review/);
  f.refs.set('main', newer);
  f.commits.set(changedCommit, { sha: changedCommit, tree: { sha: changedTree }, parents: [{ sha: newer }] });
  await assert.rejects(inspectPublisherReview({ ...f.options, baseSha: newer, treeSha: changedTree }), /Another saved review/);
  assert.equal(f.mutations.length, 2);
});
test('a closed former review is not reopened, but newer base can have a new reviewed edit', async () => {
  const f = fakeGitHub();
  await ensurePublisherReview(f.options);
  f.prs[0].state = 'closed';
  await assert.rejects(ensurePublisherReview(f.options), /closed/);
  f.refs.set('main', newer);
  f.commits.set(changedCommit, { sha: changedCommit, tree: { sha: changedTree }, parents: [{ sha: newer }] });
  const next = await ensurePublisherReview({ ...f.options, baseSha: newer, treeSha: changedTree, commitSha: changedCommit });
  assert.equal(next.prNumber, 2);
  assert.equal(f.prs[0].state, 'closed');
});
test('an open legacy review or unverified ref blocks new publication', async () => {
  const f = fakeGitHub();
  const legacy = 'admin/publish-example-123456789';
  f.refs.set(legacy, candidate); f.prs.push(f.makePr(legacy, candidate));
  await assert.rejects(inspectPublisherReview(f.options), /earlier publisher review/);
  assert.equal(f.mutations.length, 0);
  f.prs.length = 0;
  f.refs.set(branch, changedCommit);
  await assert.rejects(inspectPublisherReview(f.options), /Another saved review/);
  assert.equal(f.mutations.length, 0);
});
test('main change before branch creation is rejected without mutable writes', async () => {
  const f = fakeGitHub(); f.refs.set('main', newer);
  await assert.rejects(ensurePublisherReview(f.options), /Main changed/);
  assert.equal(f.mutations.length, 0);
});

const entry = { type: 'retro-events', slug: 'example', youtubeId: 'abcdefghijk', title: 'Feature' };
const revision = { entry, sourceSha: candidate, baseSha: base, treeSha: tree };
function memory() {
  const map = new Map();
  return { map, get length() { return map.size; }, key: index => [...map.keys()][index] ?? null, getItem: key => map.get(key) ?? null, setItem: (key,value) => map.set(key,value), removeItem: key => map.delete(key) };
}
test('receipts persist before ref update, scope account/repository/branch and keep no token or description', () => {
  const storage = memory(), store = openFeatureReceipts({ storage, userId: 'alice', config });
  const result = store.prepare({ ...revision, entry: { ...entry, description: 'Private draft text' } });
  assert.equal(result.status, 'prepared');
  assert.equal(openFeatureReceipts({ storage, userId: 'alice', config }).list()[0].sourceSha, candidate);
  assert.equal(openFeatureReceipts({ storage, userId: 'bob', config }).list().length, 0);
  assert.equal(openFeatureReceipts({ storage, userId: 'alice', config: { ...config, repo: 'other' } }).list().length, 0);
  assert.equal(openFeatureReceipts({ storage, userId: 'alice', config: { ...config, branch: 'dev' } }).list().length, 0);
  assert.doesNotMatch([...storage.map.values()][0], /not-stored|Private draft text/);
  assert.throws(() => store.prepare(revision), /unresolved/);
  store.update(result, 'live');
  const next = store.prepare({ ...revision, sourceSha: retryCommit });
  assert.equal(next.sourceSha, retryCommit);
  assert.throws(() => store.update(result, 'accepted'), /changed/);
  assert.throws(() => store.forget(result), /changed/);
  store.forget(next);
  assert.equal(store.list().length, 0);
});
test('storage failure or a corrupt receipt refuses to prepare a new mutable write', () => {
  const storage = memory(), store = openFeatureReceipts({ storage, userId: 'alice', config });
  const receipt = store.prepare(revision);
  storage.setItem([...storage.map.keys()][0], 'invalid JSON');
  assert.throws(() => store.prepare(revision), /unreadable/);
  assert.throws(() => store.update(receipt,'live'), /unreadable/);
  const unavailable = { ...memory(), setItem() { throw new Error('storage quota'); } };
  assert.throws(() => openFeatureReceipts({ storage: unavailable, userId: 'alice', config }).prepare(revision), /storage quota/);
});
test('read-only recovery checks exact source and current page; pending review or missing source cannot be marked live', async () => {
  const f = fakeGitHub(), store = openFeatureReceipts({ storage: memory(), userId: 'alice', config }), receipt = store.prepare(revision);
  let current = [entry], live = false, probes = 0;
  const options = { receipt, config, request: f.request, productionRepo: 'owner/repo',
    fetchRecords: async (type, sha) => sha === candidate ? [entry] : current,
    verifyLive: async (record,pinnedRecords) => { assert.deepEqual(record,entry);assert.equal(pinnedRecords,current);probes++; return live; } };
  assert.equal((await checkFeatureReceipt(options)).status, 'accepted');
  live = true;
  assert.equal((await checkFeatureReceipt(options)).status, 'live');
  current = [{ ...entry, title: 'Previous title' }];
  assert.equal((await checkFeatureReceipt(options)).status, 'unconfirmed');
  assert.equal(probes, 2);
  await ensurePublisherReview(f.options);
  const priorWrites = f.mutations.length;
  const review = await checkFeatureReceipt(options);
  assert.equal(review.status, 'review');
  assert.equal(review.prNumber, 1);
  assert.equal(f.mutations.length, priorWrites);
  f.prs[0].state = 'closed';
  assert.equal((await checkFeatureReceipt(options)).status, 'unconfirmed');
  assert.equal(f.mutations.length, priorWrites);
});
test('an invalid receipt commit or non-main branch never claims production verification', async () => {
  const f = fakeGitHub(), receipt = openFeatureReceipts({ storage: memory(), userId: 'alice', config }).prepare(revision);
  const dev = { ...config, branch: 'dev' }; f.refs.set('dev', base);
  const options = { receipt, config: dev, request: f.request, productionRepo: 'owner/repo', fetchRecords: async () => [entry], verifyLive: async () => { throw new Error('must not probe production'); } };
  assert.equal((await checkFeatureReceipt(options)).status, 'accepted');
  assert.equal((await checkFeatureReceipt({ ...options, config, productionRepo: 'different/repo' })).status, 'accepted');
  f.commits.get(candidate).tree.sha = changedTree;
  await assert.rejects(checkFeatureReceipt(options), /prepared commit could not be verified/);
});
test('receipts and both shared fallback writers wired before mutable ref operations', () => {
  const js = fs.readFileSync('admin/js/content-publisher.js','utf8');
  const edit = fs.readFileSync('admin/js/content-publisher-existing-game-update.js','utf8');
  const writer = js.slice(js.indexOf('async function commitFiles'), js.indexOf('async function githubRequest'));
  assert.ok(writer.indexOf('onPrepared?.(') < writer.indexOf('return advancePublishingRef('));
  assert.match(writer, /fallback: \(\) => ensurePublisherReview\(review\)/);
  assert.match(edit, /fallback: \(\) => ensurePublisherReview\(review\)/);
  assert.doesNotMatch(writer, /admin\/publish-.*Date\.now/);
  assert.doesNotMatch(edit, /admin\/update-.*Date\.now/);
  assert.match(js, /onPrepared: revision => \{ prepared = receipts.prepare/);
  assert.match(js, /checkSelectedFeatureReceipt/);
});

test('feature receipt does not claim live when protected main changes during the public probe', async()=>{
  const f=fakeGitHub(),receipt=openFeatureReceipts({storage:memory(),userId:'alice',config}).prepare(revision);
  const result=await checkFeatureReceipt({receipt,config,request:f.request,productionRepo:'owner/repo',fetchRecords:async()=>[entry],
    verifyLive:async()=>{f.refs.set('main',changedCommit);return true;}});
  assert.equal(result.status,'accepted');assert.match(result.message,/Main changed/);assert.equal(f.mutations.length,0);
});
