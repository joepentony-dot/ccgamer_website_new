// Real browser media elements and actual repository MP3s; no fake playback.
// Run against the existing candidate staging server, not a synthetic page.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.CCG_BROWSER_MODULE || 'playwright-core');
const base = 'http://127.0.0.1:8124';
const cues = {
  c64: '/resources/css/audio/c64_speech_stayawhile.mp3',
  amiga: '/resources/audio/mode/lemmings-lets-go.mp3'
};
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ['--no-sandbox', '--disable-dev-shm-usage']
});
const results = [];
const cases = [
  {slug:'20-tons', initial:'c64', mobile:true},
  {slug:'zeewolf', initial:'amiga', mobile:true},
  {slug:'20-tons', initial:'c64', mobile:false}
];
try {
  // Compare actual staged baseline and candidate; the final desktop cascade
  // may override the underlying games.css blur. Never assume its value.
  const firstPaintResults = [];
  for (const config of cases) {
    const {slug, mobile} = config;
    const appearances = {};
    for (const [version, origin] of [['baseline','http://127.0.0.1:8123'],['candidate',base]]) {
      const firstPaint = await browser.newContext({
        viewport: mobile ? {width:412,height:823} : {width:1365,height:900},
        isMobile:mobile, hasTouch:mobile, serviceWorkers:'block', javaScriptEnabled:false,
        reducedMotion:'no-preference'
      });
      try {
        await firstPaint.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
        const page = await firstPaint.newPage();
        const response = await page.goto(origin+'/games/'+slug+'/',{waitUntil:'load'});
        assert.equal(response?.status(),200);
        const bg = page.locator('#gameHeroBG');
        assert.equal(await bg.count(),1);
        const appearance = await bg.evaluate(node => ({
          filter: getComputedStyle(node).filter,
          width: node.getBoundingClientRect().width,
          height: node.getBoundingClientRect().height,
          mobileClass: document.documentElement.classList.contains('ccg-mobile-lite'),
          mobileMedia: matchMedia('(max-width:900px), (prefers-reduced-motion:reduce), (pointer:coarse)').matches
        }));
        appearances[version] = appearance;
        firstPaintResults.push({slug,mobile,version,...appearance});
        fs.writeFileSync('game-audio-reports/initial-hero.json',JSON.stringify(firstPaintResults,null,2));
        assert.equal(appearance.mobileClass,false,'Test must run before runtime mobile class');
        assert.equal(appearance.mobileMedia,mobile,'Explicit viewport/media classification');
        assert.ok(appearance.width>0 && appearance.height>0,'Hero geometry must remain present');
        console.log('Initial hero CSS measured',JSON.stringify({slug,mobile,version,...appearance}));
      } finally {
        await firstPaint.close();
      }
    }
    assert.equal(appearances.candidate.width,appearances.baseline.width,'Hero width unchanged');
    assert.equal(appearances.candidate.height,appearances.baseline.height,'Hero height unchanged');
    if(mobile) assert.equal(appearances.candidate.filter,'none','Mobile hero starts without blur');
    else assert.equal(appearances.candidate.filter,appearances.baseline.filter,'Desktop retains actual baseline filter');
  }
  for (const config of cases) {
    const {slug, initial, mobile} = config;
    const context = await browser.newContext({
      viewport: mobile ? {width:412,height:823} : {width:1365,height:900},
      isMobile:mobile, hasTouch:mobile, serviceWorkers:'block'
    });
    const row = {...config, switches:[], requests:[], failures:[]};
    results.push(row);
    try {
      // Third-party connections are unrelated to this local audio test.
      await context.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
      await context.addInitScript(({initial,cues}) => {
        localStorage.setItem('ccg-mode', initial);
        const NativeAudio = window.Audio;
        window.__ccgCueAudit = [];
        window.__ccgCueInstances = [];
        window.Audio = new Proxy(NativeAudio, {
          construct(target,args,newTarget) {
            const audio = Reflect.construct(target,args,newTarget);
            const cue = Object.keys(cues).find(mode => new URL(audio.src,location.href).pathname === cues[mode]);
            if (cue) {
              window.__ccgCueInstances.push({cue,audio});
              for (const type of ['playing','pause','ended','error']) {
                audio.addEventListener(type,() => window.__ccgCueAudit.push({
                  cue,type,at:performance.now(),duration:audio.duration,currentTime:audio.currentTime,
                  error:audio.error?.message || null
                }));
              }
            }
            return audio;
          }
        });
      }, {initial,cues});
      const page = await context.newPage();
      page.on('request', request => {
        const url = new URL(request.url());
        if (url.origin === base && Object.values(cues).includes(url.pathname)) row.requests.push(url.pathname);
      });
      page.on('requestfailed', request => {
        const url = new URL(request.url());
        if (url.origin === base && Object.values(cues).includes(url.pathname)) row.failures.push({path:url.pathname,error:request.failure()?.errorText});
      });
      await page.goto(base+'/games/'+slug+'/',{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.CCGModeEngine?.ready === true);
      const toggle = page.locator('[data-ccg-mode-toggle]:visible').first();
      await toggle.waitFor({state:'visible'});
      await page.waitForFunction(mode => document.documentElement.dataset.ccgMode === mode,initial);
      const instances = () => page.evaluate(()=>window.__ccgCueInstances.map(x=>x.cue));
      const audit = () => page.evaluate(()=>window.__ccgCueAudit);
      if(mobile) {
        assert.deepEqual(await instances(),[],'No audio elements before first mobile gesture');
        assert.deepEqual(row.requests,[],'No cue requests before first mobile gesture');
      } else {
        assert.deepEqual((await instances()).sort(),['amiga','c64'],'Desktop retains warm-up');
      }
      const first = initial==='c64'?'amiga':'c64';
      for(const next of [first,initial,first]) {
        const before = (await audit()).length;
        if(mobile) await toggle.tap(); else await toggle.click();
        await page.waitForFunction(mode => document.documentElement.dataset.ccgMode===mode,next);
        await page.waitForFunction(({before,next})=>window.__ccgCueAudit.slice(before).some(x=>x.cue===next&&x.type==='playing'),{before,next},{timeout:15000});
        const playing = (await audit()).slice(before).find(x=>x.cue===next&&x.type==='playing');
        assert.ok(row.requests.includes(cues[next]),'Actual cue asset must be requested');
        assert.equal(await toggle.getAttribute('aria-pressed'),String(next==='amiga'));
        if(next==='c64') {
          await page.waitForFunction(({before})=>{
            const events=window.__ccgCueAudit.slice(before);
            const i=events.findIndex(x=>x.cue==='c64'&&x.type==='playing');
            return i>=0&&events.slice(i+1).some(x=>x.cue==='c64'&&['pause','ended'].includes(x.type));
          },{before},{timeout:6000});
          const terminal = (await audit()).slice(before).find(x=>x.cue==='c64'&&['pause','ended'].includes(x.type)&&x.at>=playing.at);
          assert.ok(terminal.at-playing.at<=3000,'C64 cue must stop within bounded playback time');
          if(mobile&&playing.duration>1.5&&terminal.type==='pause') {
            assert.ok(terminal.at-playing.at>=1000,'Lazy cue must not be cut off before playback');
          }
        }
        row.switches.push({mode:next,playing});
        const created = await instances();
        assert.equal(created.filter(x=>x===next).length,1,'A repeat mode switch reuses the original element');
        if(mobile&&row.switches.length===1) assert.deepEqual(created,[next],'Only selected first cue is created');
      }
      row.events = await audit();
      assert.equal(row.events.filter(x=>x.type==='error').length,0,'No media decoding error');
      assert.equal(row.failures.filter(x=>x.error!=='net::ERR_ABORTED').length,0,'No unexpected media request failure');
      console.log('Real mode audio accepted', JSON.stringify({slug,mobile,switches:row.switches.length,instances:await instances()}));
    } finally {
      await context.close();
      fs.writeFileSync('game-audio-reports/interactive.json',JSON.stringify(results,null,2));
    }
  }
} finally {
  await browser.close();
}
