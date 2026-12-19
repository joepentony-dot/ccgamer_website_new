import assert from "node:assert/strict";
import fs from "node:fs";
import {createRequire} from "node:module";
import test from "node:test";
const {deriveSingleGameRegressionCss:derive}=createRequire(import.meta.url)("../scripts/derive-single-game-regression-css.cjs");

test("explicit home and publisher-index scopes removed, shared rules preserved",()=>{
  const source=fs.readFileSync("resources/css/ccg-ui-regression-fixes.css","utf8");
  const result=derive(source);
  assert.ok(result.removed.length>50);
  assert.ok(Buffer.byteLength(result.css)<Buffer.byteLength(source)*.5);
  assert.ok(result.css.includes(".ccg-footer-mini-nav {"));
  assert.ok(result.css.includes('@keyframes homeStayPrompt'));
  assert.ok(result.css.includes('body[data-ccg-mode="c64"] .ccg-btn:not(.ccg-btn-blue):not(.ccg-btn-red):hover'));
  assert.ok(result.css.includes('html[data-ccg-page="home"] .home-highlight-card--feature,\n    html[data-ccg-page="home"] .home-highlight-card--feature::before,\n    .ccg-footer-mini-nav a {'));
  assert.equal(derive(result.css).css,result.css);
});
test("nested selector commas, mixed scope and unknown at-rules remain conservative",()=>{
  const keep='html[data-ccg-page="home"] :is(.a,.b), .global {color:red}';
  const drop='html[data-ccg-page="home"] .x {color:blue}';
  const unknown='@supports(display:grid){html[data-ccg-page="home"] .x{display:grid}}';
  const source=keep+" "+drop+" "+unknown;
  const result=derive(source);
  assert.equal(result.removed.length,1);
  assert.ok(result.css.includes(keep));
  assert.ok(result.css.includes(unknown));
  assert.ok(!result.css.includes(drop));
  assert.throws(()=>derive(".bad {color:red"),/Unbalanced CSS block/);
});


test("scoped stylesheet link is reversible, route-bound and fail closed",()=>{
  const {rewriteSingleGameRegressionLink:rewrite,ORIGINAL_REGRESSION_PATH:o,SCOPED_REGRESSION_PATH:p}=createRequire(import.meta.url)("../scripts/derive-single-game-regression-css.cjs");
  const route="games/20-tons/index.html", allowed=[route];
  const source='<html lang="en" data-ccg-page="single-game"><head><link rel="canonical" href="https://www.cheekycommodoregamer.co.uk/games/20-tons/"><link rel="stylesheet" href="'+o+'" data-ccg-public-header-first-paint-style="true"></head><body data-ccg-prefilled="true"><h1>20 Tons</h1></body></html>';
  const next=rewrite(source,route,allowed);
  assert.equal(next,source.replace(o,p));
  assert.equal(rewrite(next,route,allowed),next);
  assert.equal(rewrite(next,route,allowed,true),source);
  assert.equal(rewrite(source,route,allowed,true),source);
  assert.equal(rewrite(source,"games/new-game/index.html",allowed),source);
  assert.throws(()=>rewrite(next,"games/new-game/index.html",allowed),/unaudited/);
  assert.throws(()=>rewrite(source.replace("/games/20-tons/","/games/other/"),route,allowed),/identity/);
  assert.throws(()=>rewrite(source.replace("</head>",'<link rel="stylesheet" href="'+o+'"></head>'),route,allowed),/Ambiguous/);
  assert.throws(()=>rewrite(source.replace('data-ccg-public-header-first-paint-style="true"','data-other="true"'),route,allowed),/Ambiguous/);
  assert.throws(()=>rewrite(source.replace('data-ccg-page="single-game"','data-ccg-page="home"'),route,allowed),/canonical game document/);
  assert.throws(()=>rewrite(source.replace("</body>",p+"</body>"),route,allowed),/Partial or duplicate/);
});
