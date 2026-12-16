// Exercise the real Top Picks page, catalogue, stylesheet and card renderer.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.CCG_BROWSER_MODULE || 'playwright-core');
const base = 'http://127.0.0.1:8124';
const route = '/games/collections/top-picks.html';
const root = path.resolve(process.env.CCG_CANDIDATE_ROOT || 'candidate');
const output = path.resolve('top-picks-browser-reports');
fs.mkdirSync(output,{recursive:true});
const games = JSON.parse(fs.readFileSync(path.join(root,'games/games.json'),'utf8'));
const normalise = v=>String(v||'').trim().toLowerCase().replace(/[_\s]+/g,'-').replace(/-+/g,'-');
const expected = games.filter(game=>Array.isArray(game.collections)&&game.collections.some(v=>normalise(v)==='top-picks')).map(game=>'/games/'+game.slug+'/');
assert.ok(expected.length>48,'Expected a nontrivial collection');
assert.equal(new Set(expected).size,expected.length);
const browser = await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']});
const reports = [];
try {
  for (const {mode,width,height,mobile} of [
    {mode:'c64',width:412,height:823,mobile:true},
    {mode:'amiga',width:412,height:823,mobile:true},
    {mode:'c64',width:1365,height:900,mobile:false},
    {mode:'amiga',width:1365,height:900,mobile:false}
  ]) {
    const ctx=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
    const row={mode,width,counts:[],errors:[],catalogueResponses:[]};
    reports.push(row);
    try {
      await ctx.addInitScript(mode=>localStorage.setItem('ccg-mode',mode),mode);
      await ctx.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
      const page=await ctx.newPage();
      page.on('pageerror',error=>row.errors.push(error.message));
      page.on('response',response=>{if(new URL(response.url()).pathname==='/games/games.json')row.catalogueResponses.push(response.status());});
      await page.goto(base+route,{waitUntil:'domcontentloaded'});
      const grid=page.locator('#genreGamesGrid');
      const button=page.locator('.ccg-list-load-more__btn');
      await button.waitFor({state:'visible',timeout:20000});
      await page.waitForFunction(mode=>document.documentElement.dataset.ccgMode===mode,mode);
      const cards=()=>grid.locator(':scope > .ccg-game-card').evaluateAll(nodes=>nodes.map(node=>new URL(node.querySelector('a[href]').href).pathname));
      const original=await cards();
      assert.deepEqual(original,expected.slice(0,24),'First 24 static cards must match source order');
      assert.equal(await page.locator('#genreGamesCount').innerText(),String(expected.length));
      assert.ok(row.catalogueResponses.includes(200),'Actual catalogue must be delivered');
      row.counts.push(original.length);
      await page.screenshot({path:path.join(output,mode+'-'+width+'-initial.png')});
      while(row.counts.at(-1)<expected.length) {
        const count=row.counts.at(-1);
        assert.equal((await button.innerText()).trim().toLowerCase(),'load more ('+(expected.length-count)+' remaining)');
        if(mobile)await button.tap();else await button.click();
        const next=await cards();
        assert.deepEqual(next,expected.slice(0,Math.min(count+24,expected.length)));
        assert.equal(new Set(next).size,next.length);
        row.counts.push(next.length);
      }
      assert.equal(await button.count(),0,'Exhausted control is removed');
      assert.equal(await grid.locator('.ccg-game-card--fallback').count(),24);
      assert.equal(await grid.evaluate(el=>el.getBoundingClientRect().width>0),true);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'No horizontal document overflow');
      await page.screenshot({path:path.join(output,mode+'-'+width+'-loaded.png')});
      // A newly appended card must navigate to the actual canonical game page.
      const appended=grid.locator(':scope > .ccg-game-card').nth(24).locator('a[href]').first();
      await appended.scrollIntoViewIfNeeded();
      await Promise.all([page.waitForURL(url=>url.pathname===expected[24]),mobile?appended.tap():appended.click()]);
      await page.locator('#gameHeroTitle').waitFor({state:'visible'});
      assert.ok((await page.locator('#gameHeroTitle').innerText()).trim());
      assert.deepEqual(row.errors,[]);
      row.navigated=expected[24];
      console.log('Top Picks native interaction accepted',JSON.stringify(row));
    } finally {
      await ctx.close();
      fs.writeFileSync(path.join(output,'interactive.json'),JSON.stringify(reports,null,2));
    }
  }
} finally {
  await browser.close();
}
