// Native geometry of the actual stage markup/base CSS and isolated cabinet CSS.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CCG_BROWSER_MODULE);
const html=fs.readFileSync('emulator/c64/index.html','utf8');
const stage=html.match(/<div class="ccg-c64-screen-stage"[\s\S]*?<\/div>\s*<\/div>\s*<div class="ccg-c64-drop-hint"[^>]*>[\s\S]*?<\/div>\s*<\/div>/)?.[0];
assert.ok(stage,'Actual stage markup missing');
const base=fs.readFileSync('resources/css/ccg-c64-emulator.css','utf8');
const cabinet=fs.readFileSync('resources/css/ccg-c64-desktop-cabinets.css','utf8');
const app=fs.readFileSync('js/ccg-c64/app.js','utf8');
const fit=app.match(/function fitScreenToStage\(\) \{[\s\S]*?\n\}(?=\s*function applyScreenSize)/)?.[0];
assert.ok(fit,'Actual fit function not found');
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const close=(a,b,msg)=>assert.ok(Math.abs(a-b)<=1.5,msg+': '+a+' vs '+b);
try{
  for(const touch of [false,true]){
    const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:touch,isMobile:touch});
    try{
      await page.route('**/*',route=>route.abort());
      await page.setContent('<!doctype html><html><head><style>'+base+'\n'+cabinet+'</style></head><body><div class="ccg-c64-workspace"><section class="ccg-c64-console">'+stage+'</section></div></body></html>');
      await page.addScriptTag({content:'const screenStage=document.querySelector(".ccg-c64-screen-stage"),screenBezel=document.querySelector(".ccg-c64-screen-bezel");let mobilePlayActive=false;'+fit+';window.fitScreenToStage=fitScreenToStage;'});
      const get=()=>page.evaluate(()=>{
        const stage=document.querySelector('.ccg-c64-screen-stage'),bezel=stage.querySelector('.ccg-c64-screen-bezel'),canvas=bezel.querySelector('canvas');
        const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
        return {stage:rect(stage),bezel:rect(bezel),canvas:rect(canvas),position:getComputedStyle(bezel).position,media:matchMedia('(min-width: 960px) and (hover: hover) and (pointer: fine)').matches};
      });
      await page.evaluate(()=>{document.querySelector('.ccg-c64-screen-stage').dataset.ccgDesktopCabinet='1942';window.fitScreenToStage();});
      const initial=await get();
      if(touch){assert.equal(initial.media,false);assert.notEqual(initial.position,'absolute');continue;}
      assert.equal(initial.media,true);
      for(const [width,height,expanded] of [[960,720,false],[1280,800,false],[1600,900,true],[1920,1080,true],[1100,650,true]]){
        await page.setViewportSize({width,height});
        await page.evaluate(expanded=>{document.querySelector('.ccg-c64-workspace').classList.toggle('is-display-expanded',expanded);window.fitScreenToStage();},expanded);
        const g=await get();
        assert.equal(g.position,'absolute');
        close(g.stage.h,g.stage.w*9/16,'16:9 cabinet');
        close(g.bezel.x-g.stage.x,g.stage.w*.24,'aperture left');
        close(g.bezel.w,g.stage.w*.52,'aperture width');
        close(g.bezel.y+g.bezel.h/2,g.stage.y+g.stage.h/2,'aperture centre');
        close(g.canvas.h,g.canvas.w*272/384,'native canvas aspect');
        assert.ok(g.bezel.y>=g.stage.y+g.stage.h*138/900-1);
        assert.ok(g.bezel.y+g.bezel.h<=g.stage.y+g.stage.h*762/900+1);
        console.log('Desktop cabinet geometry',JSON.stringify({width,height,expanded,...g}));
      }
      await page.evaluate(()=>{document.querySelector('.ccg-c64-screen-stage').dataset.ccgArenaFrame='true';window.fitScreenToStage();});
      assert.notEqual((await get()).position,'absolute','Arena exclusion');
      await page.evaluate(()=>{delete document.querySelector('.ccg-c64-screen-stage').dataset.ccgArenaFrame;delete document.querySelector('.ccg-c64-screen-stage').dataset.ccgDesktopCabinet;window.fitScreenToStage();});
      assert.notEqual((await get()).position,'absolute','Normal fit restored');
    }finally{await page.close();}
  }
}finally{await browser.close();}
