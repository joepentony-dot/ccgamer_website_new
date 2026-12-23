import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { readPublishingHead, advancePublishingRef, requireCurrentGameBaseline, updatedSourceUrls } from '../admin/js/content-publisher-write-guard.mjs';

const baseSha = 'a'.repeat(40), commitSha = 'b'.repeat(40), otherSha = 'c'.repeat(40);
function fixture({ heads = [baseSha], patchError, branch = 'main' } = {}) {
  const calls = [];
  let fallbackCount = 0;
  let readIndex = 0;
  const request = async (endpoint, options) => {
    calls.push({ endpoint, options });
    if (options?.method === 'PATCH') {
      if (patchError) throw patchError;
      return {};
    }
    return { object: { sha: heads[Math.min(readIndex++, heads.length - 1)] } };
  };
  const run = () => advancePublishingRef({ request, branch, baseSha, commitSha, fallback: async () => {
    fallbackCount++;
    return { mode: 'pr' };
  } });
  return { calls, run, fallbackCount: () => fallbackCount };
}
const rejection = status => Object.assign(new Error('rejected'), { status });

test('pinned revision advances without forcing Git history', async () => {
  const f = fixture();
  assert.deepEqual(await f.run(), { mode: 'direct', commitSha });
  assert.deepEqual(f.calls[1].options.body, { sha: commitSha, force: false });
  assert.equal(f.fallbackCount(), 0);
});
test('changed head before write prevents even a PATCH', async () => {
  const f = fixture({ heads: [otherSha] });
  await assert.rejects(f.run(), /repository changed/);
  assert.equal(f.calls.length, 1);
  assert.equal(f.fallbackCount(), 0);
});
test('concurrent publication between precheck and PATCH cannot create stale review PR', async () => {
  const f = fixture({ heads: [baseSha, otherSha], patchError: rejection(422) });
  await assert.rejects(f.run(), /repository changed/);
  assert.equal(f.fallbackCount(), 0);
});
test('lost response after an applied update is reconciled without another write', async () => {
  const f = fixture({ heads: [baseSha, commitSha], patchError: new Error('network down') });
  assert.deepEqual(await f.run(), { mode: 'direct', commitSha });
  assert.equal(f.fallbackCount(), 0);
});
test('ambiguous network or server error cannot create fallback', async () => {
  for (const patchError of [new Error('network down'), rejection(500), rejection(401), rejection(429)]) {
    const f = fixture({ patchError });
    await assert.rejects(f.run(), /could not be confirmed/);
    assert.equal(f.fallbackCount(), 0);
  }
});
test('definitive protected-main rejection retains existing review route when head unchanged', async () => {
  for (const status of [403, 422]) {
    const f = fixture({ patchError: rejection(status) });
    assert.equal((await f.run()).mode, 'pr');
    assert.equal(f.fallbackCount(), 1);
  }
});
test('non-main failure never falls back to main', async () => {
  const f = fixture({ branch: 'admin/test', patchError: rejection(403) });
  await assert.rejects(f.run(), /could not be confirmed/);
  assert.equal(f.fallbackCount(), 0);
  assert.equal(f.calls[0].endpoint, '/git/ref/heads/admin/test');
});
test('malformed or unavailable revision fails closed', async () => {
  await assert.rejects(readPublishingHead(async () => ({ object: { sha: 'main' } }), 'main'), /Could not verify/);
  const f = fixture({ heads: [baseSha, ''], patchError: rejection(403) });
  await assert.rejects(f.run(), /Could not verify/);
  assert.equal(f.fallbackCount(), 0);
});

