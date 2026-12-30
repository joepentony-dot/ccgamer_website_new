// Use the actual emulator playbar and styles, without loading game media or authorising a session.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const read = path => fs.readFileSync(path,'utf8');
const html = read('emulator/c64/index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'');
const panel = '<aside class="ccg-pwa-panel ccg-pwa-panel--update is-visible" aria-label="CCG update ready"><div class="ccg-pwa-panel__copy">A newer version is available.</div><div class="ccg-pwa-panel__actions"><button class="ccg-pwa-button">Reload now</button><button class="ccg-pwa-button">Later</button></div></aside>';
async function test(browser,width,height,touch,late){
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:touch?2.625:1});
  await page.route('**/*',route=>route.abort());
  page.setDefaultTimeout(3500);
  try{
    await page.setContent(html);
    for(const path of ['resources/css/ccg-c64-emulator.css','resources/css/ccg-pwa.css'])await page.addStyleTag({content:read(path)});
    const show=()=>page.evaluate(markup=>document.body.insertAdjacentHTML('beforeend',markup),panel);
    const notice=page.locator('.ccg-pwa-panel--update');
    const play=state=>page.evaluate(active=>{
      document.body.classList.toggle('is-mobile-playing',active);
      document.querySelector('.ccg-c64-console').classList.toggle('is-mobile-playing',active);
      for(const el of document.querySelectorAll('[data-mobile-playbar],[data-mobile-arena-toggle]'))el.hidden=!active;
    },state);
    if(!late){
      await show();
      assert.ok(await notice.isVisible());
    }
    await play(true);
    if(late)await show();
    const original=await notice.elementHandle();
    assert.equal(await notice.isVisible(),!touch);
    if(touch){
      for(const key of ['arena-toggle','exit-game','keyboard-toggle']){
        const button=page.locator('[data-mobile-'+key+']');
        await button.tap({trial:true});
      }
    }
    await play(false);
    assert.ok(await original.isVisible(),'original update must reappear on exit');
    for(const action of ['Reload now','Later'])await notice.getByRole('button',{name:action}).click({trial:true});
    console.log('PASS',width,height,touch?'touch':'desktop',late?'update during play':'update before play');
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    for(const [w,h] of [[390,844],[844,390],[360,800],[1440,900]])
      for(const late of [false,true])await test(browser,w,h,w<1000,late);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
