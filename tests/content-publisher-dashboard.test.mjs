import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isSafePublisherThumbnailPath } from '../admin/js/content-publisher-asset-preflight.mjs';
import { openFeatureReceipts } from '../admin/js/content-publisher-feature-receipts.mjs';
import { planFeatureRollback } from '../admin/js/content-publisher-feature-identity.mjs';
const prior = { type: 'retro-specials', slug: 'test-feature', id: 'test-feature', youtubeId: 'abcdefghijk', title: 'Original', description: 'Curated text', membersOnly: true, seo: { title: 'Old title' }, order: 10, custom: { preserve: true } };
const edited = { ...prior, title: 'Edited', description: 'Updated copy', youtubeId: 'ABCDEFGHIJK', membersOnly: false };
const sibling = { ...prior, id: 'other', slug: 'other', youtubeId: '12345678901' };
const receipt = { type: prior.type, slug: prior.slug, videoId: edited.youtubeId };
function data(records = [sibling, edited], other = []) { return { 'retro-specials': records, 'retro-events': other, 'amiga-demo-music': [] }; }
function plan(previousRecords = [prior], preparedRecords = [edited], datasets = data()) { return planFeatureRollback({ receipt, previousRecords, preparedRecords, datasets }); }
test('rollback restores exactly one record, preserving newer unrelated catalogue records and order', () => {
  const result = plan();
  assert.deepEqual(result.nextEntries, [sibling, prior]);
  assert.deepEqual(result.previous, prior);
  assert.deepEqual(result.submitted, edited);
  assert.equal(result.nextEntries[0], sibling);
});
test('rollback cannot remove a newly created feature or resolve ambiguous previous records', () => {
  assert.throws(() => plan([]), /No unique previous/);
  assert.throws(() => plan([prior, prior]), /No unique previous/);
});
test('rollback refuses superseded, missing or duplicated source records', () => {
  for (const records of [[{...edited, custom: { preserve: false }}], [], [edited, edited]]) assert.throws(() => plan([prior], [edited], data(records)), /current feature differs/);
});
test('rollback refuses video reuse in another section, malformed prepared identity and no-op', () => {
  assert.throws(() => plan([prior], [edited], data([edited], [{...sibling, type: 'retro-events', youtubeId: prior.youtubeId}])), /duplicate YouTube ID/);
  assert.throws(() => plan([prior], [{...edited, id: 'different'}]), /not a verified/);
  assert.throws(() => plan([edited], [edited]), /not a verified/);
});
test('dashboard routes and preflight controls are uniquely present; review rollback never advances main directly', () => {
  const html = readFileSync('admin/content-publisher.html','utf8');
  const js = readFileSync('admin/js/content-publisher.js','utf8');
  for (const name of ['game','feature','zzap']) {
    assert.equal(html.split('data-preflight="' + name + '"').length - 1, 1);
    assert.equal(html.split('data-preflight-result="' + name + '"').length - 1, 1);
  }
  assert.match(html, /data-panel="overview"/);
  assert.match(js, /identity: row.identity, reviewOnly: true, onPrepared/);
  assert.match(js, /if \(reviewOnly \|\| existing\) return ensurePublisherReview\(review\)/);
  assert.match(js, /revision !== preflightGeneration\[kind\]/);
  assert.match(js, /snapshot !== formSnapshot\(kind\)/);
  const preflight = js.slice(js.indexOf('async function runPublishingPreflight('), js.indexOf('function sourceReceiptMessage('));
  assert.doesNotMatch(preflight, /commitFiles\(|advancePublishingRef\(|method: 'POST'|method: 'PATCH'/);
  assert.match(preflight, /prepareNewGameFiles/);
  assert.match(preflight, /preflightExistingGame/);
  assert.match(preflight, /validateGamePublisherSource\(/);
  assert.doesNotMatch(js, /\[data-action=\+action\+\]/);
  assert.match(preflight, /prepareFeatureWrite/);
  assert.match(preflight, /githubFileExists/);
});

test('rollback receipt is durable, scoped, and retains the original commit pointer before review', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key,value) => data.set(key,value), get length() { return data.size; }, key: i => Array.from(data.keys())[i] };
  const config = { owner: 'owner', repo: 'repo', branch: 'main' };
  const store = openFeatureReceipts({ storage, userId: 'admin', config });
  const original = store.prepare({ entry: edited, sourceSha: 'a'.repeat(40), baseSha: 'b'.repeat(40), treeSha: 'c'.repeat(40) });
  const prepared = store.prepareRollback(original, { entry: prior, sourceSha: 'd'.repeat(40), baseSha: 'e'.repeat(40), treeSha: 'f'.repeat(40) });
  assert.equal(prepared.rollbackOf, original.sourceSha);
  assert.equal(prepared.status, 'prepared');
  assert.equal(store.get(prior.type, prior.slug).videoId, prior.youtubeId);
  assert.throws(() => store.prepareRollback(original, { entry: prior }), /changed/);
  assert.equal(openFeatureReceipts({ storage, userId: 'other', config }).list().length, 0);
});
test('artwork paths cannot traverse out of the allowed catalogue or encode separators', () => {
  const prefix = 'resources/images/thumbnails/all/';
  for (const path of ['../other.webp', 'nested/../../other.webp', '%2e%2e/other.webp', 'nested//other.webp', 'nested/./other.webp', 'x\\other.webp']) assert.equal(isSafePublisherThumbnailPath(prefix + path), false, path);
  assert.equal(isSafePublisherThumbnailPath(prefix + 'Valid Game.webp'), true);
  assert.equal(isSafePublisherThumbnailPath(prefix + 'subdir/legacy.png'), true);
});
