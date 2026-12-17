#!/usr/bin/env node
// Opt-in local observation only. No login automation, storage export, request
// interception, score injection, credential reading, or direct API calls.
import {createHostedAcceptanceEvidence,GAMES} from './hosted-acceptance-evidence.mjs';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const [game,out]=process.argv.slice(2);
if(!GAMES[game]||!out){console.error('Usage: node scripts/high-score-arena/observe-hosted-acceptance.mjs crossfire|dropzone|paradroid NEW_REPORT.json');process.exit(2);}
const {chromium}=await import('playwright');
const evidence=createHostedAcceptanceEvidence(game);
const browser=await chromium.launch({headless:false});
const context=await browser.newContext();
const pending=new Set();
let done=false;
const attach=page=>{
 page.on('response',response=>{
  const request=response.request(),url=request.url();
  if(!url.startsWith('https://lcslgxpgmttaexsorxik.supabase.co/rest/v1/rpc/ccg_arena_top5_'))return;
  const job=(async()=>{
   try{
    const frame=request.frame();
    if(new URL(frame.url()).origin!=='https://www.cheekycommodoregamer.co.uk')return;
    const body=request.postDataJSON();
    if(body?.p_game_key!==GAMES[game])return;
    const status=response.status();
    const length=Number(response.headers()['content-length']||0);
    if(length>8192)return;
    const data=status>=200&&status<300?await response.json():null;
    const report=evidence.observe({origin:new URL(frame.url()).origin,url,method:request.method(),body,response:data,httpStatus:status});
    // Only allowlisted aggregate output. Never print errors or full requests.
    console.log(JSON.stringify(report));
   }catch{}
  })();
  pending.add(job);void job.finally(()=>pending.delete(job));
 });
};
context.on('page',attach);
const page=await context.newPage();
console.log('Use the new browser to sign in normally, load the selected original CRT and play a genuine game. Close the browser after the accepted receipt, board and personal best are visible. No account data is exported.');
await page.goto('https://www.cheekycommodoregamer.co.uk/emulator/c64/',{waitUntil:'domcontentloaded'});
await new Promise(resolve=>{
 const finish=()=>{if(!done){done=true;clearTimeout(timer);resolve();}};
 const timer=setTimeout(finish,20*60*1000);
 browser.once('disconnected',finish);
 page.once('close',finish);
 process.once('SIGINT',finish);
});
await Promise.allSettled([...pending]);
const report={...evidence.snapshot(),observedAt:new Date().toISOString(),manualScoreApproval:false,operatorMustConfirmNativeGameplay:true};
try{writeFileSync(resolve(out),JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});}finally{await browser.close().catch(()=>{});}
console.log(JSON.stringify(report));
if(!report.receiptAndRefreshConfirmed)process.exitCode=1;
