// Exercise the real gamebook and images in Chrome without external network or account access.
// Run from the repository root with playwright-core and CHROME_PATH set to a Chrome executable.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const origin = 'https://adventure.test';
const storyURL = origin + '/choose-your-own-adventure/';
const files = new Set([
  'choose-your-own-adventure/index.html',
  'resources/css/ccg-choose-your-own-adventure.css',
  'js/ccg-choose-your-own-adventure.js',
]);
const ledger = JSON.parse(fs.readFileSync(path.join(root, 'docs/ai-work/adventure-illustrated-scene-ledger.json')));
for (const s of ledger.scenes) {
  files.add(s.plannedPath);
  files.add(s.plannedPath.replace('.webp', '-480.webp'));
}
files.add(ledger.cover.path);
files.add(ledger.cover.small);
files.add(ledger.cover.medium);
const box = el => el.boundingBox();
async function settled(page) {
  await page.evaluate(async () => {
    await Promise.all(document.getAnimations().filter(a => a.effect.getTiming().iterations !== Infinity)
      .map(a => a.finished.catch(() => {})));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, 'horizontal overflow');
}
async function check(browser, width, height, scale, failCover = false) {
  const mobile = width <= 720;
  const page = await browser.newPage({
    viewport: {width, height}, hasTouch: mobile, isMobile: mobile,
    serviceWorkers: 'block', deviceScaleFactor: scale,
  });
  page.setDefaultTimeout(10000);
  const errors = [], fetched = [];
  // Hold the game engine on the first phone to prove the book paints independently.
  let startEngine;
  const engine = new Promise(resolve=>{startEngine=resolve;});
  page.on('pageerror', e => errors.push(e.message));
  // Serve checked-out code only. Exercise the unavailable-photo path and skip the shared shell.
  await page.route('**/*', route => {
    const req = route.request(), url = new URL(req.url());
    if (req.method() !== 'GET' || url.origin !== origin) return route.abort();
    let file = url.pathname.slice(1);
    if (file === 'choose-your-own-adventure/') file += 'index.html';
    if (!files.has(file)) return route.abort();
    if (width===360 && file==='js/ccg-choose-your-own-adventure.js') {
      return engine.then(()=>route.fulfill({path:path.join(root,file)}));
    }
    if (file.endsWith('.webp')) {
      fetched.push(file);
      if ((failCover && /\/cover(-480|-720)?\.webp$/.test(file)) || /\/s020(-480)?\.webp$/.test(file)) return route.abort();
    }
    return route.fulfill({path:path.join(root, file)});
  });
  const click = selector => mobile ? page.locator(selector).tap() : page.locator(selector).click();
  const inspectPicture = async (id,failed=false) => {
    const button=page.locator('[data-action="picture"]');
    await button.scrollIntoViewIfNeeded();
    await button.focus();
    const position=await page.evaluate(()=>{
      window.inlinePainting=document.querySelector('.edition-scene-art');
      return [scrollY,localStorage.getItem('ccg-gamebook-c64-1983-v2'),localStorage.getItem('ccg-gamebook-c64-endings-v2')];
    });
    const count=fetched.length;
    await click('[data-action="picture"]');
    const preview=page.locator('dialog[open] .picture-frame');
    await preview.waitFor();
    assert.ok(await preview.evaluate(el=>el.contains(window.inlinePainting)));
    assert.ok(await preview.locator('.edition-scene-art[src$="/'+id+'.webp"]').count());
    if(failed)assert.ok(await preview.locator('.art-svg').isVisible());
    else {
      const image=preview.locator('img');
      await image.evaluate(i=>i.decode());
      assert.equal(await image.evaluate(i=>getComputedStyle(i).opacity),'1');
      assert.ok(await image.evaluate(i=>Math.abs(i.offsetHeight-.75*i.offsetWidth)<=1));
    }
    assert.ok(await page.locator('dialog figcaption').textContent());
    await page.keyboard.press('1');
    if(mobile)await click('.book-dismiss');
    else await page.keyboard.press('Escape');
    await preview.waitFor({state:'detached'});
    await settled(page);
    assert.ok(await page.evaluate(()=>document.querySelector('.illustrated-scene img.edition-scene-art')===window.inlinePainting));
    assert.ok(await button.evaluate(el=>document.activeElement===el));
    assert.deepEqual(await page.evaluate(()=>[scrollY,localStorage.getItem('ccg-gamebook-c64-1983-v2'),localStorage.getItem('ccg-gamebook-c64-endings-v2')]),position);
    assert.equal(fetched.length,count,'opening an existing picture must not request it again');
  };
  const expectPage = async id => {
    const image = page.locator('.edition-scene-art');
    await page.locator('.edition-scene-art[src$="/'+id+'.webp"]').waitFor({state:'attached'});
    await settled(page);
    const story = await box(page.locator('.story-page'));
    const panel = await box(page.locator('.art-page'));
    if (mobile && Math.abs(story.y-12)>1) {
      console.log('Reading position',width,id,await page.evaluate(()=>JSON.stringify({
        y:scrollY, offset:visualViewport.offsetTop, scale:visualViewport.scale,
        layout:['body','#app','.mast','.top-info','#gamebook','.story-page','.chapter-meta'].map(s=>{
          const el=document.querySelector(s), r=el.getBoundingClientRect();
          return [s,r.y,r.height,el.scrollTop];
        })
      })));
    }
    if (mobile) {
      assert.ok(story.y >= -1 && story.y < 60, id+' opening position '+story.y);
      assert.ok(story.y + story.height <= panel.y+1, id+' story before picture');
    } else assert.ok(panel.x + panel.width <= story.x+1, id+' left illustration');
    const frame = page.locator('.illustrated-scene');
    const before = await box(frame);
    await frame.scrollIntoViewIfNeeded();
    if (id === 's020') {
      await page.locator('.edition-scene-art[hidden]').waitFor({state:'attached'});
      assert.ok(await frame.locator('svg.art-svg').isVisible());
    } else {
      await page.locator('.illustrated-scene.edition-art-ready').waitFor();
      const src = await image.evaluate(async img => {
        await img.decode();
        return {url:new URL(img.currentSrc).pathname,fit:getComputedStyle(img).objectFit,opacity:getComputedStyle(img).opacity};
      });
      assert.equal(src.fit, 'contain');
      assert.equal(src.opacity, '1');
      assert.ok([id+'.webp',id+'-480.webp'].includes(path.basename(src.url)));
      assert.ok(!(await frame.locator('svg.art-svg').isVisible()));
      if (mobile) {
        const rect = await box(image);
        assert.ok(Math.abs(rect.height-rect.width*.75)<1, id+' 4:3 picture');
        for(const selector of ['.year-stamp','.art-banner']){
          const label=await box(frame.locator(selector));
          assert.ok(label.y+label.height<=rect.y+1, id+' label overlaps picture');
        }
      }
    }
    const after = await box(frame);
    assert.ok(Math.abs(before.height-after.height)<1, id+' changed frame height');
  };
  try {
    const navigation=page.goto(storyURL,{waitUntil:'commit'});
    await navigation;
    if(width===360){
      try {
        const first=page.locator('#app[inert] .illustrated-cover.edition-art-ready img.edition-cover-art');
        await first.waitFor();
        await first.evaluate(img=>{window.openingImage=img;});
        await page.getByText('LOADING BOOK…',{exact:true}).waitFor();
      } finally {startEngine();}
    }
    await page.waitForLoadState('load');
    if(width===360){
      assert.ok(await page.evaluate(()=>document.querySelector('.edition-cover-art')===window.openingImage));
      assert.equal(await page.locator('#app').evaluate(el=>el.inert),false);
      assert.match(await page.locator('[data-action="open"]').textContent(),/OPEN THE BOOK/);
      console.log('PASS first portrait before engine, reused when interactive');
    }
    if (failCover) {
      await page.locator('.edition-cover-art[hidden]').waitFor({state:'attached'});
      assert.ok(await page.locator('.illustrated-cover .art-svg').isVisible());
      assert.ok(await page.locator('[data-action="open"]').isEnabled());
      assert.deepEqual(errors,[]);
      console.log('Cover failure retained illustration and open button');
      return;
    }
    await page.locator('.illustrated-cover.edition-art-ready').waitFor();
    await settled(page);
    assert.equal(await page.locator('body > nav[data-ccg-engagement-breadcrumbs] a[href="/home.html"]').count(),1);
    assert.equal(fetched.length,1,'only one cover, no scene preloads');
    const cover = page.locator('.edition-cover-art');
    await cover.evaluate(i=>i.decode());
    assert.equal(await cover.getAttribute('alt'),ledger.cover.alt);
    assert.equal(fetched[0],scale > 1 ? ledger.cover.path : mobile ? ledger.cover.small : ledger.cover.medium);
    const frame = await box(cover), title = await box(page.locator('.book-cover-title'));
    const gap=await page.locator('main.cover').evaluate(el=>{
      const top=el.getBoundingClientRect().top-(window.visualViewport?.offsetTop||0);
      const remaining=document.scrollingElement.scrollHeight-document.documentElement.clientHeight-scrollY;
      // A tall desktop may show the entire spread with no scroll space left.
      return Math.min(top-12,remaining);
    });
    assert.ok(Math.abs(gap)<=2,'cover alignment error '+gap);
    // The upper face starts 40% down the portrait. Allow for object-fit cropping.
    const paintedHeight = Math.max(frame.height,frame.width*1.25);
    const crop = (paintedHeight-frame.height)*(mobile ? .48 : .55);
    assert.ok(title.y+title.height < frame.y+paintedHeight*.40-crop,'cover title overlaps face');
    assert.ok(paintedHeight*.80-crop <= frame.height,'cassette cropped out');
    await click('[data-action="credits"]');
    assert.equal(await page.locator('.credits-list a').count(),11);
    await click('[data-dialog="close"]');
    await click('[data-action="open"]');
    await expectPage('s001');
    await inspectPicture('s001');
    await click('.story-footer [data-action="journal"]');
    assert.equal(await page.locator('[data-ending-grade="locked"]').count(),26);
    assert.equal(await page.locator('#overlay .dialog').evaluate(el=>el.scrollTop),0);
    assert.ok(await page.locator('.book-dismiss').evaluate(el=>document.activeElement===el));
    assert.equal(await page.locator('.ending-art-thumb').count(),0);
    await click('[data-dialog="close"]');
    for (const [choice,id] of [[0,'s002'],[2,'s011'],[2,'s012'],[0,'s020']]) {
      await click('[data-choice="'+choice+'"]');
      await expectPage(id);
    }
    await inspectPicture('s020',true);
    await click('.story-footer [data-action="back"]');
    await expectPage('s012');
    assert.ok(!fetched.some(f=>/\/e\d+/.test(f)), 'ending before discovery');
    await click('[data-choice="2"]');
    await expectPage('e03');
    await inspectPicture('e03');
    console.log('PASS',width,'view art, fallback, ending, journal position, focus and unchanged saves');
    const coverCount = () => fetched.filter(f=>f===ledger.cover.small || f===ledger.cover.medium || f===ledger.cover.path).length;
    const beforeReload = coverCount();
    if (width===390) {
      const snapshot=()=>page.evaluate(()=>['ccg-gamebook-c64-1983-v2','ccg-gamebook-c64-endings-v2'].map(k=>localStorage.getItem(k)));
      const saved=await snapshot();
      await page.route('**/js/ccg-choose-your-own-adventure.js*',route=>route.abort(),{times:1});
      await page.reload();
      await page.locator('#retry-book').waitFor();
      assert.deepEqual(await snapshot(),saved);
      await Promise.all([page.waitForEvent('domcontentloaded'),click('#retry-book')]);
      assert.deepEqual(await snapshot(),saved);
      console.log('PASS interrupted phone boot and explicit retry retained both save keys');
    } else await page.reload();
    await expectPage('e03');
    assert.equal(coverCount(),beforeReload,'saved story should not request the cover');
    await click('.ending-cta [data-action="journal"]');
    const thumb = page.locator('.ending-art-thumb');
    assert.equal(await thumb.count(),1);
    assert.equal(await thumb.getAttribute('src'),'/resources/images/adventure/scenes/e03-480.webp');
    await thumb.scrollIntoViewIfNeeded();
    await thumb.evaluate(img=>img.decode());
    assert.equal(await page.locator('[data-ending-grade="locked"]').count(),25);
    assert.ok(!fetched.some(f=>/\/e\d+/.test(f) && !f.includes('/e03')));
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,scale,'cover, credits, story, framing, failure, Back, reload, journal',fetched[0]);
  } finally { await page.close(); }
}
(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for(const viewport of [[360,800,1],[390,844,2.625],[820,1180,1],[1440,900,1],[390,844,1,true]]) {
      await check(browser,...viewport).catch(error=>{
        console.error('Failed viewport',viewport,error);
        process.exitCode=1;
      });
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
