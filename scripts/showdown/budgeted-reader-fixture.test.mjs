import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFixtureReadBudget,pacificQuotaDay} from '../media-production/fixture-read-budget.mjs';
import {createBudgetedFixtureReader} from './budgeted-reader-fixture.mjs';
import {openFixtureStore} from './fixture-transaction-store.mjs';
import {createCoordinator} from './coordinator.mjs';
import {createRehearsal} from './operator-fixture.mjs';
const start=Date.parse('2026-12-26T08:00:00Z'),H=3600000;
const setup=({availableUnits=100,protectedUnits=25,caps={showdown:60,'music-challenge':30},now=start}={})=>{
 let clock=now;const current=()=>clock;
 const budget=createFixtureReadBudget({synthetic:true,day:pacificQuotaDay(now),availableUnits,protectedUnits,caps,clock:current});
 return {budget,current,set:n=>clock=n};
};
const params={part:'snippet,status',id:'V0000000001'},get=async()=>({items:[]});
test('shared reservation protects existing work and per-project caps; unused units released',async()=>{
 const {budget}=setup(),a=budget.reserve({project:'showdown',operationId:'a',budget:40}),b=budget.reserve({project:'music-challenge',operationId:'b',budget:30});
 assert.equal(budget.summary().remainingUnreserved,5);
 assert.throws(()=>budget.reserve({project:'showdown',operationId:'c',budget:6}),/Shared/);
 await a.get('videos.list',params,get);a.close();assert.equal(budget.summary().remainingUnreserved,44);
 assert.equal(budget.summary().used.showdown,1);assert.throws(()=>budget.reserve({project:'showdown',operationId:'a',budget:1}),/already reserved/);
 assert.throws(()=>budget.reserve({project:'music-challenge',operationId:'d',budget:1}),/Shared/);b.close();
});
test('failed transport consumes a unit; writes and invalid parameters fail before transport',async()=>{
 const {budget}=setup(),r=budget.reserve({project:'showdown',operationId:'a',budget:2});let n=0;
 await assert.rejects(r.get('videos.insert',params,async()=>{n++;}),/outside/);
 await assert.rejects(r.get('commentThreads.list',{part:'snippet',videoId:'V0000000001',order:'time',moderationStatus:'heldForReview',textFormat:'plainText',maxResults:100},async()=>{n++;}),/Invalid/);
 assert.equal(n,0);assert.equal(r.remaining(),2);
 await assert.rejects(r.get('videos.list',params,async()=>{n++;throw new Error('unknown response');}));
 assert.equal(r.remaining(),1);await r.get('videos.list',params,async()=>{n++;return {};});
 await assert.rejects(r.get('videos.list',params,get),/exhausted/);r.close();
 assert.equal(n,2);assert.equal(budget.summary().used.showdown,2);
});
test('Pacific midnight and daylight saving; old reservation fails closed',async()=>{
 assert.equal(pacificQuotaDay(Date.parse('2026-12-26T07:59:59Z')),'2026-12-25');
 assert.equal(pacificQuotaDay(Date.parse('2026-07-01T07:00:00Z')),'2026-07-01');
 const {budget,set}=setup(),r=budget.reserve({project:'showdown',operationId:'a',budget:2});
 set(start+24*H);await assert.rejects(r.get('videos.list',params,get),/day changed/);
 assert.throws(()=>budget.reserve({project:'music-challenge',operationId:'b',budget:1}),/day changed/);
 r.close();assert.equal(budget.summary().used.showdown,0);
});
test('simultaneous fixture reads cannot overspend one reservation',async()=>{
 const {budget}=setup(),r=budget.reserve({project:'showdown',operationId:'a',budget:1});
 const both=await Promise.allSettled([r.get('videos.list',params,get),r.get('videos.list',params,get)]);
 assert.equal(both.filter(x=>x.status==='fulfilled').length,1);assert.equal(budget.summary().used.showdown,1);r.close();
});
test('existing coordinator and SQLite fixture use shared reserve; replay does not spend',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'ccg-quota-fixture-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const store=openFixtureStore(join(dir,'reads.fixture.sqlite')),tournamentId='fixture-cup',matchId='R1M1',owner='UC'+'0'.repeat(22),ids=['V0000000001','V0000000002'];
 let calls=0,clock=start;
 const transport=async(method,p)=>{
  calls++;
  if(method==='videos.list')return {items:p.id.split(',').map(id=>({kind:'youtube#video',id,snippet:{channelId:owner,publishedAt:new Date(start).toISOString()},status:{privacyStatus:'public',uploadStatus:'processed'}}))};
  return {items:[]};
 };
 const make=()=>{const q=setup({now:clock});const c=createCoordinator({store,reader:createBudgetedFixtureReader({budget:q.budget,clock:()=>clock,ownerChannelId:owner,transport,maxRequests:10})});return {c,budget:q.budget};};
 try{
  store.seed(createRehearsal(16,48,{id:tournamentId}).state);
  const args={tournamentId,matchId,attempt:1,approved:{tournamentId,matchId,attempt:1,videoIds:ids}};
  let {c,budget}=make();await c.open(args);assert.equal(budget.summary().used.showdown,1);
  await c.open(args);assert.equal(calls,1);
  clock=start+48*H;({c,budget}=make());
  const m=budget.reserve({project:'music-challenge',operationId:'demo',budget:30});
  const result=await c.settle(args);assert.equal(result.receipt.status,'tie');assert.equal(budget.summary().used.showdown,6);
  await c.settle(args);assert.equal(calls,7);m.close();
  assert.equal(budget.summary().liveQuotaVerified,false);
 }finally{store.close();}
});
