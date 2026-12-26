import {test} from 'node:test';
import assert from 'node:assert/strict';
import {indexCatalogue,auditRights,questionPool} from '../scripts/music-challenge/catalogue-rights.mjs';
const at='2026-12-26T12:00:00.000Z';
const games=Array.from({length:6},(_,i)=>({system:i===5?'AMIGA':'C64',id:'test_'+i,slug:'test-'+i,title:'Fixture '+i}));
const right=()=>({status:'verified',evidenceRef:'synthetic/licence',holderRef:'synthetic/owner',scopes:['website','livestream']});
function grant(i){return {clipId:'fixture-'+i,sha256:(i+1).toString(16).repeat(64),clipDurationMs:5000,
  gameKey:games[i].system+':'+games[i].id,gameSlug:games[i].slug,status:'approved',
  revokedAt:null,reviewRef:'synthetic/review',reviewerId:'synthetic-reviewer',reviewedAt:'2026-12-01T00:00:00.000Z',
  validFrom:'2026-12-01T00:00:00.000Z',validUntil:'2027-01-01T00:00:00.000Z',
  rights:{composition:right(),recording:right()}};}
function audit(grants,scope='website',asOf=at,records=games){return auditRights(records,{schemaVersion:1,grants},{scope,asOf});}
test('canonical identity and route; duplicate slug, ID and invalid route fail',()=>{
  assert.equal(indexCatalogue(games)[0].gamePath,'/games/test-0/');
  assert.throws(()=>indexCatalogue([...games,{...games[0],slug:'other'}]),/Ambiguous/);
  assert.throws(()=>indexCatalogue([...games,{...games[0],id:'different'}]),/Ambiguous/);
  assert.throws(()=>indexCatalogue([{...games[0],slug:'../test'}]),/Invalid/);
});
test('platform duplicates get distinct explicit labels',()=>{
  const records=[{...games[0],title:'Same'},{...games[5],title:'Same'}];
  assert.deepEqual(indexCatalogue(records).map(g=>g.titleLabel),['Same (C64)','Same (AMIGA)']);
});
test('empty review ledger blocks real game question pool',()=>{
  const result=audit([]);assert.equal(result.eligibleGameCount,0);
  assert.equal(questionPool(result).ready,false);assert.equal(result.publicReleaseEnabled,false);
});
test('scope independently validated for both rights; no assumed YouTube authorisation',()=>{
  const g=grant(0);assert.equal(audit([g]).eligibleGameCount,1);
  assert.equal(audit([g],'livestream').eligibleGameCount,1);
  assert.equal(audit([g],'youtube').eligibleGameCount,0);
  g.rights.recording.scopes=['livestream'];
  assert.equal(audit([g]).blocked[0].reason,'missing-recording-scope');
  g.rights.composition.scopes=['livestream'];
  assert.equal(audit([g]).blocked[0].reason,'missing-composition-scope');
});
test('pending and revoked cannot enter; exact expiry and future review rejected',()=>{
  for(const patch of [{status:'pending'},{revokedAt:at},{revokedAt:undefined},{reviewedAt:'2027-01-01T00:00:00.000Z'},
    {validUntil:at},{validFrom:'2027-01-01T00:00:00.000Z'},{validUntil:'2027-02-30T00:00:00.000Z'}]){
    assert.equal(audit([{...grant(0),...patch}]).eligibleGameCount,0);
  }
  assert.equal(audit([grant(0)],'website','2027-01-01T00:00:00.000Z').eligibleGameCount,0);
});
test('unmatched canonical identity, changed slug and missing review fail closed',()=>{
  for(const patch of [{gameKey:'C64:missing'},{gameSlug:'other'},{reviewRef:''},{reviewerId:'../bad'}]){
    assert.equal(audit([{...grant(0),...patch}]).eligibleGameCount,0);
  }
});
test('invalid digest, duration, reference, unknown scopes and malformed dates are rejected',()=>{
  for(const patch of [{sha256:'ABC'},{sha256:['a'.repeat(64)]},{clipDurationMs:15001},{clipDurationMs:0},{clipId:'https://example.com/audio'},
    {reviewedAt:'2026-12-01'}, {rights:{composition:{...right(),scopes:['website','unknown']},recording:right()}}]){
    assert.equal(audit([{...grant(0),...patch}]).eligibleGameCount,0);
  }
  assert.throws(()=>audit([],'other'),/scope/);
  assert.throws(()=>audit([],'website','today'),/timestamp/);
});
test('duplicate clip identity or content hash blocks all ambiguous copies including pending copy',()=>{
  assert.equal(audit([grant(0),{...grant(1),clipId:grant(0).clipId}]).eligibleGameCount,0);
  assert.equal(audit([grant(0),{...grant(1),sha256:grant(0).sha256,status:'pending'}]).eligibleGameCount,0);
});
test('selection only contains eligible canonical games and enough distinct choices',()=>{
  const pool=questionPool(audit(games.map((_,i)=>grant(i))),{platform:'C64'});
  assert.equal(pool.ready,true);assert.equal(pool.eligibleGames,5);
  assert.ok(pool.candidates.every(row=>row.game.system==='C64'));
  assert.equal(questionPool(audit([grant(0),grant(1),grant(2)]),{rounds:1}).ready,false);
});
test('multiple clips from same game do not inflate distinct questions',()=>{
  const pool=questionPool(audit([grant(0),{...grant(0),clipId:'alternate',sha256:'a'.repeat(64)}]));
  assert.equal(pool.eligibleGames,1);assert.equal(pool.ready,false);
});
test('same-platform indistinguishable labels cannot enter the pool',()=>{
  const records=games.map(g=>({...g,title:'Same'}));
  const pool=questionPool(audit(games.map((_,i)=>grant(i)),'website',at,records));
  assert.equal(pool.eligibleGames,1);assert.equal(pool.ready,false);
});
test('metadata projection never carries source URLs or proof details',()=>{
  const g={...grant(0),audioUrl:'https://invalid.example/demo'};
  const text=JSON.stringify(audit([g]).eligible);
  assert.ok(!text.includes('https:'));assert.ok(!text.includes('evidenceRef'));assert.ok(!text.includes('reviewerId'));
});
