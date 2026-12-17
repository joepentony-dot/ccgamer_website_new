// Bounded native evidence for the mobile main-content shift; keep original LH gates.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CCG_BROWSER_MODULE);
const routes=(process.env.BENCHMARK_TARGETS||'').split(/\s+/).filter(rel=>/^games\/publishers\/[a-z0-9][a-z0-9-]*\/index\.html$/.test(rel));
assert.ok(routes.length,'Expected a changed publisher pilot');
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const out=path.resolve('reports/publisher-native-diagnostics');
fs.mkdirSync(out,{recursive:true});
try{
  for(const route of routes)for(const mode of ['c64','amiga'])for(const version of ['baseline','candidate']){
    const ctx=await browser.newContext({viewport:{width:412,height:823},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    try{
      await ctx.addInitScript(({mode})=>{
        localStorage.setItem('ccg-mode',mode);
        const evidence={shifts:[],frames:[],errors:[]};
        window.ccgPublisherEvidence=evidence;
        const rect=r=>({x:r.x,y:r.y,width:r.width,height:r.height});
        const label=node=>node?.nodeType===1?node.tagName+'#'+node.id+'.'+(typeof node.className==='string'?node.className:''):'';
        new PerformanceObserver(list=>{
          for(const entry of list.getEntries())if(!entry.hadRecentInput)evidence.shifts.push({time:entry.startTime,value:entry.value,sources:entry.sources.map(s=>({node:label(s.node),previous:rect(s.previousRect),current:rect(s.currentRect)}))});
        }).observe({type:'layout-shift',buffered:true});
        let last='';
        function frame(){
          const main=document.querySelector('main.ccg-publishers-main'),header=document.querySelector('[data-ccg-header]');
          if(main&&header&&document.body){
            const style=getComputedStyle(main),root=getComputedStyle(document.documentElement);
            const state={main:rect(main.getBoundingClientRect()),header:rect(header.getBoundingClientRect()),mainMarginTop:style.marginTop,mainPaddingTop:style.paddingTop,bodyClass:document.body.className,directory:document.body.dataset.ccgDirectory,mode:document.documentElement.dataset.ccgMode,headerClass:header.className,headerHeight:root.getPropertyValue('--ccg-header-height'),fontStatus:document.fonts.status};
            const signature=JSON.stringify(state);
            if(signature!==last&&evidence.frames.length<240){last=signature;evidence.frames.push({time:performance.now(),...state});}
          }
          if(performance.now()<10000)requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      },{mode});
      const page=await ctx.newPage(),errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      const port=version==='baseline'?8123:8124;
      const response=await page.goto('http://127.0.0.1:'+port+'/'+route,{waitUntil:'domcontentloaded',timeout:30000});
      assert.equal(response?.status(),200);
      await page.locator('main.ccg-publishers-main').waitFor({state:'visible',timeout:15000});
      await page.waitForTimeout(5000);
      const evidence=await page.evaluate(()=>window.ccgPublisherEvidence);
      const cards=await page.locator('[data-publisher-game-card]').evaluateAll(nodes=>nodes.map(node=>{
        const frame=node.querySelector('.ccg-publisher-game-card__media');
        const img=frame?.querySelector('img');
        const rect=frame?.getBoundingClientRect();
        return {framed:frame?.classList.contains('ccg-publisher-game-card__image'),width:rect?.width,height:rect?.height,aspect:frame&&getComputedStyle(frame).aspectRatio,fit:img&&getComputedStyle(img).objectFit,src:img?.getAttribute('src'),href:node.querySelector('a')?.getAttribute('href')};
      }));
      assert.ok(cards.length>0,'No publisher cards');
      if(version==='candidate'){
        for(const card of cards){
          assert.ok(card.framed&&card.src&&card.href,JSON.stringify(card));
          assert.match(card.aspect,/^16\s*\/\s*9$/);
          assert.equal(card.fit,'cover');
          if(card.width>0)assert.ok(Math.abs(card.height-card.width*9/16)<=2,JSON.stringify(card));
        }
      }
      const result={route,mode,version,...evidence,errors,cards};
      assert.ok(evidence.frames.length>0,'No main/header evidence');
      assert.equal(errors.length,0,JSON.stringify(errors));
      const name=route.split('/')[2]+'-'+mode+'-'+version;
      await page.screenshot({path:path.join(out,name+'.png')});
      fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(result,null,2));
      console.log('Publisher native shift evidence',JSON.stringify({route,mode,version,frames:evidence.frames.length,shifts:evidence.shifts.length}));
    }finally{await ctx.close();}
  }
}finally{await browser.close();}
