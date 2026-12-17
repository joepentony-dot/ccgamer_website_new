import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { compactClsEvidence, mobileClsQueue, mobileClsCoverage, readLighthouseWithClsRetry, mobilePerformanceQueue, performanceCoverage, checkedSourceRevision } from '../scripts/sitewide_lighthouse_cls.mjs';
const row = (selector, score) => ({node:{selector,snippet:'omit',nodeLabel:'omit'},score,subItems:{items:[{cause:'Web font loaded',extra:{value:'omit'}}]}});
const route = (url, cls, device='mobile') => ({url,device,family:'publisher',metrics:{cls}});
test('real Lighthouse 13 shape, bounded attribution and fallback', () => {
  const source = {"layout-shifts":{details:{items:[row('p.intro',.12),row('main',.2),row('bad',NaN),...Array.from({length:8},(_,i)=>row('p'+i,.01))]}}};
  const evidence = compactClsEvidence(source);
  assert.equal(evidence.length,5);
  assert.deepEqual(evidence[0],{selector:'main',shift_score:.2,causes:['Web font loaded']});
  assert.ok(!JSON.stringify(evidence).includes('omit'));
  assert.deepEqual(compactClsEvidence({"cls-culprits-insight":{details:{items:[{type:'table',items:[{node:{type:'text'},score:.9},row('main',.2)]}]}}})[0],evidence[0]);
  assert.deepEqual(compactClsEvidence({}),[]);
});
test('all affected mobile routes ranked, desktop and threshold excluded', () => {
  const q=mobileClsQueue([route('b',.3),route('a',.3),route('c',.1),route('d',.4,'desktop'),route('e',.25),{...route('f',.9),error:'failed'}]);
  assert.deepEqual(q.map(x=>x.url),['a','b','e']);
  assert.deepEqual(q.map(x=>x.priority),['poor','poor','needs-improvement']);
});
test('coverage explicitly rejects missing shards, missing scores and duplicate routes', () => {
  const shards=[0,1].map(shard_index=>({device:'mobile',shard_index,shard_count:2,discovered_routes:2}));
  const rows=[route('a',.1),route('b',.2)];
  assert.equal(mobileClsCoverage(shards,rows).complete,true);
  assert.deepEqual(mobileClsCoverage(shards.slice(0,1),rows).missing_shards,[1]);
  assert.equal(mobileClsCoverage(shards.slice(0,1),rows).complete,false);
  assert.equal(mobileClsCoverage(shards,[rows[0],route('b',null)]).unmeasured_observed_routes,1);
  assert.equal(mobileClsCoverage(shards,[...rows,rows[0]]).complete,false);
  assert.equal(mobileClsCoverage(shards,rows.slice(0,1)).missing_route_count,1);
  assert.equal(mobileClsCoverage([],[]).complete,false);
});

test('retry a missing mobile CLS once, keep complete second report and do not retry poor valid CLS', async () => {
  const make = (cls, id) => ({lhr:{audits:{"cumulative-layout-shift":{numericValue:cls}},id}});
  let calls = 0;
  const first = make(null, 'first'), second = make(.4, 'second');
  const recovered = await readLighthouseWithClsRetry(async () => ++calls === 1 ? first : second, 'mobile');
  assert.equal(calls, 2);
  assert.equal(recovered.runner, second);
  assert.equal(recovered.attempts, 2);
  calls = 0;
  const valid = await readLighthouseWithClsRetry(async () => {calls++; return second;}, 'mobile');
  assert.equal(calls, 1);
  assert.equal(valid.runner, second);
  calls = 0;
  const desktop = await readLighthouseWithClsRetry(async () => {calls++; return first;}, 'desktop');
  assert.equal(calls, 1);
  assert.equal(desktop.runner, first);
  calls = 0;
  const failed = await readLighthouseWithClsRetry(async () => {
    if (++calls === 1) return first;
    throw Error('retry failed');
  }, 'mobile');
  assert.equal(calls, 2);
  assert.equal(failed.runner, first);
  assert.equal(failed.retry_error, 'retry failed');
  calls = 0;
  const missing = await readLighthouseWithClsRetry(async () => {calls++; return first;}, 'mobile');
  assert.equal(calls, 2);
  assert.equal(missing.runner, first);
  assert.equal(missing.attempts, 2);
});
test('missing measured route URLs are explicitly named', () => {
  const shards=[{device:'mobile',shard_index:0,shard_count:1,discovered_routes:2}];
  const coverage=mobileClsCoverage(shards,[route('good',.05),route('missing',null)]);
  assert.deepEqual(coverage.unmeasured_urls,['missing']);
  assert.equal(coverage.complete,false);
});

