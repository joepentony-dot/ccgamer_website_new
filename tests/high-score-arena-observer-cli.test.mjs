import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,writeFileSync,readFileSync,rmSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {GAMES} from '../scripts/high-score-arena/hosted-acceptance-evidence.mjs';
for(const game of Object.keys(GAMES))test(game+' observer returns to same URL and keeps newer start',t=>{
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
  const gameKey=process.env.GAME_KEY,{catalogId,mediaBytes,mediaSha256}=arenaScoreProfile(gameKey);
  const request=()=>({url:()=>'https://lcslgxpgmttaexsorxik.supabase.co/rest/v1/rpc/ccg_arena_top5_attempt',method:()=>'POST',frame:()=>({url:()=>url}),postData:()=>JSON.stringify({p_game_key:gameKey,p_request:{action:'start',gameKey,catalogId,mediaBytes,mediaSha256,rulesVersion:1,board:'alltime',publishName:'SECRET_TEST'}})});
  const old=request(),next=request();
  page.emit('request',old);page.emit('request',next);
  page.emit('response',{request:()=>next,status:()=>200,headers:()=>({'content-type':'application/json'}),body:async()=>Buffer.from(JSON.stringify({status:'started',verification:'community-unverified',attemptId:'33333333-3333-4333-8333-333333333333',nonce:'a'.repeat(64),expiresAt:'2026-12-30T00:00:00Z',publicRankingUpdated:false}))});
  page.emit('requestfailed',old);page.emit('close');
 };`);
 const r=spawnSync(process.execPath,['scripts/high-score-arena/observe-hosted-acceptance.mjs',game,'report.json'],{cwd,env:{GAME_KEY:GAMES[game]},encoding:'utf8',timeout:5000});
 assert.equal(r.status,1,r.stderr);
 const report=JSON.parse(readFileSync(join(cwd,'report.json')));
 assert.equal(report.attempts,1);assert.equal(report.attemptOutcome,'started');assert.equal(report.receiptAndRefreshConfirmed,false);
 assert.doesNotMatch(r.stdout+JSON.stringify(report),/SECRET_TEST|a{64}/);
 const url=r.stdout.match(/^NAV (.*)$/m)[1];
 assert.equal(r.stdout.match(/^Exact qualification URL: (.*)$/m)[1],url);
 if(game!=='crossfire'){assert.ok(!new URL(url).searchParams.has('autoplay'));assert.match(r.stdout,/press LOAD/i);}
});
