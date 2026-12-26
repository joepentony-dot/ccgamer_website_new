// Read-only full catalogue census. Reuse the qualified transformation on an
// in-memory document; never expand the deployment allowlist as a side effect.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const root=path.resolve(process.argv[2]||'.');
const report=path.resolve(process.argv[3]||'catalogue-font-contract.json');
const owner=createRequire(import.meta.url)(path.join(root,'scripts/normalize-public-header-shell.js'));
const catalogue=JSON.parse(fs.readFileSync(path.join(root,'games/games.json'),'utf8'));
assert.ok(Array.isArray(catalogue)&&catalogue.length>0);
const slugs=new Set();
const pilots=new Set(owner.GAME_FONT_PILOT_ROUTES);
const probeRoute=owner.GAME_FONT_PILOT_ROUTES[0];
const eligible=[],excluded=[],platforms={};
const derive=owner.deriveGameFontPilotCss(fs.readFileSync(path.join(root,'resources/css/ccg-master.css'),'utf8'));
assert.ok(derive.length>0);
for(const game of catalogue){
  const slug=game?.slug;
  assert.match(slug||'',/^[a-z0-9]+(?:-[a-z0-9]+)*$/,'Unsafe catalogue slug');
  assert.ok(!slugs.has(slug),'Duplicate catalogue slug '+slug);
  slugs.add(slug);
  const route='games/'+slug+'/index.html';
  const system=String(game.system||'unknown');
  platforms[system]??={total:0,eligible:0,excluded:0};
  platforms[system].total++;
  try{
    const source=fs.readFileSync(path.join(root,route),'utf8');
    const head=source.slice(0,source.indexOf('</head>'));
    const canonical=[...head.matchAll(/<link\b[^>]*>/gi)].filter(m=>/\brel=["']canonical["']/i.test(m[0]));
    assert.equal(canonical.length,1,'Unique canonical link required');
    assert.ok(canonical[0][0].includes('href="https://www.cheekycommodoregamer.co.uk/games/'+slug+'/"'),'Canonical route mismatch');
    assert.ok(source.includes('data-ccg-page="single-game"')&&source.includes('data-ccg-prefilled="true"'),'Canonical source prefill missing');
    assert.equal(source.split(owner.GAME_FONT_ORIGINAL_LINK).length,2,'Original font link must be unique');
    assert.equal(source.split('/resources/css/ccg-master.css').length,2,'Original master link must be unique');
    assert.ok(!source.includes(owner.GAME_FONT_COMBINED_LINK)&&!source.includes(owner.GAME_FONT_PILOT_MASTER),'Source already transformed');
    const normalized=owner.normaliseHtml(source,{root,relativePath:route});
    assert.ok(normalized.applicable&&!normalized.malformed,'Invalid source header contract');
    const staged=normalized.html;
    // Use the existing allowlisted probe route ONLY to exercise the pure
    // transformation, not to publish or modify the current route allowlist.
    const transformed=owner.applyGameFontPilot(staged,probeRoute);
    assert.notEqual(transformed,staged);
    assert.equal(transformed,staged.replace(owner.GAME_FONT_ORIGINAL_LINK,owner.GAME_FONT_COMBINED_LINK)
      .replace('/resources/css/ccg-master.css',owner.GAME_FONT_PILOT_MASTER),'Unexpected markup change');
    assert.equal(transformed.replace(owner.GAME_FONT_COMBINED_LINK,owner.GAME_FONT_ORIGINAL_LINK)
      .replace(owner.GAME_FONT_PILOT_MASTER,'/resources/css/ccg-master.css'),staged,'Round-trip differs');
    assert.equal(owner.applyGameFontPilot(transformed,probeRoute),transformed,'Non-idempotent transform');
    assert.equal(owner.normaliseHtml(transformed,{root,relativePath:route}).html,transformed,'Header normalisation changes transformed result');
    eligible.push({slug,system,alreadyAllowed:pilots.has(route)});
    platforms[system].eligible++;
  }catch(error){
    excluded.push({slug,system,reason:String(error.message).slice(0,350),alreadyAllowed:pilots.has(route)});
    platforms[system].excluded++;
  }
}
const result={total:catalogue.length,eligible:eligible.length,excluded:excluded.length,platforms,eligibleRoutes:eligible,excludedRoutes:excluded};
fs.mkdirSync(path.dirname(report),{recursive:true});
fs.writeFileSync(report,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({total:result.total,eligible:result.eligible,excluded:result.excluded,platforms,excludedExamples:excluded.slice(0,12)}));
assert.equal(eligible.length+excluded.length,catalogue.length);
assert.equal(eligible.filter(x=>x.alreadyAllowed).length,pilots.size,'An already-approved pilot is incompatible');