test('aggregate CLI reports incomplete evidence and keeps existing family summaries', () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ccg-cls-'));
  try {
    const input=path.join(dir,'input');
    fs.mkdirSync(input);
    const rows=[route('https://example.test/a',.35),route('https://example.test/b',null),route('https://example.test/c',.05)];
    rows[0].cls_evidence=[{selector:'main',shift_score:.3,causes:[]}];
    fs.writeFileSync(path.join(input,'sitewide-lighthouse-mobile-0.json'),JSON.stringify({
      device:'mobile',shard_index:0,shard_count:1,discovered_routes:3,results:rows
    }));
    const json=path.join(dir,'aggregate.json'), md=path.join(dir,'aggregate.md');
    const run=spawnSync(process.execPath,['scripts/sitewide_lighthouse_aggregate.mjs','--input-dir',input,'--output-json',json,'--output-md',md],{encoding:'utf8'});
    assert.equal(run.status,0,run.stderr);
    const report=JSON.parse(fs.readFileSync(json,'utf8'));
    assert.equal(report.unique_routes,3);
    assert.equal(report.overall.mobile.cls_over_01,1);
    assert.equal(report.mobile_cls_queue.length,1);
    assert.equal(report.mobile_cls_queue[0].priority,'poor');
    assert.equal(report.mobile_cls_queue[0].evidence_available,true);
    assert.equal(report.mobile_cls_coverage.complete,false);
    assert.deepEqual(report.mobile_cls_coverage.unmeasured_urls,['https://example.test/b']);
    assert.match(fs.readFileSync(md,'utf8'),/Mobile CLS coverage: \*\*incomplete\*\*/);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

test('full mobile queue keeps all failed or unknown targets, including errors',()=>{
  const good=(url,device='mobile')=>({url,device,family:'game',scores:{performance:90},metrics:{lcp_ms:2500,cls:.1,tbt_ms:200}});
  const rows=[good('good'),{...good('slow'),scores:{performance:69},metrics:{lcp_ms:4000,cls:.1,tbt_ms:250}},
    {...good('missing'),metrics:{lcp_ms:null,cls:.1,tbt_ms:200}}, {...good('error'),error:'runtime error'},
    {...good('desktop','desktop'),scores:{performance:1}}];
  const queue=mobilePerformanceQueue(rows);
  assert.deepEqual(queue.map(r=>r.url),['error','missing','slow']);
  assert.deepEqual(queue.find(r=>r.url==='slow').failed_targets,['performance','lcp_ms','tbt_ms']);
  assert.deepEqual(queue.find(r=>r.url==='missing').missing_metrics,['lcp_ms']);
  assert.equal(queue.find(r=>r.url==='error').missing_metrics.length,4);
  assert.equal(mobilePerformanceQueue(Array.from({length:150},(_,i)=>({...good('url'+i),scores:{performance:50}}))).length,150);
});

test('two-device coverage rejects substituted URLs, mixed revision, missing metrics and duplicate inventory',()=>{
  const revision='a'.repeat(40);
  const row=(url,device)=>({url,device,scores:{performance:71},metrics:{lcp_ms:3000,cls:.1,tbt_ms:200}});
  const shard=device=>({device,shard_index:0,shard_count:1,discovered_routes:2,audited_routes:2,source_revision:revision,expected_urls:['a','b'],results:[row('a',device),row('b',device)]});
  const payloads=[shard('mobile'),shard('desktop')];
  const measure=p=>performanceCoverage(p,p.flatMap(x=>x.results));
  assert.equal(measure(payloads).complete,true);
  const changed=structuredClone(payloads);changed[0].results[1].url='c';
  assert.equal(measure(changed).complete,false);
  assert.deepEqual(measure(changed).devices.mobile.missing_urls,['b']);
  assert.deepEqual(measure(changed).devices.mobile.unexpected_urls,['c']);
  const mixed=structuredClone(payloads);mixed[1].source_revision='b'.repeat(40);
  assert.equal(measure(mixed).complete,false);
  const missing=structuredClone(payloads);missing[1].results[0].metrics.tbt_ms=null;
  assert.deepEqual(measure(missing).devices.desktop.invalid_metric_urls,['a']);
  assert.equal(measure(missing).complete,false);
  const dup=structuredClone(payloads);dup[0].expected_urls=['a','a'];
  assert.equal(measure(dup).complete,false);
  const different=structuredClone(payloads);different[1].expected_urls=['a','c'];different[1].results[1].url='c';
  assert.equal(measure(different).consistent_device_inventory,false);
  assert.equal(measure(different).complete,false);
  assert.equal(measure([payloads[0]]).complete,false);
});

test('audit source revision comes from actual checkout and mismatched event SHA fails closed',()=>{
  const head='a'.repeat(40),other='b'.repeat(40);
  assert.equal(checkedSourceRevision(head+'\n',head),head);
  assert.equal(checkedSourceRevision(head),head);
  assert.throws(()=>checkedSourceRevision(head,other),/differs/);
  assert.throws(()=>checkedSourceRevision('main',head),/Invalid/);
  assert.throws(()=>checkedSourceRevision(head,'main'),/differs/);
  const workflow=fs.readFileSync('.github/workflows/ccg-sitewide-lighthouse.yml','utf8');
  assert.equal(workflow.split('ref: ${{ github.sha }}').length,3);
  assert.ok(!workflow.includes('ref: ${{ github.head_ref || github.ref_name }}'));
});

test('Phase 7A qualification pins its source and cannot mutate the reviewed PR',()=>{
  const workflow=fs.readFileSync('.github/workflows/phase-7a-performance-accessibility-audit.yml','utf8');
  assert.ok(workflow.includes('contents: read'));
  assert.ok(workflow.includes('ref: ${{ github.event.pull_request.head.sha || github.sha }}'));
  assert.ok(workflow.includes('persist-credentials: false'));
  assert.ok(workflow.includes('test "$(git rev-parse HEAD)" = "$AUDIT_SOURCE_SHA"'));
  assert.ok(workflow.includes('uses: actions/upload-artifact@v4'));
  assert.ok(workflow.includes('Confirm protected files are unchanged'));
  assert.ok(workflow.includes('Confirm audit-only changed scope'));
  assert.doesNotMatch(workflow,/git\s+(?:push|commit)\b|contents:\s*write/);
});
