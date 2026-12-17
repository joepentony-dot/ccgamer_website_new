#!/usr/bin/env node
// Opt-in local read-only browser observation. No credential reading, request
// interception, storage export, score injection or direct RPC calls.
import {createHostedAcceptanceEvidence,hostedAcceptanceUrl,GAMES} from './hosted-acceptance-evidence.mjs';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const [game,out]=process.argv.slice(2);
if(!Object.hasOwn(GAMES,game)||!out){console.error('Usage: node scripts/high-score-arena/observe-hosted-acceptance.mjs crossfire|dropzone|paradroid NEW_REPORT.json');process.exit(2);}
const {chromium}=await import('playwright');
const evidence=createHostedAcceptanceEvidence(game),site='https://www.cheekycommodoregamer.co.uk',root='https://lcslgxpgmttaexsorxik.supabase.co/rest/v1/rpc/ccg_arena_top5_';
const browser=await chromium.launch({headless:false});
let report;
try{
 const context=await browser.newContext(),page=await context.newPage(),requests=new WeakMap();
 let sequence=0,queue=Promise.resolve(),done=false,finish;
 const stopped=new Promise(r=>{finish=()=>{if(!done){done=true;r();}};});
 const timer=setTimeout(finish,20*60*1000);
 browser.once('disconnected',finish);page.once('close',finish);process.once('SIGINT',finish);
 function onRequest(request){
  if(done)return;
  try{
   const url=request.url(),method=request.method();
   if(method!=='POST'||!['attempt','board','personal_best'].some(s=>url===root+s))return;
   const origin=new URL(request.frame().url()).origin;
   if(origin!==site)return;
   const raw=request.postData();
   if(typeof raw!=='string'||Buffer.byteLength(raw)>3072)return;
   const body=JSON.parse(raw);if(body?.p_game_key!==GAMES[game])return;
   requests.set(request,{origin,url,method,body,requestOrder:++sequence});
  }catch{}
 }
 function onFailed(request){
  if(done)return;
  const observed=requests.get(request);if(!observed)return;requests.delete(request);
  const responseOrder=++sequence;
  queue=queue.then(()=>{console.log(JSON.stringify(evidence.observe({...observed,responseOrder,response:null,httpStatus:0})));});
 }
 function onResponse(response){
  if(done)return;
  const request=response.request(),observed=requests.get(request);
  if(!observed)return;
  requests.delete(request);
  const responseOrder=++sequence;
  queue=queue.then(async()=>{
   try{
    const status=response.status(),headers=response.headers(),length=headers['content-length'];
    let data=null;
    if(status>=200&&status<300&&/^application\/json(?:;|$)/i.test(headers['content-type']||'')&&(length===undefined||(/^\d+$/.test(length)&&Number(length)<=8192))){
     const raw=await response.body();
     if(raw.length<=8192)data=JSON.parse(raw.toString('utf8'));
    }
    const next=evidence.observe({...observed,responseOrder,response:data,httpStatus:status});
    console.log(JSON.stringify(next));
   }catch{}
  });
 }
 // Read only the navigation timing type; never storage, auth tokens or DOM
 // account fields. Requests issued before this marker cannot prove reload.
 function onDocumentReady(){
  if(done)return;
  const order=++sequence,url=page.url();
  if(url!==hostedAcceptanceUrl(game))return;
  queue=queue.then(async()=>{
   try{
    const navigationType=await page.evaluate(()=>performance.getEntriesByType('navigation')[0]?.type??null);
    if(page.url()===url)console.log(JSON.stringify(evidence.markReload({url,navigationType,order})));
   }catch{}
  });
 }
 page.on('request',onRequest);page.on('response',onResponse);page.on('requestfailed',onFailed);page.on('domcontentloaded',onDocumentReady);
 console.log('Sign in normally. For Dropzone or Paradroid, return to the same explicit pilot URL after sign-in; the server must already have granted access. Load the selected original CRT and play genuine games until two distinct receipts are confirmed, the latest score is below the prior personal best, and the best is unchanged. Reload the same emulator page, reselect the same original CRT if necessary and confirm board and personal best again before closing the tab. Do not switch accounts. No account details are exported.');
 try{
  await page.goto(hostedAcceptanceUrl(game),{waitUntil:'domcontentloaded'});
  await stopped;
 }catch{finish();}finally{
  finish();clearTimeout(timer);page.off('request',onRequest);page.off('response',onResponse);page.off('requestfailed',onFailed);page.off('domcontentloaded',onDocumentReady);
  browser.off('disconnected',finish);page.off('close',finish);process.off('SIGINT',finish);
 }
 await queue;
 report={...evidence.snapshot(),observedAt:new Date().toISOString(),manualScoreApproval:false,operatorMustConfirmNativeGameplay:true,operatorMustConfirmSameAccount:true};
 writeFileSync(resolve(out),JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
}finally{await browser.close().catch(()=>{});}
console.log(JSON.stringify(report));
if(!report?.receiptAndRefreshConfirmed||report.confirmedRuns<2||!report.lowerThanPriorBestConfirmed||!report.reloadConfirmed)process.exitCode=1;
