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
