import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(here,'../../../..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const sockets=new Set();
const server=http.createServer((req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname);
    const relative=pathname.endsWith('/')?`${pathname}index.html`:pathname;
    const file=path.resolve(repo,`.${relative}`);
    if(!file.startsWith(`${repo}${path.sep}`)&&file!==repo){res.writeHead(403).end('forbidden');return}
    fs.readFile(file,(error,data)=>{if(error){res.writeHead(404,{connection:'close'}).end('not found');return}res.writeHead(200,{'content-type':mime[path.extname(file).toLowerCase()]||'application/octet-stream','cache-control':'no-store',connection:'close'});res.end(data)});
  }catch(error){res.writeHead(500,{connection:'close'}).end(String(error))}
});
server.on('connection',socket=>{sockets.add(socket);socket.on('close',()=>sockets.delete(socket))});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage','--disable-background-networking','--autoplay-policy=no-user-gesture-required']});

try{
  const context=await browser.newContext({viewport:{width:1366,height:768}});
  // Browser CI must never call the production Supabase project for community or game data.
  const attemptedSupabaseRequests=[];
  await context.route("https://*.supabase.co/**",async route=>{
    attemptedSupabaseRequests.push(route.request().url());
    await route.abort("blockedbyclient");
  });
  // Local/headless testing is never allowed to transfer production media.
  // Abort CDN requests before bytes leave the origin and fail on any attempt.
  let attemptedProductionStorage=0;
  await context.route("https://*.supabase.co/storage/v1/object/**",async route=>{
    attemptedProductionStorage++;
    await route.abort("blockedbyclient");
  });
  const page=await context.newPage();
  page.on('request',request=>{
    if(/\.supabase\.co\//i.test(request.url()))attemptedSupabaseRequests.push(request.url());
  });
  page.setDefaultTimeout(45000);
  const remoteMusicRequests=[];
  page.on('request',request=>{
    const url=request.url();
    if(/\.supabase\.co\/storage\/v1\/object\//i.test(url)&&/\/music\//i.test(url))remoteMusicRequests.push(url);
  });

  // The intro page intentionally has no Supabase client; do not wait for a
  // global it never loads or change the protected intro stack to satisfy CI.
  await page.goto(`${origin}/`,{waitUntil:'domcontentloaded'});
  await page.waitForTimeout(300);
  assert.equal(attemptedSupabaseRequests.length,0,'Automated intro must make zero requests to the production Supabase project.');

  // Home loads the shared client with defer; verify its automation guard here.
  await page.goto(`${origin}/home.html`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.ccgSupabase?.remoteBackendSkipReason==='function');
  const homeBackendPolicy=await page.evaluate(()=>({allowed:window.ccgSupabase.remoteBackendAllowed(),reason:window.ccgSupabase.remoteBackendSkipReason()}));
  assert.equal(homeBackendPolicy.allowed,false,`Automated homepage must disable remote Supabase: ${JSON.stringify(homeBackendPolicy)}`);
  assert.equal(homeBackendPolicy.reason,'automated_test','Automated homepage must report the explicit test-only backend skip reason.');
  await page.waitForTimeout(300);
  assert.equal(attemptedSupabaseRequests.length,0,'Automated intro must make zero requests to the production Supabase project.');

  // The homepage button calls Supabase directly rather than using the shared
  // client, so drive it into the viewport and verify that its initial count
  // read is also blocked in WebDriver/HeadlessChrome.
  const pressSection=page.locator('[data-ccg-do-not-press]');
  await pressSection.waitFor({state:'attached'});
  await pressSection.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  assert.equal(attemptedSupabaseRequests.length,0,'Automated homepage counter must make zero requests to the production Supabase project.');

  await page.goto(`${origin}/arcade/lost-sizzler/`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.body.dataset.gameReady==='true'&&document.body.dataset.releaseReady==='true'&&window.CCG_ADMIN_AUDIO_READY===true&&Boolean(window.CCGLostSizzlerPlaylistAudio));

  const policy=await page.evaluate(()=>({
    skipped:Boolean(window.CCG_ADMIN_AUDIO?.remoteMediaSkipped),
    reason:String(window.CCG_ADMIN_AUDIO?.skipReason||''),
    webdriver:Boolean(navigator.webdriver),
    remoteAllowed:Boolean(window.CCGLostSizzlerRemoteMediaPolicy?.remoteMediaAllowed?.())
  }));
  assert.equal(policy.webdriver,true,'Playwright must expose webdriver mode for the remote-media guard.');
  assert.equal(policy.skipped,true,`Headless canonical load must skip Supabase audio: ${JSON.stringify(policy)}`);
  assert.equal(policy.remoteAllowed,false,'Remote-media policy must remain closed in the canonical headless browser.');

  await page.locator('#solo-btn').click({noWaitAfter:true});
  await page.waitForFunction(()=>document.body.dataset.runActive==='true'&&typeof p1!=='undefined'&&Boolean(p1));
  await page.waitForTimeout(1600);

  const audioState=await page.evaluate(()=>window.CCGLostSizzlerPlaylistAudio?.getState?.());
  assert.ok(audioState,'Playlist diagnostics must remain available in the canonical run.');
  // R283 pins the original recordings to local static files. Custom
  // ownership now means the verified local override, not remote playback.
  const originalRoot='assets/audio/music/ccg-originals/';
  const catalogue=JSON.parse(fs.readFileSync(path.join(repo,'arcade/lost-sizzler',originalRoot,'catalog.json'),'utf8'));
  assert.equal(catalogue.tracks.length,16,'All sixteen original tracks must be available.');
  const playlists=await page.evaluate(()=>Object.fromEntries(
    ['normal','danger','sanctuary','named','stalker'].map(mood=>[mood,window.CCGLostSizzlerPlaylistAudio.getPlaylist(mood)])
  ));
  for(const mood of ['normal','danger','sanctuary','named','stalker']){
    const expected=catalogue.tracks.filter(track=>track.category===mood).map(track=>originalRoot+track.filename);
    assert.ok(expected.length>0,'Expected original tracks for '+mood);
    assert.equal(playlists[mood].length,expected.length,'Original playlist count for '+mood);
    assert.deepEqual([...playlists[mood]].sort(),expected.sort(),'Only verified local original tracks may own '+mood);
  }
  assert.equal(audioState.customSoundtrackOwned,true,'Headless runs must retain the local original soundtrack override.');
  assert.equal(audioState.soundtrackOwned,true,'Headless runs must retain an authored local soundtrack for gameplay tests.');
  assert.equal(audioState.fallbackActive,false,'Headless runs must not start generated legacy music.');
  const activeUrl=String(audioState.url||'');
  assert.ok(catalogue.tracks.some(track=>activeUrl===originalRoot+track.filename),`Headless test must use a verified local original track, got ${activeUrl}`);
  assert.ok(Object.values(audioState.slots).every(slot=>!slot.meteredRemote),'No headless soundtrack slot may own metered remote audio.');
  assert.equal(remoteMusicRequests.length,0,'Automated Chromium must request zero production Supabase music.');
  assert.equal(attemptedProductionStorage,0,'Blocked Supabase Storage route must never be reached.');
  assert.equal(attemptedSupabaseRequests.length,0,'Headless gameplay must make zero production Supabase REST/Auth/Storage requests.');

  console.log('Dungeon canonical headless Chromium test passed: verified local original soundtrack and zero production Supabase requests on the homepage and during gameplay.');
  await context.close();
}finally{
  await browser.close();
  for(const socket of sockets)socket.destroy();
  await new Promise(resolve=>server.close(()=>resolve()));
}