test('all source writers retain the immutable source revision for the resulting commit', () => {
  const js = fs.readFileSync('admin/js/content-publisher.js', 'utf8');
  const edit = fs.readFileSync('admin/js/content-publisher-existing-game-update.js', 'utf8');
  assert.match(js, /githubFileExists\(\{ \.\.\.config, branch: baseSha \}, sourcePath\)/);
  assert.match(js, /const snapshot = \{ \.\.\.config, branch: baseSha \};/);
  assert.match(js, /fetchGithubJsonFile\(snapshot, SOURCE_PATHS\[type\]\)/);
  assert.match(js, /const headSha = sourceBase \|\| baseSha;/);
  assert.match(js, /parents: \[headSha\]/);
  assert.match(js, /validateRepositoryArtwork\(\{ \.\.\.config, branch: sourceBase \}, entry.thumbnail/);
  assert.match(js, /validateRepositoryArtwork\(\{ \.\.\.config, branch: sourceBase \}, boxPath/);
  assert.match(edit, /ccgEditFetchJsonFile\(snapshot, CCG_EDIT_SOURCE_PATH\)/);
  assert.match(edit, /validateEditArtworkBytes\(entry.thumbnail, bytes\)/);
  assert.match(edit, /ccgEditCommit\(config, files, .*entry.slug, baseSha, originalSlug, revision =>/);
  assert.match(edit, /parents: \[headSha\]/);
  assert.match(js, /return advancePublishingRef\(/);
  assert.match(edit, /return advancePublishingRef\(/);
});

test('baseline accepts unchanged JSON record even if object key order changes', () => {
  const baseline = { slug: 'test', credits: { publisher: ['A', 'B'], coder: 'C' } };
  assert.doesNotThrow(() => requireCurrentGameBaseline(baseline, { credits: { coder: 'C', publisher: ['A', 'B'] }, slug: 'test' }, 'test'));
});
test('baseline blocks stale editorial copy, hidden credits, reordered arrays, deleted record and wrong selection', () => {
  const baseline = { slug: 'test', description: 'curated', credits: { publisher: ['A', 'B'], coder: 'C' } };
  for (const current of [
    { ...baseline, description: 'new curated' },
    { ...baseline, credits: { ...baseline.credits, coder: 'D' } },
    { ...baseline, credits: { ...baseline.credits, publisher: ['B', 'A'] } },
    { ...baseline, extra: 'new field' }, null
  ]) assert.throws(() => requireCurrentGameBaseline(baseline, current, 'test'), /Nothing was saved/);
  assert.throws(() => requireCurrentGameBaseline(baseline, baseline, 'other'), /Nothing was saved/);
  assert.throws(() => requireCurrentGameBaseline(null, baseline, 'test'), /Nothing was saved/);
});
test('unchanged first source preserves every verified source URL', () => {
  const urls = ['https://example.org/first', 'https://example.org/second'];
  assert.deepEqual(updatedSourceUrls(urls, urls[0]), urls);
  assert.deepEqual(updatedSourceUrls(urls, 'https://example.org/replacement'), ['https://example.org/replacement']);
  assert.deepEqual(updatedSourceUrls(urls, ''), []);
  assert.equal(updatedSourceUrls(undefined, ''), undefined);
});
test('single edit submit owner captures original baseline and blocks before Git object creation', () => {
  const status = fs.readFileSync('admin/js/content-publisher-status-reconciler.js', 'utf8');
  const edit = fs.readFileSync('admin/js/content-publisher-existing-game-update.js', 'utf8');
  assert.match(status, /ccgUpdateExistingGame\(recoveryState.originalGame\)/);
  assert.doesNotMatch(status, /async function (?:updateExistingGame|commitFiles)\(/);
  assert.doesNotMatch(edit, /addEventListener\('submit'/);
  assert.ok(edit.indexOf('await checkExistingGame({ baseline') < edit.indexOf('await ccgEditCommit(config'));
  assert.match(edit, /requireCurrentGameBaseline\(baseline, original, originalSlug\)/);
  assert.match(status, /readPublishingHead\(endpoint => githubRequest\(config, endpoint\), config.branch\)/);
  assert.match(status, /window.confirm\('Reload this game from GitHub/);
  assert.match(status, /recoveryState.editBusy \|\| recoveryState.reloadBusy/);
});
