import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,writeFileSync,readFileSync,rmSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {GAMES} from '../scripts/high-score-arena/hosted-acceptance-evidence.mjs';
function runObserver(t,game,scenario){
 const cwd=mkdtempSync(join(tmpdir(),'arena-cli-'));
 t.after(()=>rmSync(cwd,{recursive:true,force:true}));
 for(const dir of ['js/ccg-c64/arena/client/arena-score-profiles.mjs','scripts/high-score-arena/hosted-acceptance-evidence.mjs','scripts/high-score-arena/observe-hosted-acceptance.mjs'])cpSync(new URL('../'+dir,import.meta.url),join(cwd,dir),{recursive:true});
 const mock=join(cwd,'node_modules/playwright');
 mkdirSync(mock,{recursive:true});
 writeFileSync(join(mock,'package.json'),'{"type":"module","main":"index.js"}');
 writeFileSync(join(mock,'index.js'),`
 import {EventEmitter} from 'node:events';
 import {arenaScoreProfile} from '../../js/ccg-c64/arena/client/arena-score-profiles.mjs';
 const page=new EventEmitter(),browser=new EventEmitter();
 export const chromium={launch:async()=>browser};
 browser.newContext=async()=>({newPage:async()=>page});browser.close=async()=>{};
 page.goto=async url=>{
  console.log('NAV '+url);
  const gameKey=process.env.GAME_KEY,{catalogId,mediaBytes,mediaSha256,finalKind}=arenaScoreProfile(gameKey);
  const attemptId='33333333-3333-4333-8333-333333333333',nonce='a'.repeat(64),verification='community-unverified';
  const request=p_request=>({url:()=>'https://lcslgxpgmttaexsorxik.supabase.co/rest/v1/rpc/ccg_arena_top5_attempt',method:()=>'POST',frame:()=>({url:()=>url}),postData:()=>JSON.stringify({p_game_key:gameKey,p_request})});
  const start=()=>request({action:'start',gameKey,catalogId,mediaBytes,mediaSha256,rulesVersion:1,board:'alltime',publishName:'SECRET_TEST'});
  const reply=(req,value)=>page.emit('response',{request:()=>req,status:()=>200,headers:()=>({'content-type':'application/json'}),body:async()=>Buffer.from(JSON.stringify(value))});
  const started={status:'started',verification,attemptId,nonce,expiresAt:'2026-12-30T00:00:00Z',publicRankingUpdated:false};
  if(process.env.SCENARIO!=='start-order'){
   const req=start();page.emit('request',req);reply(req,started);
   const finish=score=>request({action:'finish',attemptId,nonce,score,diagnostic:{kind:finalKind,gameId:catalogId,mediaSha256,score,stableGameOverFrames:25,trust:'unverified-client-session'}});
   const slow=finish(280),fast=finish(process.env.SCENARIO==='conflict'?290:280);
   // Both requests arrive before the observer can process either reply.
   page.emit('request',slow);page.emit('request',fast);
   reply(fast,{status:'recorded',verification,attemptId,publicRankingUpdated:true});
   page.emit('requestfailed',slow);page.emit('close');return;
  }
  const old=start(),next=start();
  page.emit('request',old);page.emit('request',next);
  reply(next,started);
  page.emit('requestfailed',old);page.emit('close');
 };`);
 const r=spawnSync(process.execPath,['scripts/high-score-arena/observe-hosted-acceptance.mjs',game,'report.json'],{cwd,env:{GAME_KEY:GAMES[game],SCENARIO:scenario},encoding:'utf8',timeout:5000});
 assert.equal(r.status,1,r.stderr);
 const report=JSON.parse(readFileSync(join(cwd,'report.json')));
 assert.equal(report.attempts,1);assert.equal(report.receiptAndRefreshConfirmed,false);
 assert.doesNotMatch(r.stdout+JSON.stringify(report),/SECRET_TEST|a{64}|33333333-3333-4333-8333-333333333333/);
 const url=r.stdout.match(/^NAV (.*)$/m)[1];
 assert.equal(new URL(url).searchParams.has('arena-pilot'),false);
 assert.doesNotMatch(r.stdout,/must already have granted private access/i);
 assert.equal(r.stdout.match(/^Exact qualification URL: (.*)$/m)[1],url);
 if(game!=='crossfire'){assert.ok(!new URL(url).searchParams.has('autoplay'));assert.match(r.stdout,/press LOAD/i);}
 return report;
}
for(const game of Object.keys(GAMES)){
 test(game+' observer returns to same URL and keeps newer start',t=>{
  const report=runObserver(t,game,'start-order');assert.equal(report.attemptOutcome,'started');
 });
 for(const scenario of ['conflict','same-score'])test(game+' observer CLI handles competing finish requests: '+scenario,t=>{
  const report=runObserver(t,game,scenario);
  assert.equal(report.accepted?.score,scenario==='conflict'?undefined:280);
  assert.equal(report.attemptOutcome,scenario==='conflict'?'finish-unconfirmed':'recorded');
  assert.equal(report.confirmedRuns,0);
 });
}
