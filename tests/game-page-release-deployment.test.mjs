import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import { stagingSteps, workflowPath } from './qualify-pages-staging.mjs';

const workflow = fs.readFileSync(workflowPath, 'utf8');
test('Pages preserves publisher-owned game HTML and validates it before upload', () => {
  const steps = stagingSteps(workflow);
  assert.doesNotMatch(workflow, /node scripts\/prepare-seo-game-routes\.js --output-root _site/);
  assert.match(steps[0].script, /rsync -a --prune-empty-dirs/);
  assert.match(steps[1].script, /node scripts\/validate-seo-game-routes\.js --root _site/);
  assert.match(steps[1].script, /node scripts\/prepare-seo-genre-links\.js --root _site/);
  assert.match(steps[1].script, /node scripts\/generate-retro-pages\.js --root _site/);
  assert.match(steps[1].script, /node scripts\/generate-sitemaps\.js/);
  assert.match(steps[2].script, /normalize-public-header-shell\.js --root _site --check/);
  assert.match(steps[3].script, /python3 scripts\/ccg_game_page_release_audit\.py/);
  assert.match(steps[3].script, /--media-check/);
  assert.match(steps[3].script, /--report-dir "\$RUNNER_TEMP\/ccg-game-page-release"/);
  // Tracking must be added only after read-only game-page parity succeeds.
  assert.match(steps[5].script, /ensure-goatcounter-coverage\.js --root _site/);
  assert.match(steps[5].script, /ensure-goatcounter-coverage\.js --root _site --check/);
  assert.match(workflow, /uses: actions\/upload-pages-artifact@v4/);
  assert.match(workflow, /uses: actions\/deploy-pages@v4/);
});

test('production CTA smoke follows the existing deployment and precedes navigation checks', () => {
  const smoke = workflow.indexOf('name: Verify served approved emulator CTAs on GitHub Pages');
  assert(smoke > workflow.indexOf('uses: actions/deploy-pages@v4'));
  assert(smoke < workflow.indexOf('name: Dispatch custom-domain navigation verification'));
  const body = workflow.slice(smoke);
  for (const slug of ['chuckie-egg', 'friday-the-13th', 'samurai-warrior-the-battles-of-usagi-yojimbo']) assert(body.includes(slug));
  assert.match(body, /data-ccg-play-in-emulator="true"/);
  assert.match(body, /PAGE_URL: \$\{\{ steps\.deployment\.outputs\.page_url \}\}/);
});

test('qualification executes complete original shell blocks, with no upload/deploy commands', () => {
  const steps = stagingSteps(workflow);
  for (const step of steps) {
    assert(step.script.startsWith('set -euo pipefail\n'));
    assert.doesNotMatch(step.script, /actions\/(?:upload-pages-artifact|deploy-pages)|gh (?:pr merge|workflow run)/);
  }
  assert.match(steps[0].script, /cat > _site\/arcade\/lost-sizzler\/index\.html <<'EOF'[\s\S]*\nEOF\n/);
  assert.match(steps.at(-1).script, /du -sb _site/);
  assert.throws(() => stagingSteps(workflow.replace('        run: |', '        run: echo unsupported')), /Unsupported run block/);
  assert.throws(() => stagingSteps(workflow.replace('      - name: Check published-site size', '      - name: Unexpected step')), /every existing pre-upload/);
});

const require = createRequire(import.meta.url);
const fontPilot = require('../scripts/normalize-public-header-shell.js');

test('game font rollout preserves every master CSS rule and font weight on all audited routes', () => {
  const {
    GAME_FONT_PILOT_ROUTES, GAME_FONT_PILOT_MASTER, GAME_FONT_ORIGINAL_LINK,
    GAME_FONT_COMBINED_LINK, GAME_FONT_MASTER_IMPORT, deriveGameFontPilotCss, applyGameFontPilot
  } = fontPilot;
  const catalogue = JSON.parse(fs.readFileSync('games/games.json','utf8'));
  const known = new Set(catalogue.map(game=>'games/'+game.slug+'/index.html'));
  assert.equal(GAME_FONT_PILOT_ROUTES.length,669);
  assert.equal(new Set(GAME_FONT_PILOT_ROUTES).size,669);
  assert.ok(GAME_FONT_PILOT_ROUTES.every(route=>known.has(route)));
  assert.deepEqual(GAME_FONT_PILOT_ROUTES.slice(0,4), ['20-tons','zeewolf','1942','another-world'].map(slug=>'games/'+slug+'/index.html'));
  const master = fs.readFileSync('resources/css/ccg-master.css', 'utf8');
  const derived = deriveGameFontPilotCss(master);
  assert.equal(derived, master.replace(GAME_FONT_MASTER_IMPORT, ''));
  assert.doesNotMatch(derived, /@import\b/);
  assert.match(GAME_FONT_COMBINED_LINK, /Orbitron:wght@400;500;600;700;800;900/);
  assert.match(GAME_FONT_COMBINED_LINK, /Roboto:wght@300;400;500;700/);
  for (const route of GAME_FONT_PILOT_ROUTES) {
    const source = fs.readFileSync(route, 'utf8');
    const staged = fontPilot.normaliseHtml(source, {root: process.cwd(), relativePath: route}).html;
    const next = applyGameFontPilot(staged, route);
    assert.equal(next, staged.replace(GAME_FONT_ORIGINAL_LINK, GAME_FONT_COMBINED_LINK)
      .replace('/resources/css/ccg-master.css', GAME_FONT_PILOT_MASTER));
    assert.equal(applyGameFontPilot(next, route), next);
    assert.equal(fontPilot.normaliseHtml(next, {root: process.cwd(), relativePath: route}).html, next);
    assert.equal(applyGameFontPilot(staged, 'games/not-in-audited-catalogue/index.html'), staged);
    assert.throws(() => applyGameFontPilot(staged.replace(GAME_FONT_ORIGINAL_LINK, GAME_FONT_COMBINED_LINK), route), /partially applied/);
  }
  assert.throws(() => deriveGameFontPilotCss(master.replace(GAME_FONT_MASTER_IMPORT, '')), /contract changed/);
});

