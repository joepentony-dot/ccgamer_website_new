const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname,'..');
const source = fs.readFileSync(path.join(root,'js/load-single-game.js'),'utf8');
const catalogue = JSON.parse(fs.readFileSync(path.join(root,'games/games.json'),'utf8'));
const globalSource = fs.readFileSync(path.join(root,'js/ccg-global.js'),'utf8');
function extract(name) {
  const start=source.indexOf('function '+name+'(');
  assert.ok(start>=0,name);
  const end=source.indexOf('\n}',start);
  assert.ok(end>start,name);
  return source.slice(start,end+2);
}
const names=['normalizeGame','resolveGenres','hasTopPickGenre','resolveYearValue','resolveRatingValue','getPopularityScore','createPopularityComparator','resolvePrimaryGenre','normaliseTokenValue','formatFactValue','resolveCreditValue','buildSuggestedGames','buildRelatedMatches'];
function context(baseline, sharedRating = false) {
  const ctx=vm.createContext({window:{},CCG_SINGLE_ALL_GAMES:[],scoreCalls:0});
  vm.runInContext(names.map(extract).join('\n'),ctx);
  vm.runInContext('const originalScore=getPopularityScore; getPopularityScore=(game)=>{scoreCalls++;return originalScore(game);};',ctx);
  if(baseline) vm.runInContext("function compareCandidatesByScore(a, b) {\n    const scoreDiff = getPopularityScore(b) - getPopularityScore(a);\n    if (scoreDiff !== 0) return scoreDiff;\n    const titleA = String(a?.title || \"\").toLowerCase();\n    const titleB = String(b?.title || \"\").toLowerCase();\n    return titleA.localeCompare(titleB);\n}\ncreatePopularityComparator=()=>compareCandidatesByScore;",ctx);
  if (sharedRating) {
    const start=globalSource.indexOf('    function ccgResolveRatingValue(');
    const end=globalSource.indexOf('\n    }',start);
    const min=globalSource.match(/const CCG_RATING_MIN = \d+;/);
    const max=globalSource.match(/const CCG_RATING_MAX = \d+;/);
    assert.ok(start>=0 && end>start && min && max);
    vm.runInContext(min[0]+max[0]+globalSource.slice(start,end+6)+';window.ccgResolveRatingValue=ccgResolveRatingValue;',ctx);
  }
  ctx.CCG_SINGLE_ALL_GAMES=catalogue.map(game=>ctx.normalizeGame(game));
  return ctx;
}
test('actual catalogue popularity order identical, fewer score evaluations',()=>{
  const before=context(true), after=context(false);
  const a=before.CCG_SINGLE_ALL_GAMES.slice().sort(before.createPopularityComparator());
  const b=after.CCG_SINGLE_ALL_GAMES.slice().sort(after.createPopularityComparator());
  assert.deepEqual(b.map(g=>g.slug),a.map(g=>g.slug));
  assert.ok(before.scoreCalls>after.scoreCalls);
  assert.ok(after.scoreCalls<=catalogue.length);
  console.log(JSON.stringify({catalogue:catalogue.length,scoreEvaluations:{before:before.scoreCalls,after:after.scoreCalls}}));
});
test('related and suggested game identity, order and reason unchanged across actual catalogue',()=>{
  const before=context(true),after=context(false);
  const json=v=>JSON.stringify(v);
  for(let i=0;i<catalogue.length;i++){
    const a=before.CCG_SINGLE_ALL_GAMES[i],b=after.CCG_SINGLE_ALL_GAMES[i];
    assert.equal(json(after.buildSuggestedGames(b)),json(before.buildSuggestedGames(a)),a.slug);
    assert.equal(json(after.buildRelatedMatches(b)),json(before.buildRelatedMatches(a)),a.slug);
  }
});
test('production shared rating resolver preserves every catalogue recommendation and reduces sort work',()=>{
  const before=context(true,true), after=context(false,true);
  const a=before.CCG_SINGLE_ALL_GAMES.slice().sort(before.createPopularityComparator());
  const b=after.CCG_SINGLE_ALL_GAMES.slice().sort(after.createPopularityComparator());
  assert.deepEqual(b.map(g=>g.slug),a.map(g=>g.slug));
  assert.ok(before.scoreCalls>after.scoreCalls);
  assert.ok(after.scoreCalls<=catalogue.length);
  console.log(JSON.stringify({ratingMode:'shared',catalogue:catalogue.length,scoreEvaluations:{before:before.scoreCalls,after:after.scoreCalls}}));
  for(let i=0;i<catalogue.length;i++){
    const a=before.CCG_SINGLE_ALL_GAMES[i],b=after.CCG_SINGLE_ALL_GAMES[i];
    assert.equal(JSON.stringify(after.buildSuggestedGames(b)),JSON.stringify(before.buildSuggestedGames(a)),a.slug);
    assert.equal(JSON.stringify(after.buildRelatedMatches(b)),JSON.stringify(before.buildRelatedMatches(a)),a.slug);
  }
});
test('ties preserve title comparison and source order, each sort has fresh scores',()=>{
  const ctx=context(false);
  const a={title:'z',year:1985,ccg_rating:7},b={title:'a',year:1985,ccg_rating:7},c={...b};
  const tied=[a,b,c].sort(ctx.createPopularityComparator());
  assert.strictEqual(tied[0],b);
  assert.strictEqual(tied[1],c);
  assert.strictEqual(tied[2],a);
  a.ccg_rating=10;
  assert.deepEqual([a,b,c].sort(ctx.createPopularityComparator()),[a,b,c]);
});
test('production slug diagnostics do not traverse catalogue, dev diagnostics remain',()=>{
  let reads=0;const messages=[];
  const games=[{get slug(){reads++;return 'duplicate';}},{slug:'duplicate'},{id:'missing'}];
  const ctx=vm.createContext({isDevMode:()=>false,console:{warn:(...args)=>messages.push(args)}});
  vm.runInContext(extract('runSlugAudit'),ctx);
  ctx.runSlugAudit(games,new Map());
  assert.equal(reads,0);assert.equal(messages.length,0);
  ctx.isDevMode=()=>true;ctx.runSlugAudit(games,new Map());
  assert.equal(reads,1);assert.equal(messages.length,1);
  assert.equal(messages[0][1].duplicates[0],'duplicate');
  assert.equal(messages[0][1].missing[0],'missing');
});
