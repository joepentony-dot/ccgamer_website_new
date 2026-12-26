import test from 'node:test';
import assert from 'node:assert/strict';
import {createRehearsal,fixtureCommand,operatorProjection} from './operator-fixture.mjs';
import {recordCompletedFixture,hallOfFame,createChampionRehearsal,qualifyDemoChampions} from './history-fixture.mjs';
const complete=s=>{for(let id;(id=operatorProjection(s).next);)for(const type of ['open','deadline','settle'])s=fixtureCommand(s,{id,type,outcome:'A'});return s;};
test('reject incomplete/non-synthetic history; completed record is identity-based and excludes votes',()=>{
 const s=createRehearsal(16);
 assert.throws(()=>recordCompletedFixture([],s));assert.throws(()=>recordCompletedFixture([],{...s,synthetic:false}));
 const done=complete(s),h=recordCompletedFixture([],done);
 assert.equal(h[0].places.champion.key,'demo:0');assert.equal(h[0].places.champion.title,'Neon Courier');
 assert.doesNotMatch(JSON.stringify(h),/counts|videoId|channelId|votes/);
 assert.equal(recordCompletedFixture(h,done),h);
 const renamed=structuredClone(done);renamed.entries[0].title='Changed';assert.throws(()=>recordCompletedFixture(h,renamed));
});
test('repeat titles aggregate by stable key; conflicting identity blocked',()=>{
 let h=recordCompletedFixture([],complete(createRehearsal(16,48,{id:'one'})));
 h=recordCompletedFixture(h,complete(createRehearsal(16,48,{id:'two'})));
 assert.equal(hallOfFame(h)[0].genreTitles,2);assert.deepEqual(hallOfFame(h)[0].qualifyingIds,['one','two']);
 const duplicate=structuredClone(h[0]);assert.throws(()=>hallOfFame([...h,duplicate]));
 const next=complete(createRehearsal(16,48,{id:'three'}));next.entries[0].title='Wrong';
 assert.throws(()=>recordCompletedFixture(h,next));
});
test('champion eligibility rejects repeats, non-winners and too few winners',()=>{
 const h=recordCompletedFixture([],complete(createRehearsal(16)));
 for(const keys of [[],Array(16).fill('demo:0'),Array.from({length:16},(_,i)=>'demo:'+i)])assert.throws(()=>createChampionRehearsal(h,{id:'finals',keys}));
});
test('16 real engine-driven synthetic qualifiers create unique champions and championship result',()=>{
 const h=qualifyDemoChampions([],16),rows=hallOfFame(h);
 assert.equal(h.length,16);assert.equal(rows.length,16);assert.equal(qualifyDemoChampions(h,16),h);
 const keys=rows.map(r=>r.key).reverse(),s=createChampionRehearsal(h,{id:'finals',keys});
 assert.deepEqual(s.state.entrants,keys);assert.equal(s.kind,'championship');
 const newer=recordCompletedFixture(h,complete(s));
 const winner=hallOfFame(newer).find(e=>e.key===keys[0]);assert.equal(winner.genreTitles,1);assert.equal(winner.championshipTitles,1);assert.equal(winner.qualifyingIds.length,1);
 assert.throws(()=>createChampionRehearsal(newer,{id:'finals',keys}));
});
for(const size of [32,64])test('explicit '+size+' champion seed field',()=>{
 const h=qualifyDemoChampions([],size),keys=hallOfFame(h).map(e=>e.key);
 const s=createChampionRehearsal(h,{id:'championship-'+size,keys});
 assert.equal(s.state.entrants.length,size);assert.equal(s.state.matches.length,size);
 assert.throws(()=>createChampionRehearsal(h,{id:'bad',keys:[...keys.slice(0,-1),'demo:999']}));
});
