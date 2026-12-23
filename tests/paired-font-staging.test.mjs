import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { buildPairedFontStage } from '../scripts/stage-paired-game-font-fixtures.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const route = slug => `games/${slug}/index.html`;
const snapshot = slugs => new Map(slugs.map(slug => [slug,fs.readFileSync(path.join(root,route(slug)))]));

test('paired font staging uses the real production first-paint box and credits owner without changing inputs', async () => {
  const slugs = ['ace-of-aces','wasteland','agony','gloom'];
  const before = snapshot(slugs);
  const result = await buildPairedFontStage(root, slugs);
  assert.equal(result.receipt.checked.changed, 0);
  assert.equal(result.receipt.checked.check, true);
  assert.equal(result.receipt.routes.length, slugs.length);
  for (const [i, slug] of slugs.entries()) {
    const row = result.receipt.routes[i];
    const html = result.files.get(route(slug)).toString('utf8');
    assert.equal(row.slug, slug);
    assert.equal(row.box, slug + '.webp');
    assert.equal(row.creditsPrefilled, true);
    assert.ok(html.includes(`data-ccg-box3d-lookup="${slug}:${slug}.webp"`));
    assert.ok(html.includes('data-ccg-credits-prefilled="true"'));
    assert.ok(html.includes('data-ccg-box3d-prefilled="true"'));
    assert.ok(!html.includes('class="game-hero__box3d" hidden'));
    assert.ok(html.includes('/resources/css/ccg-master-game-font-pilot.css'));
    assert.deepEqual(fs.readFileSync(path.join(root,route(slug))), before.get(slug));
  }
});

test('known missing artwork stays hidden with a definitive none lookup, including an all-missing measured set', async () => {
  const before = snapshot(['20-tons','ace-of-aces']);
  const result = await buildPairedFontStage(root, ['20-tons']);
  const html = result.files.get(route('20-tons')).toString('utf8');
  assert.equal(result.receipt.routes[0].box, null);
  assert.ok(html.includes('data-ccg-box3d-lookup="20-tons:none"'));
  assert.ok(html.includes('class="game-hero__box3d" hidden'));
  assert.ok(!html.includes('data-ccg-box3d-prefilled="true"'));
  assert.equal(result.receipt.checked.changed, 0);
  assert.ok(result.receipt.checked.eligible >= 1, 'positive guard must qualify generator --check');
  assert.ok(!result.files.has(route('ace-of-aces')), 'guard route is not a measured output');
  for(const [slug, source] of before) assert.deepEqual(fs.readFileSync(path.join(root,route(slug))),source);
});

test('invalid, duplicate, or non-catalogue routes fail closed; no guessed fallback', async () => {
  for (const slugs of [[], ['../admin'], ['gloom','gloom'], ['not-an-actual-ccg-game'], ['a','b','c','d','e']]) {
    await assert.rejects(buildPairedFontStage(root,slugs));
  }
});
