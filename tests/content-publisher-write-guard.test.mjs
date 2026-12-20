import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { readPublishingHead, advancePublishingRef } from '../admin/js/content-publisher-write-guard.mjs';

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
  assert.match(js, /fetchGithubJsonFile\(\{ \.\.\.config, branch: baseSha \}, sourcePath\)/);
  assert.match(js, /const headSha = sourceBase \|\| baseSha;/);
  assert.match(js, /parents: \[headSha\]/);
  assert.match(js, /validateRepositoryArtwork\(\{ \.\.\.config, branch: sourceBase \}, entry.thumbnail/);
  assert.match(js, /validateRepositoryArtwork\(\{ \.\.\.config, branch: sourceBase \}, boxPath/);
  assert.match(edit, /ccgEditFetchJsonFile\(snapshot, CCG_EDIT_SOURCE_PATH\)/);
  assert.match(edit, /ccgEditFileExists\(snapshot, entry.thumbnail\)/);
  assert.match(edit, /ccgEditCommit\(config, files, .*entry.slug, baseSha\)/);
  assert.match(edit, /parents: \[headSha\]/);
  assert.match(js, /return advancePublishingRef\(/);
  assert.match(edit, /return advancePublishingRef\(/);
});
