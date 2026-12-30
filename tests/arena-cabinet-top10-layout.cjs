// Run at the repository root with Playwright. This isolates the actual side
// panel renderer and stylesheet chain. No emulator, account or score API.
const {chromium} = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');

async function inspect() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  try {
    const page = await browser.newPage({serviceWorkers:'block'});
    const origin = 'https://arena.test';
    const html = fs.readFileSync('emulator/c64/index.html','utf8')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
    await page.route('**/*',route => {
      const url = new URL(route.request().url()), path = url.pathname.slice(1);
      if (url.origin !== origin || route.request().method() !== 'GET') return route.abort();
      if (path === 'emulator/c64/') return route.fulfill({contentType:'text/html',body:html});
      if (!/^(js|resources)\/.+\.(css|m?js)$/.test(path) || !fs.existsSync(path)) return route.abort();
      return route.fulfill({path,contentType:path.endsWith('.css')?'text/css':'text/javascript'});
    });
    const styles = {paradroid:'future-cabinets',dropzone:'dropzone',crossfire:'preview',
      'aztec-challenge':'future-cabinets',uridium:'library'};
    for (const [game,style] of Object.entries(styles)) {
      await page.goto(origin+'/emulator/c64/',{waitUntil:'domcontentloaded'});
      const css = style === 'library' ? 'ccg-c64-desktop-cabinets' : 'ccg-high-score-arena-'+style;
      await page.addStyleTag({url:'/resources/css/'+css+'.css'});
      const closed = game === 'uridium' || game === 'aztec-challenge';
      await page.evaluate(async ({game,closed}) => {
        const {renderArenaCompactRows,normaliseArenaBoard} = await import('/js/ccg-c64/arena/view/arena-board.mjs');
        const stage = document.querySelector('.ccg-c64-screen-stage');
        const board = document.createElement('div');
        stage.setAttribute(game==='uridium'?'data-ccg-desktop-cabinet':'data-ccg-arena-frame',game);
        board.className = game==='uridium' ? 'ccg-uridium-board' :
          ['paradroid','aztec-challenge'].includes(game) ? 'ccg-future-local-board' : 'ccg-arena-cabinet-board';
        board.id = 'test-side';
        stage.append(board);
        const maxScore = game==='crossfire' ? 999999 : 9999999;
        const records = Array.from({length:10},(_,i) => ({
          playerName:i===0?'Pixel Pilot':i===1?'Retro Rob':'W'.repeat(63)+i, score:maxScore-i
        }));
        const expected = {board:'alltime',gameKey:game,community:true,maxScore};
        const model = normaliseArenaBoard({...expected,ok:true,status:'available',records},expected);
        renderArenaCompactRows(document,board,closed?null:model,{closedNote:closed?'SCORING CLOSED':null});
        await document.fonts.ready;
      },{game,closed});
      let layouts = 0;
      for (const width of [761,960,1024,1100,1152,1280,1366,1440,1600,1920,2560]) {
        if (game==='uridium' && width<960) continue;
        await page.setViewportSize({width,height:Math.round(width*9/16)});
        const result = await page.evaluate(() => {
          const board = document.querySelector('#test-side');
          const rows = [...board.querySelectorAll('li')];
          const region = board.getBoundingClientRect();
          const title = document.createRange();
          title.selectNodeContents(board.firstChild);
          const screen = document.querySelector('.ccg-c64-screen-bezel').getBoundingClientRect();
          const problems = [];
          const check = (ok,msg) => {if (!ok) problems.push(msg);};
          check(title.getBoundingClientRect().width>0,'missing browser fonts');
          check(region.width>0 && region.height>0 && region.left>=screen.right-1,'screen overlap or missing panel');
          check(board.scrollHeight<=board.clientHeight+1,'vertical overflow');
          check(getComputedStyle(board.firstChild).color==='rgb(255, 189, 83)','title colour');
          for (const label of [board.firstChild,board.lastChild]) {
            check(label.scrollWidth<=label.clientWidth+1 && label.clientHeight>0,'clipped title or status');
          }
          check(rows.length===10,'row count');
          rows.forEach((row,i) => {
            const [name,score] = row.children;
            check(name.textContent.startsWith('#'+(i+1)+' '),'rank order');
            if (!row.offsetHeight) {
              check(board.classList.contains('ccg-uridium-board') && region.height<180,'hidden ranked row');
              return;
            }
            const rect = row.getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(score);
            const text = range.getBoundingClientRect();
            check(text.width>0 && text.top>=rect.top-1 && text.bottom<=rect.bottom+1 &&
              text.right<=rect.right+1 && text.left>=name.getBoundingClientRect().right-1,'clipped score '+i);
            range.setStart(name.firstChild,0);
            range.setEnd(name.firstChild,('#'+(i+1)).length);
            const rank = range.getBoundingClientRect();
            check(rank.width>0 && rank.right<=name.getBoundingClientRect().right+1,'clipped rank '+i);
            check(getComputedStyle(score).color==='rgb(78, 203, 255)','score colour');
          });
          return {problems,status:board.lastChild.textContent,points:rows.map(row=>row.lastChild.textContent)};
        });
        assert.deepEqual(result.problems,[],game+' at '+width+'px: '+result.problems.join(', '));
        assert.equal(result.status,closed?'SCORING CLOSED':'COMMUNITY SCORES');
        assert.deepEqual(result.points,Array.from({length:10},(_,i)=>closed?'—':
          ((game==='crossfire'?999999:9999999)-i).toLocaleString('en-GB')));
        layouts++;
      }
      console.log(game,layouts,'layouts passed');
    }
  } finally { await browser.close(); }
}
inspect().catch(error=>{console.error(error);process.exitCode=1;});
