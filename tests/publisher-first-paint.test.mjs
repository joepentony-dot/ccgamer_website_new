import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { renderPublisherPage } = require('../scripts/generate-publisher-pages.js');
const { normaliseHtml } = require('../scripts/normalize-public-header-shell.js');
const { buildPublisherGroups } = require('../scripts/publisher-utils.js');
const groups = buildPublisherGroups(JSON.parse(fs.readFileSync('games/games.json', 'utf8')));
const pilots = new Set(['konami', 'melbourne-house']);
const link = '<link rel="stylesheet" href="/resources/css/ccg-archive-directory.css" data-ccg-archive-directory-style="true">';
const marker = 'data-ccg-directory="publisher-record"';

test('publisher pilots render the directory contract statically without affecting other archives', () => {
  for (const group of groups) {
    const generated = renderPublisherPage(group, {});
    const expected = pilots.has(group.slug) ? 1 : 0;
    assert.equal(generated.split(link).length - 1, expected, group.slug);
    assert.equal(generated.split(marker).length - 1, expected, group.slug);
    if (!expected) continue;
    const normalized = normaliseHtml(generated);
    assert.ok(normalized.applicable && !normalized.malformed);
    assert.equal(normalized.html.split(link).length - 1, 1);
    assert.ok(normalized.html.indexOf(link) < normalized.html.indexOf('data-ccg-public-header-first-paint-style'));
    assert.equal(normaliseHtml(normalized.html).html, normalized.html);
    const page = fs.readFileSync('games/publishers/' + group.slug + '/index.html', 'utf8');
    assert.equal(page.split(link).length - 1, 1);
    assert.equal(page.split(marker).length - 1, 1);
    assert.ok(page.indexOf(link) < page.indexOf('data-ccg-public-header-first-paint-style'));
    assert.ok(page.indexOf(link) < page.indexOf('</head>'));
    assert.match(page, /data-publisher-game-card/);
  }
  for (const slug of pilots) assert.ok(groups.some(group => group.slug === slug));
  const runtime = fs.readFileSync('js/publisher-pages.js', 'utf8');
  assert.match(runtime, /document\.querySelector\('link\[href="' \+ ARCHIVE_DIRECTORY_CSS \+ '"\]'\)/);
});

test('publisher comparisons retain both pilot targets and unchanged Lighthouse limits', () => {
  const workflow = fs.readFileSync('.github/workflows/category-omega-validation.yml', 'utf8');
  assert.ok(workflow.includes('for publisher in konami melbourne-house; do'));
  assert.ok(workflow.includes('for target in "${targets[@]}"; do'));
  assert.ok(workflow.includes('const clsAllowance = 0.03;'));
  assert.ok(workflow.includes('const lcpAllowance = before.lcp * 0.15 + 250;'));
});
