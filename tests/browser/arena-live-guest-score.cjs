// Post-release check only. Fresh signed-out Chrome contexts, no score submissions or account actions.
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');
const site = 'https://www.cheekycommodoregamer.co.uk';
const games = ['crossfiresierraonline-0c60e852f438','paradroid','dropzone'];
async function verify(browser,game) {
  const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:2.625});
  const page=await context.newPage();
  const isBoard = u => u.hostname==='lcslgxpgmttaexsorxik.supabase.co' && u.pathname==='/rest/v1/rpc/ccg_arena_top5_board';
  const rejected = new Set();
  let board=false;
  context.setDefaultTimeout(15000);
  await context.route('**/*', route=>{
    const request=route.request(), u=new URL(request.url());
    if (['GET','HEAD','OPTIONS'].includes(request.method()) || (request.method()==='POST' && isBoard(u))) return route.continue();
    if (u.pathname.startsWith('/rest/v1/rpc/')) rejected.add(u.pathname);
    return route.abort();
  });
  context.on('response',r=>{
    if(isBoard(new URL(r.url())) && r.request().method()==='POST' && r.ok()) board=true;
  });
  const toggle=page.locator('[data-mobile-arena-toggle]');
  const panel=page.locator('#ccg-mobile-arena-panel');
  const invite=panel.locator('.ccg-arena-entry[data-ccg-participation="guest"]');
  try {
    await page.goto(site+'/emulator/c64/?game=owner-crt-more-'+game+'&autoplay=1',{waitUntil:'domcontentloaded',timeout:40000});
    await toggle.waitFor({timeout:60000});
    assert.match(await page.locator('#ccg-c64-bootstrap').getAttribute('src'),/20261230_arena_guest_v1/);
    const state=()=>page.evaluate(()=>{
      const key=document.querySelector('[data-mobile-arena-toggle]');
      const entry=document.querySelector('.ccg-arena-entry');
      return {
        expanded:key.getAttribute('aria-expanded'),label:key.getAttribute('aria-label'),
        cue:getComputedStyle(key,'::after').content,
        mode:entry?.dataset.ccgParticipation, parent:entry?.parentElement.id,
        isolated:crossOriginIsolated, touch:matchMedia('(pointer: coarse)').matches,
        entries:document.querySelectorAll('.ccg-arena-entry').length
      };
    });
    await page.locator('.ccg-arena-entry[data-ccg-participation="guest"]').first()
      .waitFor({state:'attached',timeout:12000}).catch(()=>{});
    console.log(game,'initial',await state());
    if((await state()).expanded==='true')await toggle.tap();
    await toggle.waitFor();
    const collapsed=await state();
    console.log(game,'closed',collapsed);
    await toggle.tap();
    console.log(game,'opened',await state());
    await invite.waitFor();
    assert.match(await invite.innerText(),/enable automatic leaderboards/i);
    console.log(game,'signed-out SCORE opened');
    for(const type of ['register','login']){
      const path='/auth/'+type+'.html';
      const link=invite.locator('a[href="'+path+'"]');
      assert(await link.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight &&
          el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }),type+' off screen or obscured');
      const [dest]=await Promise.all([context.waitForEvent('page'),link.tap()]);
      try {
        await dest.waitForURL(site+path,{waitUntil:'domcontentloaded'});
        await dest.locator('input[type="email"]').first().waitFor();
        console.log(game,'opened',path);
      } finally {await dest.close();}
      await page.bringToFront();
    }
    const rows=panel.locator('.ccg-arena-compact-rows li');
    await rows.nth(9).waitFor();
    await rows.nth(9).scrollIntoViewIfNeeded();
    await rows.nth(9).tap({trial:true});
    assert.ok(board,'missing successful public board read');
    await toggle.tap();
    await invite.waitFor({state:'hidden'});
    await toggle.tap();
    await invite.waitFor();
    console.log(game,'Top 10, rank ten reachable, SCORE closed and reopened');
    if(game==='dropzone'){
      await toggle.tap();
      await page.locator('button.ccg-c64-touch-fire').tap();
      // Allow play to end naturally. No artificial score, state, replay or save.
      const ended=await page.waitForFunction(()=>Array.from(document.querySelectorAll('.ccg-arena-entry')).some(
        el=>/cannot be added later/i.test(el.textContent)),null,{timeout:75000}).then(()=>true,e=>{
          if(e.name!=='TimeoutError')throw e;
          return false;
        });
      await toggle.tap();
      await invite.waitFor();
      if(ended)assert.match(await invite.innerText(),/cannot be added later/i);
      console.log(ended?'PASS Dropzone guest end prompt':'Natural game over not observed in 75 seconds');
    }
    assert.equal(rejected.size,0,'unexpected Arena operation blocked');
    assert.match(collapsed.label||'',/Register/);
    assert.match(collapsed.cue,/REGISTER/);
  } catch(e) {
    console.error(game,await page.locator('[data-machine-state]').first().textContent({timeout:1500}).catch(()=>null),
      'SCORE visible',await toggle.isVisible(),'board read',board);
    throw e;
  } finally {await context.close();}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for(const game of games)await verify(browser,game).catch(e=>{console.error(e);process.exitCode=1;});
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
