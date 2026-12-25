// Native DOM mutation comparison: real static archive pages and actual filter controls.
// External networking disabled for repeatability; not a Lighthouse or visual speed test.
const assert = require('node:assert/strict');
const {chromium} = require(process.env.CCG_BROWSER_MODULE);
const routes = [
  {path:'games/platforms/c64/',query:'1942',year:'1986'},
  {path:'games/platforms/amiga/',query:'another world',year:'1991'},
  {path:'games/years/1991/',query:'alien breed',system:'amiga'}
];
async function snapshot(page) {
  return page.evaluate(()=>{
    const cards=[...document.querySelectorAll('[data-archive-game]')];
    const visible=cards.filter(card=>!card.hidden);
    return {total:cards.length, count:Number(document.querySelector('[data-archive-visible-count]').textContent),
      empty:!document.querySelector('[data-archive-empty]').hidden,
      links:visible.map(card=>card.getAttribute('href'))};
  });
}
async function run(browser,port,route,mobile) {
  const origin='http://127.0.0.1:'+port;
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1366,height:900},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
  try {
    await context.route('**/*',request=>new URL(request.request().url()).origin===origin?request.continue():request.abort());
    const page=await context.newPage();
    await page.goto(origin+'/'+route.path,{waitUntil:'load'});
    const search=page.locator('[data-archive-search]');
    const initial=await snapshot(page);
    assert.ok(initial.total>0);
    assert.equal(initial.count,initial.total);
    assert.equal(initial.links.length,initial.total);
    await search.fill(route.query);
    if(route.year) await page.locator('[data-archive-year]').selectOption(route.year);
    if(route.system) {
      await page.locator('[data-archive-system="'+route.system+'"]').click();
      assert.equal(await page.locator('[data-archive-system="'+route.system+'"]').getAttribute('aria-pressed'),'true');
    }
    const filtered=await snapshot(page);
    assert.ok(filtered.count>0 && filtered.count<initial.total);
    assert.equal(filtered.count,filtered.links.length);
    assert.equal(filtered.empty,false);
    const mutations=await page.evaluate(()=>{
      const grid=document.querySelector('[data-archive-game]').parentElement;
      const observer=new MutationObserver(()=>{});
      observer.observe(grid,{subtree:true,attributes:true,attributeFilter:['hidden']});
      document.querySelector('[data-archive-search]').dispatchEvent(new Event('input',{bubbles:true}));
      const records=observer.takeRecords().filter(r=>r.target.hasAttribute('data-archive-game'));
      observer.disconnect();
      return records.length;
    });
    assert.deepEqual(await snapshot(page),filtered);
    await search.fill('ccg deliberately impossible search 92385');
    const empty=await snapshot(page);
    assert.equal(empty.count,0);
    assert.equal(empty.empty,true);
    assert.equal(empty.links.length,0);
    await search.fill('');
    if(route.year) await page.locator('[data-archive-year]').selectOption('all');
    if(route.system) await page.locator('[data-archive-system="all"]').click();
    const restored=await snapshot(page);
    assert.deepEqual(restored,initial);
    return {initial,filtered,empty,restored,mutations};
  } finally { await context.close(); }
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox']});
  try {
    for(const route of routes) for(const mobile of [true,false]) {
      const baseline=await run(browser,8123,route,mobile);
      const candidate=await run(browser,8124,route,mobile);
      const {mutations:before,...baseState}=baseline;
      const {mutations:after,...headState}=candidate;
      assert.deepEqual(headState,baseState,'Filter or static link parity changed');
      // The moving PR base may already contain this optimisation. Baseline counts
      // are diagnostic; the candidate must always preserve zero redundant mutations.
      assert.equal(after,0,'Candidate repeated identical filter must not mutate cards');
      console.log(JSON.stringify({route:route.path,mobile,cards:candidate.initial.total,repeatedHiddenMutations:{before,after}}));
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
