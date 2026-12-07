'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {html} = require('./build-play-links.cjs');
const {exactPublicBytes,expectedStagedRoute,readPinnedRoutes,verifyStagedRoutes,verifyRelease} = require('./verify-live-routes.cjs');
const origin = 'https://www.cheekycommodoregamer.co.uk';
const commit = 'a'.repeat(40);
function response(url,bytes,mime,overrides={}) {
  const r = new Response(bytes,{status:200,headers:{'content-type':mime}});
  Object.defineProperty(r,'url',{value:url});
  for(const [k,v] of Object.entries(overrides))Object.defineProperty(r,k,{value:v,configurable:true});
  return r;
}
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'ccg-route-receipt-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const routes = ['exile','labyrinth','retired'].map((slug,i)=>({
    slug,videoId:i===2?null:'abcdefghij'+i,status:i===2?'fallback':'play',
    shortUrl:origin+'/play/'+slug+'/',
    target:i===2?'/games/'+slug+'/':'/emulator/c64/?game='+slug+'&amp;autoplay=1',
    fallback:'/games/'+slug+'/'
  }));
  const files = new Map();
  for(const r of routes) {
    const bytes=Buffer.from(html(r.target,r.fallback));
    const dir=path.join(root,'play',r.slug);
    fs.mkdirSync(dir,{recursive:true});
    fs.writeFileSync(path.join(dir,'index.html'),bytes);
    files.set(r.shortUrl,[expectedStagedRoute(r),'text/html']);
  }
  const manifest=Buffer.from(JSON.stringify({routes,exceptions:[]},null,2)+'\n');
  fs.writeFileSync(path.join(root,'play-links.json'),manifest);
  files.set(origin+'/play-links.json',[manifest,'application/json']);
  return {root,routes,files};
}
test('receipt checks all exact routes and pins release identity, including retained fallback',async t=>{
  const {root,routes,files}=fixture(t);
  const calls=[];
  const result=await verifyRelease(root,commit,async(url,options)=>{
    calls.push(url);
    assert.equal(options.redirect,'error');
    assert.equal(options.cache,'no-store');
    assert.ok(options.signal instanceof AbortSignal);
    return response(url,...files.get(url));
  });
  assert.equal(result.commit,commit);
  assert.equal(result.status,'pass');
  assert.equal(result.manifest.sha256,result.manifestSha256);
  assert.deepEqual(result.routes.map(r=>r.slug),routes.map(r=>r.slug));
  assert.equal(result.routes[2].routeStatus,'fallback');
  assert.equal(result.routes[2].status,'pass');
  assert.equal(new Set(calls).size,4);
});
test('manifest mismatch stops all route requests, not a false pass',async t=>{
  const {root}=fixture(t);
  let count=0;
  const r=await verifyRelease(root,commit,async url=>{
    count++;return response(url,'{}','application/json');
  });
  assert.equal(count,1);assert.equal(r.status,'incomplete');assert.equal(r.routes.length,0);
});
test('missing or wrong public route makes the receipt fail even when others pass',async t=>{
  const {root,files}=fixture(t);
  const r=await verifyRelease(root,commit,async url=>{
    if(url.endsWith('/exile/'))return response(url,'wrong','text/html');
    return response(url,...files.get(url));
  });
  assert.equal(r.status,'fail');
  assert.equal(r.routes.filter(r=>r.status==='pass').length,2);
  assert.equal(r.routes[0].status,'fail');
});
test('strict HTTP validation rejects redirects, wrong mime, oversized bodies and noncanonical URL',async()=>{
  const url=origin+'/play/exile/',bytes=Buffer.from('ok');
  for(const r of [
    response(url,bytes,'text/plain'),
    response(url,'too long','text/html'),
    response(url,bytes,'text/html',{redirected:true}),
    response(origin+'/play/other/',bytes,'text/html'),
    response(url,bytes,'text/html',{status:404})
  ]) await assert.rejects(exactPublicBytes(url,bytes,'text/html',async()=>r));
  await assert.rejects(exactPublicBytes('https://example.invalid/play/exile/',bytes,'text/html',async()=>assert.fail('unexpected external request')));
  await assert.rejects(exactPublicBytes(url+'?x=1',bytes,'text/html',async()=>assert.fail('unexpected query')));
});
test('invalid local release is rejected before network requests',async t=>{
  const {root}=fixture(t);
  fs.writeFileSync(path.join(root,'play','exile','index.html'),'foreign');
  assert.throws(()=>readPinnedRoutes(root),/Local generated route differs/);
  await assert.rejects(verifyRelease(root,commit,async()=>assert.fail('network before local validation')));
  await assert.rejects(verifyRelease(root,'wrong',async()=>assert.fail('invalid commit')));
});

test('staging parity uses the real deployment analytics functions and rejects any other differences',t=>{
  const {root,routes,files}=fixture(t);
  const staged=fs.mkdtempSync(path.join(os.tmpdir(),'ccg-route-staged-'));
  t.after(()=>fs.rmSync(staged,{recursive:true,force:true}));
  fs.cpSync(root,staged,{recursive:true});
  const {evaluateHtml,ensureMetricsRuntime}=require('../ensure-goatcounter-coverage.js');
  for(const r of routes){
    const file=path.join(staged,'play',r.slug,'index.html');
    const raw=fs.readFileSync(file,'utf8');
    const route='/play/'+r.slug+'/';
    const deployed=ensureMetricsRuntime(evaluateHtml(raw,route).html,route);
    assert.equal(deployed,files.get(r.shortUrl)[0].toString());
    assert.ok(deployed.includes('data-goatcounter-settings=\'{"path":"'+route+'"}\''));
    assert.ok(deployed.includes('/js/ccg-visitor-metrics.js'));
    fs.writeFileSync(file,deployed);
  }
  assert.equal(verifyStagedRoutes(root,staged),routes.length);
  const file=path.join(staged,'play','exile','index.html');
  const original=fs.readFileSync(file,'utf8');
  fs.writeFileSync(file,original.replace('game=exile','game=other'));
  assert.throws(()=>verifyStagedRoutes(root,staged),/Staged route differs/);
  fs.writeFileSync(file,original+'<script>unexpected()</script>');
  assert.throws(()=>verifyStagedRoutes(root,staged),/Staged route differs/);
  fs.writeFileSync(file,original);
  fs.writeFileSync(path.join(staged,'play-links.json'),'{}');
  assert.throws(()=>verifyStagedRoutes(root,staged),/Staged manifest differs/);
});
test('live qualification rejects raw unstaged HTML, wrong analytics paths and unexpected scripts',async t=>{
  const {root,routes,files}=fixture(t);
  const target=routes[0];
  const expected=files.get(target.shortUrl)[0].toString();
  for(const wrong of [html(target.target,target.fallback),
    expected.replace('"/play/exile/"','"/play/other/"'),
    expected+'<script>unexpected()</script>']){
    const r=await verifyRelease(root,commit,async url=>url===target.shortUrl?
      response(url,wrong,'text/html'):response(url,...files.get(url)));
    assert.equal(r.status,'fail');
    assert.equal(r.routes[0].status,'fail');
  }
});
