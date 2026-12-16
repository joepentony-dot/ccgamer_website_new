import test from 'node:test';
import assert from 'node:assert/strict';
import { compactClsEvidence, mobileClsQueue, mobileClsCoverage } from '../scripts/sitewide_lighthouse_cls.mjs';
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
