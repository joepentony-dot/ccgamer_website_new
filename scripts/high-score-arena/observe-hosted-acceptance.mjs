#!/usr/bin/env node
// Opt-in local read-only browser observation. No credential reading, request
// interception, storage export, score injection or direct RPC calls.
import {createHostedAcceptanceEvidence,publicAcceptanceUrl,GAMES} from './hosted-acceptance-evidence.mjs';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const [game,out]=process.argv.slice(2);
if(!Object.hasOwn(GAMES,game)||!out){console.error('Usage: node scripts/high-score-arena/observe-hosted-acceptance.mjs crossfire|dropzone|paradroid NEW_REPORT.json');process.exit(2);}
const {chromium}=await import('playwright');
const evidence=createHostedAcceptanceEvidence(game,{publicAccess:true}),site='https://www.cheekycommodoregamer.co.uk',root='https://lcslgxpgmttaexsorxik.supabase.co/rest/v1/rpc/ccg_arena_top5_';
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
   if(method!=='POST'||!['attempt','board','personal_best','pilot_admitted'].some(s=>url===root+s))return;
   const origin=new URL(request.frame().url()).origin;
   if(origin!==site)return;
   const raw=request.postData();
   if(typeof raw!=='string'||Buffer.byteLength(raw)>3072)return;
   const body=JSON.parse(raw);if(body?.p_game_key!==GAMES[game])return;
   const observed={origin,url,method,body,requestOrder:++sequence};
   requests.set(request,observed);
   if(body.p_request?.action==='finish')queue=queue.then(()=>evidence.noteFinishRequest(observed));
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
   let data=null,status=0;
   try{
    status=response.status();
    const headers=response.headers(),length=headers['content-length'];
    if(status>=200&&status<300&&/^application\/json(?:;|$)/i.test(headers['content-type']||'')&&(length===undefined||(/^\d+$/.test(length)&&Number(length)<=8192))){
     const raw=await response.body();
     if(raw.length<=8192)data=JSON.parse(raw.toString('utf8'));
    }
   }catch{
    // A missing or malformed reply still belongs to the observed request.
    // Dropping a failed start would join two unrelated score sequences.
    data=null;
   }
   const next=evidence.observe({...observed,responseOrder,response:data,httpStatus:status});
   console.log(JSON.stringify(next));
  });
 }
 page.on('request',onRequest);page.on('response',onResponse);page.on('requestfailed',onFailed);
 const qualificationUrl=publicAcceptanceUrl(game);
 console.log('Exact qualification URL: '+qualificationUrl);
 console.log('Sign in normally. After sign-in, return to the exact game URL printed above. Use the public release only. Closed or unavailable scoring cannot qualify. For Dropzone or Paradroid, check the selected CRT and press LOAD. Crossfire loads automatically. Check automatic leaderboards are enabled before playing. Use the normal F1/FIRE controls to start. Play consecutive positive-score games on one account. Include a new personal best and a lower score. Close the emulator tab after the accepted receipts, board and personal best are visible. No account details are exported.');
 try{
  await page.goto(qualificationUrl,{waitUntil:'domcontentloaded'});
  await stopped;
 }catch{finish();}finally{
  finish();clearTimeout(timer);page.off('request',onRequest);page.off('response',onResponse);page.off('requestfailed',onFailed);
  browser.off('disconnected',finish);page.off('close',finish);process.off('SIGINT',finish);
 }
 await queue;
 report={...evidence.snapshot(),observedAt:new Date().toISOString(),manualScoreApproval:false,operatorMustConfirmNativeGameplay:true};
 writeFileSync(resolve(out),JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
}finally{await browser.close().catch(()=>{});}
console.log(JSON.stringify(report));
if(!report?.receiptAndRefreshConfirmed||report.consecutiveRuns<2||!report.bestReplaced||!report.lowerScoreRetained)process.exitCode=1;