test('font pilot is generated in disposable staging and checked without rewriting the master or stale output', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ccg-game-font-pilot-'));
  try {
    const route = fontPilot.GAME_FONT_PILOT_ROUTES[0];
    const css = fs.readFileSync('resources/css/ccg-master.css','utf8');
    fs.mkdirSync(path.join(root,'resources/css'),{recursive:true});
    fs.writeFileSync(path.join(root,'resources/css/ccg-master.css'),css);
    fs.mkdirSync(path.dirname(path.join(root,route)),{recursive:true});
    fs.copyFileSync(route,path.join(root,route));
    const output = path.join(root,fontPilot.GAME_FONT_PILOT_MASTER.slice(1));
    assert.throws(() => fontPilot.prepareGameFontPilot(root,true), /missing or stale/);
    assert.equal(fontPilot.prepareGameFontPilot(root),true);
    assert.equal(fs.readFileSync(output,'utf8'),fontPilot.deriveGameFontPilotCss(css));
    assert.equal(fontPilot.prepareGameFontPilot(root,true),true);
    fs.appendFileSync(output,'/* stale fixture */');
    const stale = fs.readFileSync(output,'utf8');
    assert.throws(() => fontPilot.prepareGameFontPilot(root,true), /missing or stale/);
    assert.equal(fs.readFileSync(output,'utf8'),stale);
    assert.equal(fs.readFileSync(path.join(root,'resources/css/ccg-master.css'),'utf8'),css);
  } finally {
    fs.rmSync(root,{recursive:true,force:true});
  }
});

test('scoped regression CSS is generated only for audited staging and is byte-reversible',()=>{
  const owner=fontPilot;
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'ccg-scoped-game-css-'));
  try{
    const css=fs.readFileSync(owner.ORIGINAL_REGRESSION_PATH.slice(1),'utf8');
    const route=owner.GAME_FONT_PILOT_ROUTES[0];
    fs.mkdirSync(path.join(root,'resources/css'),{recursive:true});
    fs.writeFileSync(path.join(root,owner.ORIGINAL_REGRESSION_PATH.slice(1)),css);
    assert.equal(owner.prepareScopedGameRegressionCss(root),false);
    fs.mkdirSync(path.dirname(path.join(root,route)),{recursive:true});
    fs.copyFileSync(route,path.join(root,route));
    const output=path.join(root,owner.SCOPED_REGRESSION_PATH.slice(1));
    assert.throws(()=>owner.prepareScopedGameRegressionCss(root,true),/missing or stale/);
    assert.equal(owner.prepareScopedGameRegressionCss(root),true);
    assert.equal(owner.prepareScopedGameRegressionCss(root,true),true);
    assert.ok(fs.statSync(output).size<Buffer.byteLength(css));
    fs.appendFileSync(output,'/* stale */');
    assert.throws(()=>owner.prepareScopedGameRegressionCss(root,true),/missing or stale/);
    assert.equal(fs.readFileSync(path.join(root,owner.ORIGINAL_REGRESSION_PATH.slice(1)),'utf8'),css);
    for(const route of owner.GAME_FONT_PILOT_ROUTES){
      const original=owner.normaliseHtml(fs.readFileSync(route,'utf8'),{root:process.cwd(),relativePath:route}).html;
      const scoped=owner.applyScopedGameRegressionCss(original,route);
      assert.equal(scoped,original.replace(owner.ORIGINAL_REGRESSION_PATH,owner.SCOPED_REGRESSION_PATH));
      assert.equal(owner.applyScopedGameRegressionCss(scoped,route),scoped);
      assert.equal(owner.applyScopedGameRegressionCss(scoped,route,true),original);
    }
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
