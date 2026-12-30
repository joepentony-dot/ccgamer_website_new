// Exercise actual cabinet mounts and hit testing. All requests are intercepted,
// including the production-origin check. No real user, cartridge or score API.
const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const origin='https://www.cheekycommodoregamer.co.uk';
const html=fs.readFileSync('emulator/c64/index.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');

async function mount({game,touch}){
 const stage=document.querySelector('.ccg-c64-screen-stage');
 if(touch){
  document.body.classList.add('is-mobile-playing');
  stage.closest('.ccg-c64-console').classList.add('is-mobile-playing');
  for(const el of document.querySelectorAll('[data-mobile-playbar],[data-mobile-game-actions]'))el.hidden=false;
 }
 window.CCG_ARENA_TOP5_ENABLED=window.CCG_ARENA_TOP5_DROPZONE_ENABLED=true;
 window.CCG_SUPABASE_URL='https://lcslgxpgmttaexsorxik.supabase.co';
 window.CCG_SUPABASE_ANON_KEY='sb_publishable_fixture';
 window.ccgSupabase={getClient:async()=>({auth:{getSession:async()=>({data:{session:null}})}})};
 window.requests=[];
 window.fetch=async(url,options)=>{
  window.requests.push(new URL(url).pathname);
  return Response.json([]);
 };
 if(touch){
  const {mountMobileCabinet}=await import('/js/ccg-c64/artwork/mobile-cabinet.mjs');
  mountMobileCabinet({stage,screen:stage.querySelector('.ccg-c64-screen-bezel'),current:()=>false});
 }
 const ram=new Uint8Array(65536),regs=new Uint8Array(64);
 const machine={mem:{ram},cia2:{vicBank:0x8000},vic2:{regs}};
 const options=entry=>({entry:{...entry,approved:true,preferOverOtherFormats:true},
  bytes:new Uint8Array(entry.bytes),stage,isCurrent:()=>true,getMachine:()=>machine,
  websiteOrigin:location.origin,rankedEnabled:true,
  subtle:{digest:async()=>Uint8Array.from(entry.sha256.match(/../g),x=>parseInt(x,16)).buffer}});
 if(game==='dropzone'){
  const m=await import('/js/ccg-c64/arena/games/dropzone/preview.mjs');
  const handle=await m.mountDropzoneArenaPreview(options(m.DROPZONE_CRT));
  window.finishGame=()=>{
   regs[24]=0xe0;
   ram.set([21,22,23,24,25,26,27,28,29],0xbb27);
   const tick=()=>handle.observe(ram,{ran:true});
   for(let i=0;i<10;i++)tick();
   ram.set([0,0,0,2,0,3,0],0xbb20);tick();
   ram.set(new TextEncoder().encode('||||g|a|m|e||o|v|e|r||||'),0x44d0);
   ram.set(new TextEncoder().encode('||||||your|rank|is||||||'),0x4520);
   for(let i=0;i<25;i++)tick();
  };
 }else if(game==='crossfire'){
  const m=await import('/js/ccg-c64/arena-preview.js');
  const {SIERRA_CROSSFIRE_CRT}=await import('/js/ccg-c64/game-catalog.js');
  await m.mountCrossfirePreview(options(SIERRA_CROSSFIRE_CRT));
 }else{
  const m=await import('/js/ccg-c64/arena/view/future-cabinet.mjs');
  await m.mountFutureCabinet(options({id:'owner-crt-more-paradroid',title:'Paradroid',format:'crt',
   filename:'paradroid.crt',url:'/emulator/c64/media/cartridge-replacements/paradroid.crt',
   bytes:65728,sha256:'996dce6db737481d2df473cc61247499cb19ce1c33597f4a01e3cf75314a18d8'}));
 }
}
async function check(browser,game,width,height){
 const touch=width<1000;
 const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
 page.setDefaultTimeout(3500);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const url=new URL(route.request().url()),path=url.pathname.slice(1);
  if(url.origin!==origin||route.request().method()!=='GET')return route.abort();
  if(path==='emulator/c64/')return route.fulfill({contentType:'text/html',body:html});
  if(!/^(js|resources)\/.+\.(css|m?js)$/.test(path)||!fs.existsSync(path))return route.abort();
  return route.fulfill({path,contentType:path.endsWith('.css')?'text/css':'text/javascript'});
 });
 try{
  await page.goto(origin+'/emulator/c64/');
  await page.evaluate(mount,{game,touch});
  const toggle=page.locator('[data-mobile-arena-toggle]');
  const invite=page.locator('.ccg-arena-entry[data-ccg-participation="guest"]');
  await invite.waitFor({state:'attached'});
  if(touch){
   assert(!await invite.isVisible());
   await toggle.waitFor();
   assert.match(await toggle.getAttribute('aria-label'),/Register/);
   assert.match(await toggle.evaluate(b=>getComputedStyle(b,'::after').content),/REGISTER/);
   if(width===390){
    const strip=page.locator('[data-mobile-bezel-position="lower"] .ccg-c64-mobile-bezel-scores');
    await strip.waitFor();
    assert.match(await strip.evaluate(el=>getComputedStyle(el,'::before').content),/Tap SCORE/);
   }
   await toggle.tap();
  }
  await invite.waitFor();
  assert.match(await invite.innerText(),/enable automatic leaderboards/i);
  async function links(){
   for(const type of ['register','login']){
    const link=invite.locator('a[href="/auth/'+type+'.html"]');
    assert.equal(await link.count(),1);
    assert(await link.evaluate(el=>{
     const r=el.getBoundingClientRect();
     return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&
      el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),type+' off screen or covered');
    await link.click({trial:true});
   }
  }
  await links();
  if(game==='dropzone'){
   if(touch)await toggle.tap();
   await page.evaluate(()=>window.finishGame());
   if(touch)await toggle.tap();
   assert.match(await invite.innerText(),/cannot be added later/i);
   assert.match(await page.locator('#ccg-mobile-arena-panel').innerText(),/2,030/);
   await links();
  }
  if(touch){
   const row=page.locator('#ccg-mobile-arena-panel .ccg-arena-compact-rows li').nth(9);
   await row.scrollIntoViewIfNeeded();
   await row.click({trial:true});
   await toggle.tap();
   assert(!await invite.isVisible());
   await toggle.tap();
   await invite.waitFor();
   await links();
   await toggle.tap();
  }
  assert.deepEqual(await page.evaluate(()=>window.requests),['/rest/v1/rpc/ccg_arena_top5_board']);
  assert.deepEqual(errors,[]);
  console.log(game,width,height,'OK');
 }finally{await page.close();}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  for(const game of ['dropzone','crossfire','paradroid'])
   for(const [w,h] of [[390,844],[320,568],[568,320],[844,390],[1280,800]])await check(browser,game,w,h);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
