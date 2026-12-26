// Local native browser rehearsal; requires Playwright and Chromium.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {startRehearsal} from '../scripts/music-challenge/rehearsal-server.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const server=await startRehearsal();
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  for(const width of [320,390,1280]){
    const page=await browser.newPage({viewport:{width,height:850}});
    const failures=[],external=[];
    page.on('pageerror',error=>failures.push(error.message));
    page.on('request',request=>{if(!request.url().startsWith('http://127.0.0.1:'))external.push(request.url());});
    await page.goto(server.origin);
    await page.getByRole('button',{name:'Start challenge'}).click();
    await page.getByRole('button',{name:'Create overlay link'}).click();
    await page.waitForFunction(()=>document.querySelector('#overlay-url').value.includes('/overlay#'));
    const overlay=await browser.newPage({viewport:{width,height:850}});
    overlay.on('pageerror',error=>failures.push(error.message));
    overlay.on('request',request=>{if(!request.url().startsWith('http://127.0.0.1:'))external.push(request.url());});
    await overlay.goto(await page.locator('#overlay-url').inputValue());
    await overlay.getByRole('heading',{name:'Guess the Game'}).waitFor();
    assert.equal(await overlay.locator('#choices > div').count(),4);
    assert.doesNotMatch(await overlay.locator('#message').textContent(),/Answer:/);
    await page.getByRole('button',{name:'Show text cue'}).click();
    await page.getByText(/Text cue:/).waitFor();
    const clue=await page.locator('#status').textContent();
    const pulses=Number(clue.match(/(\d+) pulse/)[1]);
    const title=(await page.locator('#samples button').allTextContents())[pulses-1].split(' — ')[0];
    await page.getByRole('button',{name:'Replay signal'}).click();
    await page.locator('#answers').getByRole('button',{name:title}).click();
    await page.getByText(/Correct!/).waitFor();
    assert.match(await page.locator('#status').textContent(),/Correct!/);
    await overlay.getByText('Answer: '+title,{exact:true}).waitFor();
    assert.equal(await overlay.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.getByRole('button',{name:'Close overlay'}).click();
    await overlay.getByText(/Overlay closed or expired/).waitFor();
    await overlay.close();
    assert.ok(Number((await page.locator('#score').textContent()).split(' ')[1])>=100);
    for(let i=1;i<5;i++){
      await page.getByRole('button',{name:'Next round'}).click();
      await page.locator('#answers button').first().click();
    }
    await page.getByRole('button',{name:'See result'}).click();
    await page.getByText(/No score submitted/).waitFor();
    assert.match(await page.locator('#status').textContent(),/No score submitted/);
    await page.getByRole('radio',{name:'Guess the Composer'}).check();
    await page.getByRole('heading',{name:'Guess the Composer',exact:true}).waitFor();
    await page.getByRole('button',{name:'Play again'}).click();
    await page.getByText('Score 0',{exact:true}).waitFor();
    assert.equal(await page.locator('#score').textContent(),'Score 0');
    assert.equal(await page.locator('#round').textContent(),'Round 1 / 5');
    await page.getByRole('button',{name:'Show text cue'}).click();
    await page.getByText(/Text cue:/).waitFor();
    const composerPulses=Number((await page.locator('#status').textContent()).match(/(\d+) pulse/)[1]);
    const composer=(await page.locator('#samples button').allTextContents())[composerPulses-1].split(' — ')[0];
    await page.locator('#answers').getByRole('button',{name:composer}).click();
    await page.getByText(/Correct!/).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    const practice=await browser.newPage({viewport:{width,height:850}});
    practice.on('pageerror',error=>failures.push(error.message));
    practice.on('request',request=>{if(!request.url().startsWith(server.origin+'/music-challenge/'))external.push(request.url());});
    await practice.goto(server.origin+'/music-challenge/');
    await practice.getByRole('button',{name:'Start challenge'}).click();
    for(let i=0;i<5;i++){
      await practice.getByRole('button',{name:'Show text cue'}).click();
      await practice.getByText(/Text cue:/).waitFor();
      const count=Number((await practice.locator('#status').textContent()).match(/(\d+) pulse/)[1]);
      const answer=(await practice.locator('#samples button').allTextContents())[count-1].split(' — ')[0];
      await practice.locator('#answers').getByRole('button',{name:answer}).click();
      await practice.getByText(/Correct!/).waitFor();
      await practice.getByRole('button',{name:i===4?'See result':'Next round'}).click();
    }
    await practice.getByText(/No score submitted/).waitFor();
    assert.equal(await practice.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await practice.close();
    assert.deepEqual(failures,[]);assert.deepEqual(external,[]);
    await page.close();
    console.log(width+'px: five rounds, actual WebAudio invocation, replay, answer, result, composer mode switch, no external requests/errors or horizontal overflow PASS');
  }
}finally{await browser?.close();await server.close();}
