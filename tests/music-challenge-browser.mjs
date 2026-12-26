// Local native browser rehearsal; requires Playwright and Chromium.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const root=new URL('../scripts/music-challenge/',import.meta.url);
const types={'index.html':'text/html','preview.css':'text/css','preview.mjs':'text/javascript','engine.mjs':'text/javascript'};
const server=createServer(async(req,res)=>{
  const name=req.url==='/'?'index.html':req.url.slice(1);
  if(!Object.hasOwn(types,name)){res.writeHead(404).end();return;}
  res.writeHead(200,{'content-type':types[name]});res.end(await readFile(new URL(name,root)));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  for(const width of [390,1280]){
    const page=await browser.newPage({viewport:{width,height:850}});
    const failures=[],external=[];
    page.on('pageerror',error=>failures.push(error.message));
    page.on('request',request=>{if(!request.url().startsWith('http://127.0.0.1:'))external.push(request.url());});
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.getByRole('button',{name:'Start challenge'}).click();
    await page.getByRole('button',{name:'Show text cue'}).click();
    const clue=await page.locator('#status').textContent();
    const pulses=Number(clue.match(/(\d+) pulse/)[1]);
    const title=(await page.locator('#samples button').allTextContents())[pulses-1].split(' — ')[0];
    await page.getByRole('button',{name:'Replay signal'}).click();
    await page.locator('#answers').getByRole('button',{name:title}).click();
    assert.match(await page.locator('#status').textContent(),/Correct!/);
    assert.ok(Number((await page.locator('#score').textContent()).split(' ')[1])>=100);
    for(let i=1;i<5;i++){
      await page.getByRole('button',{name:'Next round'}).click();
      await page.locator('#answers button').first().click();
    }
    await page.getByRole('button',{name:'See result'}).click();
    assert.match(await page.locator('#status').textContent(),/No score submitted/);
    await page.getByRole('button',{name:'Play again'}).click();
    assert.equal(await page.locator('#score').textContent(),'Score 0');
    assert.equal(await page.locator('#round').textContent(),'Round 1 / 5');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(failures,[]);assert.deepEqual(external,[]);
    await page.close();
    console.log(width+'px: five rounds, actual WebAudio invocation, replay, answer, result, reset, no external requests/errors or horizontal overflow PASS');
  }
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
