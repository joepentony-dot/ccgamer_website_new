// Isolated real Chromium, native original CRT, actual DOM/CSS, and inert authenticated RPC.
// No access to live production or user account; every browser request intercepted.
import { createRequire } from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';
import { readFile, stat, mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, extname } from 'node:path';
const root=resolve(import.meta.dirname,'../..'),SITE='https://www.cheekycommodoregamer.co.uk';
const qaDir=process.env.CCG_ARENA_QA_DIR?resolve(process.env.CCG_ARENA_QA_DIR):await mkdtemp(resolve(tmpdir(),'ccg-aztec-private-browser-'));
await mkdir(qaDir,{recursive:true});
const probe=process.argv.includes('--probe');
const browser=await chromium.launch({headless:true,ignoreDefaultArgs:['--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'],args:['--no-sandbox','--blink-settings=primaryHoverType=1,availableHoverTypes=1,primaryPointerType=2,availablePointerTypes=2']});
const ctx=await browser.newContext({viewport:{width:1440,height:900},hasTouch:true,isMobile:true,serviceWorkers:'block'});
const page=await ctx.newPage();const errors=[],blocked=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='log')console.log(m.text())});
const layout=`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/resources/css/ccg-c64-emulator.css"></head><body class="ccg-c64-lab-body"><main class="ccg-c64-workspace" id="main-content"><section class="ccg-c64-console"><div class="ccg-c64-mobile-playbar" data-mobile-playbar hidden><button data-mobile-exit-game>EXIT GAME</button><div class="ccg-c64-mobile-play-centre"><button class="ccg-c64-mobile-arena-toggle" data-mobile-arena-toggle aria-expanded="false" aria-controls="ccg-mobile-arena-panel" hidden>SCORE</button><span class="ccg-c64-mobile-play-title">AZTEC CHALLENGE</span></div></div><div class="ccg-c64-screen-stage"><div class="ccg-c64-screen-bezel"><canvas id="ccg-c64-screen" width="384" height="272"></canvas><div class="ccg-c64-screen-glass"></div></div></div></section></main><script type="module" src="/__ccg_test_native.mjs"></script></body></html>`;
const harness=String.raw`
import { C64Machine } from '/js/ccg-c64/core/machine.js';
import { KEY_MAP } from '/js/ccg-c64/core/cia.js';
import { fetchVerifiedHostedROMs } from '/js/ccg-c64/hosted-roms.js';
import { mountFutureCabinet } from '/js/ccg-c64/arena/view/future-cabinet.mjs';
import { mountAztecRankedCabinetCandidate } from '/js/ccg-c64/arena/games/aztec-challenge/ranked-cabinet.mjs';
import { openArenaHostedPilot } from '/js/ccg-c64/arena/client/arena-supabase-transport.mjs';
const assert=(condition,message)=>{if(!condition)throw Error(message||'assertion failed');};
const eq=(a,b,label)=>assert(a===b,label+': '+a+' !== '+b);
const sleep=()=>new Promise(resolve=>setTimeout(resolve,0));
async function until(f,label){for(let n=0;n<150;n++){if(f())return;await sleep();}throw Error(label);}
const stage=document.querySelector('.ccg-c64-screen-stage'),game='c64-aztec-challenge';
const SRC='https://lcslgxpgmttaexsorxik.supabase.co',id='11111111-1111-4111-8111-111111111111',sid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const token='e30.'+btoa(JSON.stringify({sub:id,session_id:sid,role:'authenticated',aud:'authenticated',iss:SRC+'/auth/v1',exp:Math.floor(Date.now()/1000)+3600})).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_')+'.fake';
let session={user:{id},access_token:token},best=6450,active=null,attempts=0;const calls=[];
Object.assign(window,{CCG_ARENA_TOP5_ENABLED:true,CCG_ARENA_TOP5_AZTEC_ENABLED:false,CCG_ARENA_TOP5_AZTEC_PILOT_ENABLED:true,CCG_SUPABASE_URL:SRC,CCG_SUPABASE_ANON_KEY:'sb_publishable_inert_test',ccgSupabase:{getClient:async()=>({auth:{getSession:async()=>({data:{session}})}})},ccgCommunityAuth:{getProfileReady:async()=>({id,display_name:'Fixture Pilot'})}});
localStorage.setItem('ccg.arena.participation.v1.'+id,'yes');
const reply=o=>new Response(JSON.stringify(o),{headers:{'content-type':'application/json'}});
async function fetchImpl(url,init){
 const rpc=url.replace(SRC+'/rest/v1/rpc/','');eq(url,SRC+'/rest/v1/rpc/'+rpc,'exact URL');
 eq(init.headers.Authorization,'Bearer '+token,'private authentication');eq(init.credentials,'omit','credentials');
 const body=JSON.parse(init.body);eq(body.p_game_key,game,'game');calls.push({rpc,body});
 if(rpc==='ccg_arena_top5_pilot_admitted')return reply(true);
 if(rpc==='ccg_arena_top5_board'){eq(body.p_limit,10,'board count');return reply([{displayName:'Fixture Pilot',score:best,achievedAt:'2026-12-21T11:00:00Z'}]);}
 if(rpc==='ccg_arena_top5_personal_best')return reply({score:best,achievedAt:'2026-12-21T11:00:00Z'});
 eq(rpc,'ccg_arena_top5_attempt','attempt RPC');const p=body.p_request;
 if(p.action==='start'){eq(p.gameKey,game,'start game');eq(p.mediaBytes,65728,'exact cartridge');eq(p.mediaSha256,'5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795','digest');eq(active,null,'previous receipt');active={attemptId:'bbbbbbbb-bbbb-4bbb-8bbb-'+String(++attempts).padStart(12,'0'),nonce:'a'.repeat(64)};return reply({status:'started',...active,expiresAt:new Date(Date.now()+600000).toISOString(),verification:'community-unverified',publicRankingUpdated:false});}
 eq(p.action,'finish','finish action');eq(p.attemptId,active.attemptId,'receipt');eq(p.nonce,active.nonce,'nonce');eq(p.score,300,'first final');eq(p.diagnostic.stableGameOverFrames,25,'stable frames');eq(p.diagnostic.trust,'unverified-client-session','trust');
 const a=active;active=null;return reply({status:'not-ranked',attemptId:a.attemptId,verification:'community-unverified',publicRankingUpdated:false});
}
const digest='5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795';
const entry={id:'owner-crt-more-aztec-challenge',title:'Aztec Challenge',format:'crt',filename:'aztec-challenge.crt',url:'/emulator/c64/media/cartridge-replacements/aztec-challenge.crt',bytes:65728,sha256:digest,approved:true};
const crt=new Uint8Array(await (await fetch(entry.url)).arrayBuffer());const roms=await fetchVerifiedHostedROMs();
const fixture=await (await fetch('/tests/fixtures/aztec-300-first-failure-native-input.json')).json();
const m=new C64Machine();m.loadROMs(roms);eq(m.loadCartridge(crt).hwType,19,'cartridge hardware');
const opts={entry,bytes:crt,stage,isCurrent:()=>true,getMachine:()=>m,
 loadPilot:async()=>({openArenaHostedPilot:x=>openArenaHostedPilot({...x,fetchImpl})}),
 loadAztecRanked:async()=>({mountAztecRankedCabinetCandidate:x=>mountAztecRankedCabinetCandidate({...x,fetchImpl})})};
let closed=await mountFutureCabinet({...opts,aztecFreshMachine:true,aztecPilotEnabled:false});assert(closed&&!closed.filterNativeFire,'default closed');eq(calls.length,0,'no closed network');closed.dispose();
const cab=await mountFutureCabinet({...opts,aztecFreshMachine:true,aztecPilotEnabled:true});
assert(cab&&typeof cab.filterNativeFire==='function','private cabinet');
await until(()=>document.querySelector('.ccg-arena-entry__secondary')?.textContent==='AUTOMATIC LEADERBOARDS: ON','membership not ready');
const board=document.querySelector('.ccg-future-local-board'),below=document.querySelector('.ccg-future-board-below'),phone=document.querySelector('#ccg-mobile-arena-panel'),panel=document.querySelector('.ccg-future-local-score');
await until(()=>board.querySelector('.ccg-arena-compact-points')?.textContent==='6,450','private board read');
eq(board.querySelector('strong').textContent,'PRIVATE TOP 10','private title');
window.__ccgCab=cab;window.__ccgPhase='replay';console.log('Real Chromium private cabinet ready');
window.__ccgLogout=()=>{session=null;window.dispatchEvent(new CustomEvent('ccg:auth-changed',{detail:{event:'SIGNED_OUT'}}));};
if(new URLSearchParams(location.search).get('probe')==='1'){window.__ccgPhase='settled';}else{
let lastKeys=new Set();
for(let frame=1;frame<=fixture.frames;frame++){
 let mask=0;const keys=new Set();for(const a of fixture.inputs){if(frame<a.frame||frame>=a.frame+a.hold)continue;if(a.key)keys.add(a.key);else{eq(a.port,2,'port');mask|=a.mask;}}
 for(const key of lastKeys)if(!keys.has(key))m.cia1.setKey(...KEY_MAP[key],false);
 for(const key of keys)if(!lastKeys.has(key))m.cia1.setKey(...KEY_MAP[key],true);lastKeys=keys;
 let filtered=cab.filterNativeFire(255^mask);
 if(frame===1000){eq(filtered,255,'FIRE withheld');await until(()=>cab.filterNativeFire(255^mask)===(255^mask),'admission');filtered=cab.filterNativeFire(255^mask);}
 eq(filtered,255^mask,'native input');m.joyPort1=255;m.joyPort2=filtered;assert(m.runFrame(),'frame');
 cab.observe(m.mem.ram,{ran:true,mask:255^filtered});
 if(frame<8279)assert(!calls.some(x=>x.body.p_request?.action==='finish'),'premature finish');
 if(frame===4000)eq(panel.children[2].textContent,'AUTOMATIC SCORING ACTIVE','active status');
 if(frame===8279){await until(()=>JSON.parse(stage.getAttribute('data-ccg-arena-result')||'{}').boardChecked===true,'receipt settlement');const r=JSON.parse(stage.getAttribute('data-ccg-arena-result'));eq(r.receiptStatus,'not-ranked','lower accepted');eq(r.submittedScore,300,'submitted 300');eq(r.boardScore,6450,'board best');}
 if(frame%1000===0){console.log('Chromium native frame '+frame);await sleep();}
}
eq(panel.children[0].textContent,'FIRST FINAL SCORE','final title');eq(panel.children[1].textContent,'300','retained first final');eq(panel.children[2].textContent,'SCORE ACCEPTED · TOP 10 UNCHANGED','accepted lower');
for(const b of [board,below,phone.querySelector('.ccg-arena-board')]){eq(b.querySelectorAll('li').length,10,'ten rows');eq(b.querySelector('.ccg-arena-compact-points').textContent,'6,450','mirrored PB');}
assert(document.querySelector('.ccg-arena-entry').textContent.includes('PERSONAL BEST · 6,450 POINTS · UNCHANGED BY THIS GAME'),'PB explanation');
eq(calls.filter(x=>x.rpc==='ccg_arena_top5_attempt').map(x=>x.body.p_request.action).join(','),'start,finish','one receipt');
window.__ccgLogout=()=>{session=null;window.dispatchEvent(new CustomEvent('ccg:auth-changed',{detail:{event:'SIGNED_OUT'}}));};
window.__ccgPhase='settled';console.log('Native 300, retained 6450 private PB, real DOM settled');}
`;
const mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.bin':'application/octet-stream','.crt':'application/octet-stream'};
await ctx.route('**/*',async route=>{
 const u=new URL(route.request().url());
 if(u.origin!==SITE){blocked.push(u.origin);return route.abort();}
 if(u.pathname==='/emulator/c64/')return route.fulfill({contentType:'text/html',body:layout});
 if(u.pathname==='/__ccg_test_native.mjs')return route.fulfill({contentType:'text/javascript',body:harness});
 const f=resolve(root,'.'+u.pathname);
 if(!f.startsWith(root+'/'))return route.abort();
 try{if(!(await stat(f)).isFile())return route.abort();return route.fulfill({contentType:mime[extname(f)]||'application/octet-stream',body:await readFile(f)});}
 catch{blocked.push(u.pathname);return route.abort();}
});
try{
 await page.goto(SITE+'/emulator/c64/?arena-pilot=1'+(probe?'&probe=1':''));
 await page.waitForFunction(()=>window.__ccgPhase==='settled',{},{timeout:300000});
 const desktop=await page.evaluate(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};return {board:rect('.ccg-future-local-board'),bezel:rect('.ccg-c64-screen-bezel'),below:rect('.ccg-future-board-below'),vw:innerWidth,scroll:document.documentElement.scrollWidth};});
 assert(desktop.board.w>0&&desktop.board.h>0);assert(desktop.board.x>=desktop.bezel.x+desktop.bezel.w-2,'board overlaps screen');assert(desktop.below.w>0);assert(desktop.scroll<=desktop.vw+1,'desktop overflow');
 await page.screenshot({path:resolve(qaDir,'aztec-private-chromium-desktop.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>{document.body.classList.add('is-mobile-playing');document.querySelector('.ccg-c64-console').classList.add('is-mobile-playing');document.querySelector('[data-mobile-playbar]').hidden=false;window.__ccgCab.syncMobileVisibility();});
 const toggle=page.locator('[data-mobile-arena-toggle]'),phone=page.locator('#ccg-mobile-arena-panel');
 console.log('Mobile diagnostic',await page.evaluate(()=>({coarse:matchMedia('(pointer: coarse)').matches,anyCoarse:matchMedia('(any-pointer: coarse)').matches,hidden:document.querySelector('[data-mobile-arena-toggle]').hidden,display:getComputedStyle(document.querySelector('[data-mobile-arena-toggle]')).display,parentDisplay:getComputedStyle(document.querySelector('[data-mobile-playbar]')).display,console:document.querySelector('.ccg-c64-console').className})));
 assert(await toggle.isVisible());assert(!(await phone.isVisible()));await toggle.click();assert(await phone.isVisible());assert.equal(await toggle.getAttribute('aria-expanded'),'true');
 const label=await phone.locator('.ccg-arena-compact-points').first().textContent();assert.equal(label,'6,450');
 const mobile=await page.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth,phone:document.querySelector('#ccg-mobile-arena-panel').getBoundingClientRect().toJSON(),scrollable:document.querySelector('#ccg-mobile-arena-panel').scrollHeight>document.querySelector('#ccg-mobile-arena-panel').clientHeight}));
 assert(mobile.scroll<=mobile.viewport+1,'mobile overflow');assert(mobile.phone.width>0&&mobile.phone.width<=390);
 await page.screenshot({path:resolve(qaDir,'aztec-private-chromium-mobile.png')});
 await toggle.click();assert(!(await phone.isVisible()));await toggle.click();assert(await phone.isVisible());
 // Real DOM MutationObserver and close button must hide the complete score panel.
 await phone.locator('button').filter({hasText:/^CLOSE$/}).click();assert(!(await phone.isVisible()));
 await page.evaluate(()=>window.__ccgLogout());assert.equal(await page.locator('.ccg-future-local-board>small').count(),1);
 assert((await page.locator('.ccg-future-local-board').textContent()).includes('PRIVATE ACCESS ENDED'));assert.equal(await page.locator('.ccg-c64-screen-stage').getAttribute('data-ccg-arena-result'),null);
 await page.evaluate(()=>window.__ccgCab.dispose());assert.equal(await page.locator('#ccg-mobile-arena-panel').count(),0);
 assert.equal(errors.length,0,errors.join('\n'));assert(!blocked.some(x=>x.startsWith('https:')),'external requests attempted');
 console.log(probe?'PASS isolated Chromium layout/private admission probe (no native replay)':'PASS real isolated Chromium native private 300/PB 6450, desktop bounds, mobile SCORE and CLOSE, auth revocation, cleanup',JSON.stringify({desktop,mobile,blocked,qaDir}));
}finally{await browser.close();}
