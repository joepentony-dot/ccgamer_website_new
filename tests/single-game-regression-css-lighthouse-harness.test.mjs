import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { test } from "node:test";

const harness=fileURLToPath(new URL("./single-game-regression-css-lighthouse.mjs",import.meta.url));
const {deriveSingleGameRegressionCss}=createRequire(import.meta.url)("../scripts/derive-single-game-regression-css.cjs");

// The stub performs genuine HTTP reads from the harness, not a Lighthouse
// measurement. Real browser qualification remains mandatory in the next step.
const mock=`
import fs from "node:fs";
import assert from "node:assert/strict";
const url=process.argv[2];
const output=process.argv.find(x=>x.startsWith("--output-path=")).slice("--output-path=".length);
const variant=output.includes("-scoped-")?"scoped":"full";
const cssUrl=new URL("/resources/css/ccg-ui-regression-single-game.css",url).href;
const page=await fetch(url);
assert.equal(page.status,200);
assert.equal(page.headers.get("cache-control"),"no-store");
await page.text();
const css=await fetch(cssUrl);
assert.equal(css.status,200);
assert.equal(css.headers.get("cache-control"),"no-store");
const bytes=Buffer.from(await css.arrayBuffer());
const expected=fs.readFileSync("_site/resources/css/"+(variant==="scoped"?"ccg-ui-regression-single-game.css":"ccg-ui-regression-fixes.css"));
assert.deepEqual(bytes,expected);
const lcp=process.env.CCG_TEST_REGRESSION==="1"&&variant==="scoped"&&output.includes("another-world-mobile")?15000:10000;
fs.writeFileSync(output,JSON.stringify({
  finalDisplayedUrl:url,
  audits:{
    "network-requests":{details:{items:[{url:cssUrl,statusCode:200,resourceSize:bytes.length,transferSize:bytes.length+175}]}},
    "largest-contentful-paint":{numericValue:lcp},
    "cumulative-layout-shift":{numericValue:0.001},
    "total-blocking-time":{numericValue:60},
    metrics:{details:{items:[{observedLargestContentfulPaint:250}]}},
    "largest-contentful-paint-element":{details:{items:[{}, {items:[{phase:"Render Delay",timing:9000}]}]}}
  },categories:{performance:{score:.6}}
}));
`;

test("same-origin benchmark serves exact variant bytes and rejects measured regression",{timeout:90000},()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),"ccg-css-lh-"));
  try{
    const cssDir=path.join(temp,"_site/resources/css");
    fs.mkdirSync(cssDir,{recursive:true});
    const full='html[data-ccg-page="home"] .card{color:red}\n.card{color:blue}\n';
    const derived=deriveSingleGameRegressionCss(full).css;
    assert.ok(Buffer.byteLength(derived)<Buffer.byteLength(full));
    fs.writeFileSync(path.join(cssDir,"ccg-ui-regression-fixes.css"),full);
    fs.writeFileSync(path.join(cssDir,"ccg-ui-regression-single-game.css"),derived);
    for(const slug of ["20-tons","another-world"]){
      const folder=path.join(temp,"_site/games",slug);
      fs.mkdirSync(folder,{recursive:true});
      fs.writeFileSync(path.join(folder,"index.html"),"<!doctype html><title>Fixture</title>");
    }
    const cli=path.join(temp,"stub.mjs");
    fs.writeFileSync(cli,mock);
    for(const regression of [false,true]){
      const report=path.join(temp,regression?"fail":"pass");
      const result=spawnSync(process.execPath,[harness],{
        cwd:temp,encoding:"utf8",timeout:40000,
        env:{...process.env,CCG_LIGHTHOUSE_CLI:cli,CCG_CSS_SCOPE_REPORT_DIR:report,CCG_TEST_REGRESSION:regression?"1":"0"}
      });
      assert.equal(result.error,undefined);
      assert.equal(result.status,regression?1:0,result.stderr);
      if(regression)assert.match(result.stderr,/Paired CSS qualification gate failed/);
      const receipt=JSON.parse(fs.readFileSync(path.join(report,"lighthouse/summary.json"),"utf8"));
      assert.equal(receipt.passed,!regression);
      assert.equal(receipt.rows.length,32);
      assert.deepEqual([...new Set(receipt.rows.map(row=>row.origin))],[receipt.comparisonOrigin]);
      for(const row of receipt.rows){
        assert.equal(row.resourceSize,Buffer.byteLength(row.variant==="full"?full:derived));
        assert.equal(row.observedLcp,250);
        assert.equal(row.simulatedRenderDelay,9000);
      }
      assert.equal(receipt.pairs.length,4);
      assert.deepEqual(receipt.pairs.filter(p=>!p.passed).map(p=>[p.slug,p.mode]),regression?[["another-world","mobile"]]:[]);
    }
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
