// Native local acceptance probe; run with installed Chromium and Playwright.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {sendBroadcastAction} from './broadcast-action.mjs';
import {startBroadcast} from './broadcast-server.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const relay=await startBroadcast();
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:'))external.push(r.url());});
  await page.goto(relay.base);await page.locator('#app').waitFor();
  const overlay=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'});
  overlay.on('pageerror',e=>errors.push(e.message));overlay.on('request',r=>{if(!r.url().startsWith(relay.base+'/'))external.push(r.url());});
  await overlay.goto(relay.base+'/overlay');
  await page.locator('#broadcast-token').fill(relay.token);
  await page.getByRole('button',{name:'Connect local relay'}).click();
  await page.getByText('Connected to local rehearsal.',{exact:false}).waitFor();
  for(const n of [16,32,64]){
   await page.locator('#size').selectOption(String(n));
   await page.locator('#round').selectOption('R1');
   assert.equal(await page.locator('.match').count(),n/2);
   await page.locator('#predict-a').click();
   assert.match(await page.locator('#prediction-status').textContent(),/Your pick: A/);
   assert.equal(await page.locator('#predict-b').isDisabled(),true);
   await page.locator('#prediction-profile').selectOption('demo-fan-2');
   assert.equal(await page.locator('#predict-b').isDisabled(),false);
   await page.locator('#prediction-profile').selectOption('demo-fan-1');
   await page.getByRole('button',{name:'Open fixture vote'}).click();
   assert.equal(await page.locator('#overlay').getAttribute('data-status'),'voting');
   assert.equal(await page.locator('#operator-b').isDisabled(),true);
   await page.getByRole('button',{name:'Advance to deadline'}).click();
   assert.equal(await page.locator('#overlay').getAttribute('data-status'),'awaiting');
   await page.getByRole('button',{name:'Reveal tie',exact:true}).click();
   assert.equal(await page.locator('.match[data-status=rematch]').count(),1);
   await page.getByRole('button',{name:'Stage selected match / hold result'}).click();
   await overlay.getByText('Result pending',{exact:false}).first().waitFor();
   assert.equal(await overlay.locator('.winner').count(),0);
   assert.deepEqual(await overlay.locator('.votes').allTextContents(),['—','—']);
   if(n===16){
    const r=await (await fetch(relay.base+'/snapshot')).json();
    await sendBroadcastAction({base:relay.base,action:'reveal',expectedRevision:r.revision,token:relay.automationToken});
    await page.getByRole('button',{name:'Connect local relay'}).click();
    await page.getByText('Connected to local rehearsal.',{exact:false}).waitFor();
   }else await page.getByRole('button',{name:'Reveal on broadcast'}).click();
   await overlay.getByText('24-hour rematch required').waitFor();
   assert.deepEqual(await overlay.locator('.votes').allTextContents(),['1 vote','1 vote']);
   await page.getByRole('button',{name:'Clear broadcast'}).click();
   await overlay.locator('#scene').waitFor({state:'hidden'});
   await page.getByRole('button',{name:'Reveal next result'}).click();
   assert.equal(await page.locator('.match[data-status=decided]').count(),1);
   await page.getByRole('button',{name:'Finish demo'}).click();
   assert.equal(await page.locator('#progress').textContent(),n+' / '+n);
   assert.equal(await page.locator('#podium .place').count(),4);
   assert.equal(await page.locator('#history').isVisible(),true);
   await page.locator('#round').selectOption('THIRD');
   assert.equal(await page.locator('.match[data-status=decided]').count(),1);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await page.getByRole('button',{name:'Reset'}).click();
   assert.equal(await page.locator('#progress').textContent(),'0 / '+n);
  }
  await page.getByRole('button',{name:'Generate fictional qualifying cups'}).click();
  await page.getByRole('button',{name:'Preview ranked seeds'}).click();
  assert.equal(await page.locator('#seed-list li').count(),16);
  await page.getByRole('button',{name:'Start displayed championship'}).click();
  assert.equal(await page.locator('#progress').textContent(),'0 / 16');
  await page.getByRole('button',{name:'Finish demo'}).click();
  assert.equal(await page.locator('#hall-list .hall-row').count()>=16,true);
  assert.match(await page.locator('#hall-list').textContent(),/1 championship titles/);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await page.close();await overlay.close();
  console.log(width+'px: full 16/32/64 fixture, round selection, tie, rematch, podium, reset, no page overflow or external reads PASS');
 }
}finally{await browser?.close();await relay.close();}
