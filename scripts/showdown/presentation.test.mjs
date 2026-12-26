import test from 'node:test';
import assert from 'node:assert/strict';
import {createTournament,openMatch,settleMatch,openWebsiteFixtureMatch,expectedPreparedSettlement} from './engine.mjs';
import {projectFixture} from './presentation.mjs';
import {planMatch} from './production-plan.mjs';
const H=3600000, vid='AAAAAAAAAAA', v2='BBBBBBBBBBB';
const entries=n=>Array.from({length:n},(_,i)=>({key:'C64:g'+i,title:'Demo '+i,system:'C64'}));
const state=n=>createTournament({id:'cup',genre:'arcade',entrants:entries(n).map(e=>e.key)});
const project=(s,now=0)=>projectFixture(s,entries(s.entrants.length),{synthetic:true,now});
for(const n of [16,32,64])test('projection '+n+' with complete slots and distinct final/playoff',()=>{
 const p=project(state(n));assert.equal(p.total,n);assert.equal(p.groups.flatMap(g=>g.cards).length,n);
 assert.equal(p.groups.at(-2).name,'Grand final');assert.equal(p.groups.at(-1).id,'THIRD');
 assert.equal(p.groups[0].cards.length,n/2);assert.equal(p.groups[0].cards[0].slots[0].title,'Demo 0');
 assert.equal(p.groups[1].cards[0].slots[0].title,'To be decided');
});
test('projection distinguishes voting, awaiting settlement, rematch and winner',()=>{
 let s=openMatch(state(16),'R1M1',{openedAt:0,videoIds:[vid]});
 assert.equal(project(s).groups[0].cards[0].status,'voting');
 assert.equal(project(s,48*H).groups[0].cards[0].status,'awaiting');
 s=settleMatch(s,'R1M1',{now:48*H,comments:[],snapshotComplete:true});
 assert.equal(project(s,48*H).groups[0].cards[0].status,'rematch');
 s=openMatch(s,'R1M1',{openedAt:48*H,videoIds:[v2]});
 s=settleMatch(s,'R1M1',{now:72*H,snapshotComplete:true,comments:[{id:'x',channelId:'UC'+'2'.repeat(22),videoId:v2,text:'B',topLevel:true,publishedAt:48*H,updatedAt:48*H}]});
 const p=project(s,72*H);assert.equal(p.groups[0].cards[0].slots[1].winner,true);assert.equal(p.groups[1].cards[0].slots[0].title,'Demo 1');
});
test('projection rejects non-fixture and ambiguous/missing metadata',()=>{
 const s=state(16);assert.throws(()=>projectFixture(s,entries(16),{now:0}));
 assert.throws(()=>projectFixture(s,entries(15),{synthetic:true,now:0}));
 assert.throws(()=>projectFixture(s,[...entries(16),entries(16)[0]],{synthetic:true,now:0}));
});
const grants=()=>entries(2).flatMap((e,i)=>['artwork','footage'].map((kind,j)=>({id:'g'+i+j,entrantKey:e.key,kind,status:'approved',path:'fixtures/'+i+'-'+kind+'.bin',sha256:'a'.repeat(64),evidenceRef:'fixture-only approval',reviewedAt:0,validFrom:0,expiresAt:null,scopes:['shorts','landscape','thumbnail'],startMs:0,durationMs:20000})));
const plan=(g=grants(),s=state(16),id='R1M1')=>planMatch({state:s,matchId:id,catalogue:entries(16),grants:g,reviewAt:1,plannedThrough:100});
test('private manifest stable A/B, both layouts, silent footage, no publication',()=>{
 const p=plan();assert.equal(p.publishEnabled,false);assert.deepEqual(p.players.map(x=>x.choice),['A','B']);
 assert.equal(p.variants[0].height,1920);assert.equal(p.variants[1].width,1920);assert.equal(p.metadata.deadline,null);
 assert.equal(p.players[0].footage.mute,true);assert.equal(p.audio.source,'none');assert.equal(p.hours,48);
 for(const v of p.variants){assert.equal(v.segments.at(-1)[2],v.durationMs);assert.deepEqual(v.segments.filter(s=>['A','B'].includes(s[0])).map(s=>s[0]),['A','B']);}
});
test('missing, revoked, expired, scope-mismatched, traversal and short footage blocked',()=>{
 for(const change of [g=>g.pop(),g=>g[0].revoked=true,g=>g[0].expiresAt=100,g=>g[0].scopes=['shorts'],g=>g[0].path='../secret',g=>g[1].durationMs=100,g=>g[0].sha256='bad',g=>g.push({...g[0]}),g=>g[1].id=g[0].id]){
  const g=grants();change(g);assert.throws(()=>plan(g));
 }
});
test('unready and already-open match blocked; rematch gets 24 hours',()=>{
 const s=state(16);assert.throws(()=>plan(grants(),s,'R2M1'));
 const opened=openMatch(s,'R1M1',{openedAt:0,videoIds:[vid]});assert.throws(()=>plan(grants(),opened));
 const tied=settleMatch(opened,'R1M1',{now:48*H,comments:[],snapshotComplete:true});
 assert.equal(plan(grants(),tied).hours,24);assert.equal(plan(grants(),tied).identity[2],2);
});

