import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { renderPublisherPage } = require('../scripts/generate-publisher-pages.js');
const { normaliseHtml, applyPublisherRecordFirstPaint } = require('../scripts/normalize-public-header-shell.js');
const { buildPublisherGroups } = require('../scripts/publisher-utils.js');
const groups = buildPublisherGroups(JSON.parse(fs.readFileSync('games/games.json', 'utf8')));
const pilots = new Set(['konami', 'melbourne-house']);
const link = '<link rel="stylesheet" href="/resources/css/ccg-archive-directory.css" data-ccg-archive-directory-style="true">';
const fontHints = "<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n    <link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>";
const marker = 'data-ccg-directory="publisher-record"';

test('every publisher record renders the qualified directory contract, preserving staged archive content', () => {
  for (const group of groups) {
    const generated = renderPublisherPage(group, {});
    const expected = 1;
    assert.equal(generated.split(fontHints).length - 1, 1, group.slug);
    assert.ok(generated.indexOf(fontHints) < generated.indexOf('href="/resources/css/ccg-master.css"'));
    assert.equal(generated.split(link).length - 1, expected, group.slug);
    assert.equal(generated.split(marker).length - 1, expected, group.slug);
    const normalized = normaliseHtml(generated);
    assert.ok(normalized.applicable && !normalized.malformed);
    assert.equal(normalized.html.split(link).length - 1, 1);
    assert.ok(normalized.html.indexOf(link) < normalized.html.indexOf('data-ccg-public-header-first-paint-style'));
    assert.equal(normaliseHtml(normalized.html).html, normalized.html);
    const page = fs.readFileSync('games/publishers/' + group.slug + '/index.html', 'utf8');
    const staged = normaliseHtml(page, {publisherRecordFirstPaint:true});
    assert.ok(staged.applicable && !staged.malformed, group.slug);
    assert.equal(staged.html.split(link).length - 1, 1, group.slug);
    assert.equal(staged.html.split(marker).length - 1, 1, group.slug);
    assert.ok(staged.html.indexOf(link) < staged.html.indexOf('data-ccg-public-header-first-paint-style'));
    assert.equal(normaliseHtml(staged.html,{publisherRecordFirstPaint:true}).html, staged.html);
    const upgraded = applyPublisherRecordFirstPaint(page);
    assert.equal(upgraded.split(fontHints).length - 1, 1, group.slug);
    assert.ok(upgraded.indexOf(fontHints) < upgraded.indexOf('href="/resources/css/ccg-master.css"'));
    const media = 'class="ccg-publisher-game-card__media"';
    const framed = 'class="ccg-publisher-game-card__media ccg-publisher-game-card__image"';
    assert.equal(generated.split(framed).length - 1, group.games.length, group.slug);
    assert.equal(upgraded.split(media).length - 1, 0, group.slug);
    assert.equal(upgraded.split(framed).length - 1,
      page.split(media).length + page.split(framed).length - 2, group.slug);
    const strip = html => html.replace(fontHints + '\n    ', '').replaceAll(framed,media).replace(' '+marker,'').replace(/^[ \t]*<link rel="stylesheet" href="\/resources\/css\/ccg-archive-directory\.css" data-ccg-archive-directory-style="true">\r?\n/m,'');
    assert.equal(strip(upgraded),strip(page),group.slug+' content must be untouched');
    assert.match(staged.html, /data-publisher-game-card/);
  }
  for (const slug of pilots) assert.ok(groups.some(group => group.slug === slug));
  for (const file of ['games/publishers/index.html','games/genres/role-playing-games.html']) {
    const html = fs.readFileSync(file,'utf8');
    assert.equal(applyPublisherRecordFirstPaint(html),html);
  }
  const runtime = fs.readFileSync('js/publisher-pages.js', 'utf8');
  assert.match(runtime, /document\.querySelector\('link\[href="' \+ ARCHIVE_DIRECTORY_CSS \+ '"\]'\)/);
});

test('publisher comparisons retain both pilot targets and unchanged Lighthouse limits', () => {
  const workflow = fs.readFileSync('.github/workflows/category-omega-validation.yml', 'utf8');
  assert.ok(workflow.includes('publisher_samples=(the-hit-squad 2-99-classics)'));
  assert.ok(workflow.includes('for publisher in konami melbourne-house; do'));
  assert.ok(workflow.includes('for target in "${targets[@]}"; do'));
  assert.ok(workflow.includes('const clsAllowance = 0.03;'));
  assert.ok(workflow.includes('const lcpAllowance = before.lcp * 0.15 + 250;'));
});

test('publisher first-paint feature leaves unrelated staged HTML byte-identical', () => {
  const root=process.cwd();
  for (const relativePath of [
    'games/20-tons/index.html','games/zeewolf/index.html','games/publishers/index.html',
    'games/genres/index.html','games/genres/adventure-games.html','games/collections/top-picks.html',
    'music/david-whittaker/index.html','music/matt-furniss/index.html','home.html'
  ]) {
    const html=fs.readFileSync(relativePath,'utf8');
    const baseline=normaliseHtml(html,{root,relativePath,publisherRecordFirstPaint:false});
    const candidate=normaliseHtml(html,{root,relativePath,publisherRecordFirstPaint:true});
    assert.deepEqual(candidate,baseline,relativePath);
    assert.equal(applyPublisherRecordFirstPaint(html),html,relativePath);
  }
});


test('thumbnail frame uses existing isolated publisher CSS, not global card styling', () => {
  const css=fs.readFileSync('resources/css/publishers.css','utf8');
  assert.match(css,/\.ccg-publisher-game-card__image\s*\{[^}]*aspect-ratio:\s*16\s*\/\s*9/);
  assert.match(css,/\.ccg-publisher-game-card__image img\s*\{[^}]*object-fit:\s*cover/);
});
