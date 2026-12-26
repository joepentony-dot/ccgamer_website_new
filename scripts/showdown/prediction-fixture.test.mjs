import test from 'node:test';
import assert from 'node:assert/strict';
import {createRehearsal,fixtureCommand,operatorProjection} from './operator-fixture.mjs';
import {placePrediction,reconcilePredictions,abandonPredictions,predictionStats,milestonePreviews,predictionView} from './prediction-fixture.mjs';
const fan='demo-fan-1',id='R1M1';
const act=(s,type,outcome,matchId=id)=>fixtureCommand(s,{id:matchId,type,outcome});
const pick=(r,s,choice='A',matchId=id,profile=fan)=>placePrediction(r,s,{choice,matchId,profile});
test('one immutable identity-bound prediction before first vote, profiles independent',()=>{
 const s=createRehearsal(16);let r=pick([],s);
 assert.equal(r[0].entrant,'demo:0');assert.throws(()=>pick(r,s,'B'));assert.throws(()=>pick(r,s,'A','R2M1'));
 assert.throws(()=>pick(r,s,'A',id,'real-user'));assert.throws(()=>pick(r,s,'C'));
 r=pick(r,s,'B',id,'demo-fan-2');assert.equal(r.length,2);
 assert.throws(()=>pick([],act(s,'open')));assert.equal(predictionView(r,s,fan,id).canPick,false);
 assert.deepEqual(predictionView(r,s,fan,id).pick,{choice:'A',status:'pending'});
});
test('tie carries original prediction unchanged, rematch cannot create a new pick, score once',()=>{
 let s=createRehearsal(16),r=pick([],s,'B');
 s=act(act(act(s,'open'),'deadline'),'settle','tie');r=reconcilePredictions(r,s);
 assert.equal(predictionStats(r,fan).pending,1);assert.equal(predictionStats(r,fan).accuracy,null);assert.throws(()=>pick([],s));
 s=act(act(act(s,'open'),'deadline'),'settle','B');r=reconcilePredictions(r,s);
 assert.equal(predictionStats(r,fan).points,1);assert.deepEqual(reconcilePredictions(r,s),r);
 assert.equal(predictionStats(r,fan).accuracy,100);
});
test('abandonment voids pending, keeps settled, no bleed between tournaments',()=>{
 let s=createRehearsal(16,48,{id:'one'}),r=pick(pick([],s),s,'B','R1M2');
 s=act(act(act(s,'open'),'deadline'),'settle','B');
 r=abandonPredictions(r,s);assert.deepEqual(predictionStats(r,fan),{correct:0,incorrect:1,pending:0,void:1,settled:1,points:0,accuracy:0});
 const other=createRehearsal(16,48,{id:'two'});r=pick(r,other);assert.equal(predictionStats(r,fan).pending,1);
 assert.equal(predictionStats(r,'demo-fan-2').settled,0);
});
test('synthetic identity only; tampered pick fails reconciliation',()=>{
 let s=createRehearsal(16),r=pick([],s);assert.throws(()=>pick([],{...s,synthetic:false}));
 s=act(act(act(s,'open'),'deadline'),'settle','A');
 assert.throws(()=>reconcilePredictions([{...r[0],entrant:'demo:99'}],s));
 assert.throws(()=>reconcilePredictions([{...r[0],placedAt:1}],s));
});
for(const size of [16,32,64])test('full '+size+' predictions and non-awarding milestone intents',()=>{
 let s=createRehearsal(size),r=[];
 for(let m;(m=operatorProjection(s).next);){
  r=pick(r,s,'A',m);s=act(act(act(s,'open',null,m),'deadline',null,m),'settle','A',m);r=reconcilePredictions(r,s);
 }
 assert.equal(predictionStats(r,fan).points,size);
 const intents=milestonePreviews(r,fan,s);
 assert.equal(intents.filter(e=>e.milestone==='perfect-round').length,Math.log2(size)-1);
 assert.equal(intents.filter(e=>e.milestone==='perfect-tournament').length,1);
 assert.ok(intents.every(e=>e.awardEnabled===false&&e.synthetic));
 assert.doesNotMatch(JSON.stringify(intents),/channelId|videoId|badgeKey/);
});
test('partial perfect picks do not qualify a whole round',()=>{
 let s=createRehearsal(16),r=pick([],s);s=act(act(act(s,'open'),'deadline'),'settle','A');r=reconcilePredictions(r,s);
 assert.deepEqual(milestonePreviews(r,fan,s).map(e=>e.milestone),['first-correct']);
});
