// Run from the checkout with Playwright. Fulfil every request locally, including auth.
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({executablePath: process.env.CHROME_PATH || undefined});
const origin = 'https://ccg.test';
const page = await browser.newPage({viewport: {width: 360,height: 800}, hasTouch: true, isMobile: true});
page.setDefaultTimeout(4500);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await page.route('**/*', route => {
  const url = new URL(route.request().url());
  const path = resolve('.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
  if (url.origin !== origin || !path.startsWith(process.cwd() + sep) || !existsSync(path)) return route.abort();
  if (url.pathname.endsWith('.js') && !/^\/(resources\/js\/community\/|js\/(ccg-community-(config|ratings|comments)|load-single-game)\.js$)/.test(url.pathname)) return route.abort();
  return route.fulfill({path});
});

await page.addInitScript(() => {
  const names = ['agony', 'legacy-of-the-ancients', 'speed-king', 'dragonstone'];
  const votes = names.map((game_key,i) => ({game_key,rating:[9,7,5,3][i]}));
  const user = location.search.includes('member') ? {id:'member'} : null;
  const reviews = Array.from({length:9},(_,i) => ({id:String(i), game_key:'agony', user_id:'member',
    created_at:'2026-12-01', body: i ? 'Review ' + i : '<em>Untrusted</em> ' + 'x'.repeat(150), username:'Reviewer', total_count:9}));
  if (location.search.includes('mixed')) {
    votes.push(...Array.from({length:36},(_,i) => ({game_key:'early-'+i,rating:10})));
    for (const game_key of ['agony','dragonstone','dragonstone','speed-king','speed-king']) votes.push({game_key,rating:6});
  }
  window.probe = { posts:0, saves:0, reads:0, sort:'', score:0 };
  const client = {
    auth:{getUser:async()=>({data:{user}})},
    from(table) {
      const q = {
        select(){return q}, order(){return q}, not(){return q}, eq(){return q}, in(){return {data:[]}},
        limit(){return {data:reviews.slice(0,2)}}, count:9,
        range(start,end) {
          if (location.search.includes('incomplete')) return {data:[],count:2};
          return {data:votes.slice(start,end+1),count:votes.length};
        },
        maybeSingle(){return {data:{rating:probe.score}}},
        upsert(row){probe.score=row.rating; probe.saves++; return {}},
        insert(row){probe.posts++; reviews.unshift({...row,id:'new',total_count:10}); return {}},
        update(row){Object.assign(reviews[0],row);return q}
      };
      return q;
    },
    rpc(name,params) {
      if (name === 'ccg_game_rating_summary') {
        probe.reads++;
        if (location.search.includes('retry') && probe.reads===1) return {error:{status:503}};
        return {data:[{rating_count:1, average_rating:probe.score || 9}]};
      }
      if (name !== 'ccg_game_reviews') throw Error(name);
      probe.sort = params.p_sort;
      return {data:reviews.slice(params.p_offset,params.p_offset+params.p_limit)};
    }
  };
  window.ccgSupabase = {getClient:async()=>client,waitForAuth:async()=>({user}),
    checkCommunityReadiness:async()=>({ready:true}),getCurrentUserContext:async()=>({user,permissions:{canComment:!!user}})};
});
async function layout(selector) {
  for (const [width,height] of [[320,640],[360,800],[412,915],[844,390],[901,670],[1280,800]]) {
    await page.setViewportSize({width,height});
    const faults = await page.locator(selector).evaluateAll(nodes => nodes.flatMap(node => {
      const r = node.getBoundingClientRect();
      const children = Array.from(node.children).map(el=>el.getBoundingClientRect()).filter(b=>b.width);
      const crossed = children.some((a,i)=>children.slice(i+1).some(b=>a.top<b.bottom-1 && a.bottom>b.top+1 && a.left<b.right-1 && a.right>b.left+1));
      return r.left < -1 || r.right > innerWidth+1 || node.scrollWidth > node.clientWidth+1 || crossed ? [node.className] : [];
    }));
    assert.deepEqual(faults,[],width+'px '+faults.join(','));
  }
  await page.setViewportSize({width:360,height:800});
}
try {
  await page.goto(origin+'/community/top-rated.html');
  await page.waitForSelector('.verdict-card');
  assert.equal(await page.locator('.verdict-rank').count(),0);
  assert.equal(await page.locator('.verdict-needed').count(),4);
  await layout('.verdict-card,.verdict-actions,.verdict-score');
  await page.locator('.verdict-actions a').first().click();
  await page.waitForSelector('#ccg-login-to-rate');
  await page.goto(origin+'/games/agony/');
  await page.waitForFunction(()=>window.CCG_SINGLE_GAME_READY);
  assert.equal(await page.locator('#ccg-community-compact-panel').evaluate(panel=>panel.open),false);
  await page.goto(origin+'/games/agony/?retry#ccg-community-rating-panel');
  await page.waitForSelector('#ccg-rating-retry',{timeout:1900});
  await page.click('#ccg-rating-retry');
  await page.waitForSelector('#ccg-login-to-rate');
  assert.equal(await page.evaluate(()=>probe.reads),2);
  await page.goto(origin+'/community/top-rated.html?mixed');
  await page.waitForSelector('.verdict-rank');
  assert.deepEqual(await page.locator('.verdict-rank').allTextContents(),['#1','#2']);
  assert.equal(await page.locator('.verdict-copy h3').first().textContent(),'Speed King');
  assert.equal(await page.locator('.verdict-needed').first().textContent(),'1 more vote to rank');
  await page.getByText('Show more games').click();
  assert.equal(await page.locator('.verdict-needed').count(),20);
  await page.goto(origin+'/community/top-rated.html?incomplete');
  await page.waitForSelector('#topRatedMessage button');
  assert.equal(await page.locator('.verdict-card').count(),0);
  await page.goto(origin+'/community/latest-comments.html');
  await page.waitForSelector('.verdict-body');
  assert.equal(await page.locator('.verdict-body em').count(),0);
  await layout('.verdict-card,.verdict-actions');
  await page.locator('.verdict-actions a').nth(1).click();
  await page.waitForSelector('#ccg-review-sort');
  await page.selectOption('#ccg-review-sort','helpful');
  await page.waitForFunction(()=>probe.sort==='helpful');
  await page.click('#ccg-review-next');
  await page.waitForFunction(()=>document.querySelector('.ccg-review-pagination')?.textContent.includes('Page 2'));
  await page.click('#ccg-review-prev');
  await page.waitForFunction(()=>document.querySelector('.ccg-review-pagination')?.textContent.includes('Page 1'));
  await page.goto(origin+'/games/agony/?member#ccg-community-rating-panel');
  await page.waitForSelector('#ccg-rating-form');
  await layout('.ccg-rating-choice-grid,.ccg-community-rating-card,.ccg-rating-form__actions');
  await page.locator('.ccg-rating-choice').nth(7).click();
  await page.click('#ccg-rating-form button');
  await page.waitForFunction(()=>document.querySelector('#ccg-rating-status')?.textContent.includes('8/10'));
  assert.deepEqual(await page.evaluate(()=>[probe.saves,probe.reads]),[1,2]);
  await page.evaluate(()=>location.hash='ccg-community-comments-panel');
  await page.waitForSelector('#ccg-comment-form');
  await layout('.ccg-review-card,.ccg-community-reviews-card,.ccg-review-toolbar,.ccg-review-pagination');
  await page.fill('#ccg-comment-form textarea','Unsubmitted');
  await page.selectOption('#ccg-review-sort','highest');
  await page.waitForFunction(()=>probe.sort==='highest');
  assert.equal(await page.inputValue('#ccg-comment-form textarea'),'Unsubmitted');
  await page.locator('[data-action=edit]').first().click();
  await page.click('[data-action=cancel-edit]');
  await page.waitForSelector('.ccg-comment-inline-edit',{state:'detached'});
  await page.locator('[data-action=edit]').first().click();
  await page.fill('.ccg-comment-inline-edit','Edited');
  await page.click('[data-action=save-edit]');
  await page.waitForFunction(()=>document.querySelector('.ccg-comment-card__body').textContent==='Edited');
  await page.evaluate(()=>{const form=document.querySelector('#ccg-comment-form'); form.requestSubmit();form.requestSubmit()});
  await page.waitForFunction(()=>document.querySelector('.ccg-comment-card__body').textContent==='Unsubmitted');
  assert.equal(await page.evaluate(()=>probe.posts),1);
  assert.deepEqual(errors,[]);
  console.log('Community chart, feed, linked game panels, guest paging, member rating, edit and post passed.');
} catch (e) {
  console.error(page.url(),errors,await page.locator('.ccg-community-game-section').innerText({timeout:200}).catch(()=>'' ).then(x=>x.slice(0,240)));
  throw e;
} finally { await browser.close(); }
