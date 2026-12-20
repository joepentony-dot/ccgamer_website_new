const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const roots = ['baseline','candidate'].map(x => path.resolve(x));
const [base, head] = roots;
const hints = "    <link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n    <link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n";
const pilots = new Set(['mastertronic','3-2-1-software']);
const read = (root, file) => fs.readFileSync(path.join(root,file),'utf8');
// The baseline may be pre-pilot or may already contain the exact pair after
// this release. Never strip partial, duplicated, misplaced or foreign hints.
function normaliseFontHints(html, expectation, label, staged = false) {
  const occurrences = html.split(hints).length - 1;
  const fontPreconnects = [...html.matchAll(/<link\b[^>]*>/gi)].filter(([tag]) =>
    /\brel\s*=\s*["']preconnect["']/i.test(tag) &&
    /\bhref\s*=\s*["']https:\/\/fonts\.(?:googleapis|gstatic)\.com\/?["']/i.test(tag));
  assert.ok(occurrences <= 1, label + ': duplicate exact font hints');
  assert.equal(fontPreconnects.length, occurrences * 2, label + ': partial or noncanonical font hints');
  if (expectation === 'required') assert.equal(occurrences, 1, label + ': missing pilot hints');
  if (expectation === 'forbidden') assert.equal(occurrences, 0, label + ': unexpected pilot hints');
  if (!occurrences) return html;
  const i = html.indexOf(hints);
  const headStart = html.indexOf('<head>');
  const headEnd = html.indexOf('</head>');
  const master = html.indexOf('/resources/css/ccg-master.css');
  assert.ok(headStart >= 0 && headStart < i && i < master && master < headEnd, label + ': hints must precede master CSS in head');
  if (!staged) assert.ok(html.startsWith('    <link rel="icon"', i + hints.length), label + ': hints must immediately precede favicon');
  return html.slice(0,i) + html.slice(i+hints.length);
}

function compareFontPilot(before, after, isPilot, label) {
  const original = normaliseFontHints(before, isPilot ? 'optional' : 'forbidden', label + ' baseline');
  const candidate = normaliseFontHints(after, isPilot ? 'required' : 'forbidden', label + ' candidate');
  assert.equal(candidate, original, label + ': unrelated HTML changed');
}

test('font parity accepts a clean baseline and an already-qualified baseline, rejects broken contracts', () => {
  const clean = '<head>\n    <link rel="icon" href="/favicon.ico">\n    <link rel="stylesheet" href="/resources/css/ccg-master.css">\n</head><body>unchanged</body>';
  const qualified = clean.replace('    <link rel="icon"', hints + '    <link rel="icon"');
  assert.doesNotThrow(() => compareFontPilot(clean, qualified, true, 'first rollout'));
  assert.doesNotThrow(() => compareFontPilot(qualified, qualified, true, 'subsequent change'));
  assert.doesNotThrow(() => compareFontPilot(clean, clean, false, 'non-pilot'));
  assert.throws(() => compareFontPilot(qualified, clean, true, 'removed'), /missing pilot/);
  assert.throws(() => compareFontPilot(clean, qualified.replace(hints, hints+hints), true, 'duplicate'), /duplicate/);
  assert.throws(() => compareFontPilot(clean, qualified.replace('    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n',''), true, 'partial'), /partial/);
  assert.throws(() => compareFontPilot(clean, qualified.replace(' crossorigin',''), true, 'noncanonical'), /noncanonical/);
  assert.throws(() => compareFontPilot(clean, clean.replace('</head>',hints+'</head>'), true, 'late'), /precede master/);
  assert.throws(() => compareFontPilot(clean, qualified, false, 'foreign route'), /unexpected pilot/);
  assert.throws(() => compareFontPilot(clean, qualified.replace('unchanged','changed'), true, 'editorial change'), /unrelated HTML/);
  assert.throws(() => compareFontPilot(qualified.replace(hints,hints+hints), qualified, true, 'bad baseline'), /duplicate/);
});

test('only the intended developer records receive early font-origin hints', () => {
  const generators = roots.map(root => require(path.join(root,'scripts/generate-developer-pages.js')));
  const groups = require(path.join(head,'scripts/developer-utils.js')).buildDeveloperGroups(JSON.parse(read(head,'games/games.json')));
  assert.ok(groups.length >= 2);
  for (const slug of pilots) assert.ok(groups.some(g=>g.slug===slug));
  for (const group of groups) {
    const before = generators[0].renderDeveloperPage(group);
    const after = generators[1].renderDeveloperPage(group);
    compareFontPilot(before, after, pilots.has(group.slug), group.slug);
  }
  assert.equal(generators[0].renderDeveloperIndex(groups), generators[1].renderDeveloperIndex(groups));
  for (const slug of pilots) {
    const relativePath = 'games/developers/'+slug+'/index.html';
    const before = read(base,relativePath), after = read(head,relativePath);
    compareFontPilot(before, after, true, relativePath);
    for (const root of roots) {
      const owner = require(path.join(root,'scripts/normalize-public-header-shell.js'));
      const file = path.join(root,relativePath);
      const staged = owner.normaliseHtml(read(root,relativePath),{root,relativePath});
      assert.ok(staged.applicable && !staged.malformed);
      assert.equal(owner.normaliseHtml(staged.html,{root,relativePath}).html,staged.html);
      const expectation = root === head || before.includes(hints) ? 'required' : 'forbidden';
      normaliseFontHints(staged.html, expectation, relativePath + ' staged ' + root, true);
      fs.writeFileSync(file,staged.html);
    }
  }
});