test('private voting copy differs by explicit draft source, neither activates voting',()=>{
 const s=state(16),input={state:s,matchId:'R1M1',catalogue:entries(16),grants:grants(),reviewAt:1,plannedThrough:100};
 const youtube=planMatch(input),website=planMatch({...input,draftVotingSource:'website-member'});
 assert.equal(youtube.metadata.votingSource,'youtube-comments');assert.match(youtube.metadata.description,/One valid A or B comment/);
 assert.equal(website.metadata.votingSource,'website-member');assert.match(website.metadata.description,/YouTube comments are discussion only and do not count/);
 assert.match(website.metadata.pinnedComment,/Verified match link required/);assert.equal(website.metadata.deadline,null);
 assert.equal(website.publishEnabled,false);assert.deepEqual(youtube.identity,website.identity);
 assert.throws(()=>planMatch({...input,draftVotingSource:'both'}),/mismatch/);
 assert.throws(()=>planMatch({...input,state:{...s,voteSource:'website-member'}}),/Unknown tournament/);
 assert.equal(s.voteSource,undefined);
});
test('existing website fixture state cannot request YouTube copy and rematch uses 24h website copy',()=>{
 const catalogue=entries(16).map((e,i)=>({...e,key:'demo:'+i})),g=grants().map((x,i)=>({...x,entrantKey:'demo:'+Math.floor(i/2)}));
 const state={...createTournament({id:'fixture-cup',genre:'arcade',entrants:catalogue.map(e=>e.key)}),voteSource:'website-fixture'};
 const input={state,matchId:'R1M1',catalogue,grants:g,reviewAt:1,plannedThrough:100};
 assert.equal(planMatch(input).draftVotingSource,'website-member');assert.throws(()=>planMatch({...input,draftVotingSource:'youtube-comments'}),/mismatch/);
 const opened=openWebsiteFixtureMatch(state,'R1M1',{openedAt:0}),tied=expectedPreparedSettlement(opened,'R1M1',{now:48*H,counts:{A:0,B:0}});
 const p=planMatch({...input,state:tied});assert.equal(p.hours,24);assert.match(p.metadata.description,/24 hours/);
});

