const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const roots = ['baseline','candidate'].map(x => path.resolve(x));
const [base, head] = roots;
const hints = "    <link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n    <link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n";
const pilots = new Set(['mastertronic','3-2-1-software']);
const read = (root, file) => fs.readFileSync(path.join(root,file),'utf8');
test('only the intended developer records receive early font-origin hints', () => {
  const generators = roots.map(root => require(path.join(root,'scripts/generate-developer-pages.js')));
  const groups = require(path.join(head,'scripts/developer-utils.js')).buildDeveloperGroups(JSON.parse(read(head,'games/games.json')));
  assert.ok(groups.length >= 2);
  for (const slug of pilots) assert.ok(groups.some(g=>g.slug===slug));
  for (const group of groups) {
    const before = generators[0].renderDeveloperPage(group);
    const after = generators[1].renderDeveloperPage(group);
    assert.equal(after, pilots.has(group.slug) ? before.replace('    <link rel="icon"',hints+'    <link rel="icon"') : before,group.slug);
  }
  assert.equal(generators[0].renderDeveloperIndex(groups), generators[1].renderDeveloperIndex(groups));
  for (const slug of pilots) {
    const relativePath = 'games/developers/'+slug+'/index.html';
    const before = read(base,relativePath), after = read(head,relativePath);
    assert.equal(after.replace(hints,''),before);
    assert.equal(after.split(hints).length,2);
    assert.ok(after.indexOf(hints) < after.indexOf('/resources/css/ccg-master.css'));
    for (const root of roots) {
      const owner = require(path.join(root,'scripts/normalize-public-header-shell.js'));
      const file = path.join(root,relativePath);
      const staged = owner.normaliseHtml(read(root,relativePath),{root,relativePath});
      assert.ok(staged.applicable && !staged.malformed);
      assert.equal(owner.normaliseHtml(staged.html,{root,relativePath}).html,staged.html);
      if(root===head) assert.equal(staged.html.split(hints).length,2);
      fs.writeFileSync(file,staged.html);
    }
  }
});