import {projectHubDraft} from './presentation.mjs';
const canonical=Array.from({length:16},(_,i)=>({system:'C64',id:'g'+i,slug:'g'+i,title:'Game '+i,genres:['shooting']}));
const hubState=()=>createTournament({id:'test-cup',genre:'shooting',entrants:canonical.map(x=>'C64:'+x.id)});
const evt=(matchId,attempt,action,releasedAt)=>({matchId,attempt,action,releasedAt});
const publicDraft=(state,events,now=96*H)=>projectHubDraft({state,catalogue:canonical,releaseEvents:events,now});
const card=(draft,id)=>draft.groups.flatMap(x=>x.cards).find(x=>x.id===id);
const decided=(state,id,videoIds,openedAt=0,choice='A')=>{
 const s=openMatch(state,id,{openedAt,videoIds});
 return settleMatch(s,id,{now:openedAt+48*H,snapshotComplete:true,comments:[{id:'test',channelId:'UC'+'0'.repeat(22),videoId:videoIds[0],text:choice,publishedAt:openedAt,updatedAt:openedAt,topLevel:true}]});
};
test('hub draft hides unreleased settled results and downstream entrants despite internal progression',()=>{
 let s=decided(hubState(),'R1M1',[vid]);s=decided(s,'R1M2',[v2],0,'B');
 const hidden=publicDraft(s,[evt('R1M1',1,'open',0),evt('R1M2',1,'open',0)]);
 assert.equal(card(hidden,'R1M1').status,'awaiting');assert.ok(card(hidden,'R1M1').slots.every(p=>p.votes===null&&!p.winner));
 assert.deepEqual(card(hidden,'R2M1').slots.map(p=>p.title),['To be decided','To be decided']);
 const first=publicDraft(s,[evt('R1M1',1,'open',0),evt('R1M2',1,'open',0),evt('R1M1',1,'reveal',48*H)]);
 assert.deepEqual(card(first,'R2M1').slots.map(p=>p.title),['Game 0','To be decided']);
 assert.equal(first.completed,1);assert.equal(first.podium,null);assert.equal(first.publishEnabled,false);
 assert.doesNotMatch(JSON.stringify(first),/AAAAAAAAAAA|BBBBBBBBBBB|channelId|grantId|videoIds/);
 const both=publicDraft(s,[evt('R1M1',1,'open',0),evt('R1M2',1,'open',0),evt('R1M1',1,'reveal',48*H),evt('R1M2',1,'reveal',48*H)]);
 assert.equal(card(both,'R2M1').status,'ready');assert.deepEqual(card(both,'R2M1').slots.map(p=>p.title),['Game 0','Game 3']);
});
test('unauthorised event order, future reveal, wrong attempt, and forged topology rejected',()=>{
 let s=decided(hubState(),'R1M1',[vid]);s=decided(s,'R1M2',[v2]);s=openMatch(s,'R2M1',{openedAt:48*H,videoIds:['CCCCCCCCCCC']});
 for(const e of [
  [evt('R2M1',1,'open',48*H)],
  [evt('R1M1',1,'reveal',48*H)],
  [evt('R1M1',1,'open',0),evt('R1M1',1,'reveal',47*H)],
  [evt('R1M1',1,'open',0),evt('R1M1',1,'reveal',97*H)],
  [evt('R1M1',2,'open',0)],
  [evt('R1M1',1,'open',0),evt('R1M1',1,'open',1)]
 ])assert.throws(()=>publicDraft(s,e));
 const corrupt=structuredClone(s);corrupt.matches[0].sources=['R2M1'];assert.throws(()=>publicDraft(corrupt,[]),/topology/);
 assert.throws(()=>publicDraft({...s,voteSource:'website-fixture'},[]),/Invalid/);
});
test('tie and rematch are independently released; prior count stays visible until rematch opening released',()=>{
 let s=openMatch(hubState(),'R1M1',{openedAt:0,videoIds:[vid]});
 s=settleMatch(s,'R1M1',{now:48*H,comments:[],snapshotComplete:true});
 s=openMatch(s,'R1M1',{openedAt:48*H,videoIds:[v2]});
 const events=[evt('R1M1',1,'open',0),evt('R1M1',1,'reveal',48*H)];
 assert.equal(card(publicDraft(s,events),'R1M1').status,'rematch');
 const draft=publicDraft(s,[...events,evt('R1M1',2,'open',48*H)],49*H);
 assert.equal(card(draft,'R1M1').status,'voting');assert.equal(card(draft,'R1M1').deadline,72*H);
 assert.ok(card(draft,'R1M1').slots.every(p=>p.votes===null&&!p.winner));
});
test('full 16-game hub draft publishes podium only after both final and third-place releases',()=>{
 let s=hubState(),events=[],at=0,i=0;
 for(const m of s.matches){
  const v='V'+String(++i).padStart(10,'0');
  s=decided(s,m.id,[v],at);
  events.push(evt(m.id,1,'open',at));
  at+=48*H;events.push(evt(m.id,1,'reveal',at));
 }
 const before=publicDraft(s,events.slice(0,-1),at);
 assert.equal(before.completed,15);assert.equal(before.podium,null);assert.equal(card(before,'THIRD').status,'awaiting');
 const complete=publicDraft(s,events,at);assert.equal(complete.completed,16);assert.equal(complete.podium.champion,'Game 0');
 assert.equal(Object.keys(complete.podium).length,4);assert.equal(complete.releaseQualified,false);
});
