import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {posix} from 'node:path';
import {runInNewContext} from 'node:vm';

const root = new URL('../',import.meta.url);
const arenaRevision = '?ccg_rev=20261230_arena_guest_v1';
const appRevision = '?ccg_rev=20261231_sid_timing_v2';
const controlsRevision = '?ccg_rev=20261230_game_actions_v5';
const revisionFor = path => path === 'js/ccg-c64/game-actions.js' ? controlsRevision : /^js\/ccg-c64\/(?:app|coi-bootstrap|core\/sid\/sid-worklet)\.js$/.test(path) ? appRevision : arenaRevision;
const entry = 'emulator/c64/index.html';
const source = new Map();
const targets = new Set();
const routes = [
 [entry,'/js/ccg-c64/coi-bootstrap.js'],
 ['coi-bootstrap.js','/js/ccg-c64/app.js'],
 ['app.js','./game-actions.js','/js/ccg-c64/core/sid/sid-worklet.js','./arena-preview.js','./arena/games/dropzone/preview.mjs','./arena/view/future-cabinet.mjs','./arena/view/future-cabinet.mjs'],
 ['arena-preview.js','./arena/client/arena-top5-host.mjs','./arena/view/arena-entry-panel.mjs','./arena/client/arena-participation.mjs'],
 ['arena/games/dropzone/preview.mjs','../../client/arena-top5-dropzone-host.mjs','../../view/arena-entry-panel.mjs','../../client/arena-participation.mjs','../../client/arena-supabase-transport.mjs'],
 ['arena/view/future-cabinet.mjs','../client/arena-supabase-transport.mjs','../games/aztec-challenge/ranked-cabinet.mjs','../games/paradroid/ranked-cabinet.mjs'],
 ['arena/games/paradroid/ranked-cabinet.mjs','../../client/arena-participation.mjs','../../view/arena-entry-panel.mjs'],
 ...['paradroid','aztec-challenge'].flatMap(game=>[
  ['arena/games/'+game+'/ranked-cabinet.mjs','./native-ranked-controller.mjs'],
  ['arena/games/'+game+'/native-ranked-controller.mjs','../../client/arena-observed-host.mjs']
 ]),
 ['arena/games/aztec-challenge/ranked-cabinet.mjs','../../client/arena-participation.mjs','../../client/arena-supabase-transport.mjs','../../view/arena-entry-panel.mjs'],
 ['arena/view/arena-entry-panel.mjs','../client/arena-supabase-transport.mjs'],
 ['arena/client/arena-participation.mjs','./arena-supabase-transport.mjs'],
 ...['arena-top5-host','arena-top5-dropzone-host','arena-observed-host'].map(name=>['arena/client/'+name+'.mjs','./arena-supabase-transport.mjs','./arena-supabase-ranked-run.mjs','./arena-board-reader.mjs'])
];
for(const [file,...paths] of routes){
 const parent=file===entry?entry:'js/ccg-c64/'+file;
 source.set(parent,readFileSync(new URL(parent,root),'utf8'));
 for(const path of new Set(paths)){
  const target=path.startsWith('/')?path.slice(1):posix.join(posix.dirname(parent),path);
  targets.add(target);
  test(parent+' loads '+target+' at '+revisionFor(target),()=>{
   const refs=Array.from(source.get(parent).matchAll(/["']([^"'?\s]+\.m?js)(\?[^"']*)?["']/g))
    .filter(m=>m[1]===path).map(m=>m[2]);
   assert.deepEqual(refs,paths.filter(p=>p===path).map(()=>revisionFor(target)));
   assert.ok(readFileSync(new URL(target,root)).length);
  });
 }
}

test('alternate paths cannot load a second revision of an Arena result module',()=>{
 const site = 'https://arena.invalid/';
 for(const [parent,body] of source){
  for(const [,path,query] of body.matchAll(/["'`]([^"'`?#\s]+\.m?js)([?#][^"'`]*)?["'`]/g)){
   const target=new URL(path,new URL(parent,site));
   if(!target.href.startsWith(site)||!targets.has(target.pathname.slice(1))) continue;
   assert.equal(query,revisionFor(target.pathname.slice(1)),parent+' loads '+path);
  }
 }
});

test('Arena upgrade discards cabinet-era code before the first replay',async()=>{
 const origin='https://arena.invalid';
 const worker=readFileSync(new URL('service-worker.js',root),'utf8');
 const cabinetRelease='2026-12-29-public-code-v373';
 const previous='2026-12-31-public-code-v385';
 const current=worker.match(/const CODE_CACHE_VERSION = "([^"]+)"/)[1];
 const base=worker.match(/const CACHE_VERSION = "([^"]+)"/)[1];
 // A different but older revision also evicts the current caches. Reject
 // that downgrade before measuring the first load and subsequent replay.
 const revision=v=>Number(/-public-code-v(\d+)$/.exec(v)?.[1]);
 assert.ok(revision(current)>revision(previous),'Arena must advance past '+previous);
 const cacheNames=v=>['ccg-shell-'+base+'-'+v,'ccg-pages-'+base+'-'+v,'ccg-code-'+v];
 const old=[...cacheNames(cabinetRelease),...cacheNames('2026-12-29-public-code-v374'),...cacheNames('2026-12-29-public-code-v377'),...cacheNames('2026-12-29-public-code-v378'),...cacheNames('2026-12-30-public-code-v379'),...cacheNames('2026-12-30-public-code-v380'),...cacheNames('2026-12-30-public-code-v381'),...cacheNames('2026-12-30-public-code-v382'),...cacheNames('2026-12-31-public-code-v383'),...cacheNames('2026-12-31-public-code-v384'),...cacheNames(previous)],
  keep=['ccg-assets-'+base,'ccg-public-data-'+base,'unrelated'];
 const stores=new Map([...old,...keep].map(key=>[key,new Map()]));
 const modules=new Map();
 for(const path of targets){
  if(path.includes('/aztec-challenge/'))continue;
  modules.set(origin+'/'+path+revisionFor(path),readFileSync(new URL(path,root),'utf8'));
 }
 const cabinet='js/ccg-c64/artwork/cabinet-scores.mjs';
 modules.set(origin+'/'+cabinet,readFileSync(new URL(cabinet,root),'utf8'));
 // The old worker might have seen the new URL in an already-open tab.
 for(const url of modules.keys())for(const name of old)stores.get(name).set(url,{body:'old'});
 const handlers={},requests=[];
 let claimed=false;
 runInNewContext(worker,{
  URL,Request,Response,
  self:{location:{origin},registration:{},clients:{claim(){claimed=true;}},
   addEventListener(name,fn){handlers[name]=fn;}},
  caches:{keys:async()=>[...stores.keys()],delete:async name=>stores.delete(name),
   async open(name){
    if(!stores.has(name))stores.set(name,new Map());
    const cache=stores.get(name);
    return {
     async match(request,options){
      if(!options?.ignoreSearch)return cache.get(request.url);
      for(const [key,value] of cache)if(key.split('?')[0]===request.url.split('?')[0])return value;
     },
     put:async(request,response)=>cache.set(request.url,response)
    };
   }},
  fetch:async(request,options)=>{
   requests.push([request.url,options?.cache]);
   return {ok:true,type:'basic',headers:new Headers(),body:modules.get(request.url),clone(){return this;}};
  }
 });
 let activation;
 handlers.activate({waitUntil(promise){activation=promise;}});
 await activation;
 assert(claimed);
 for(const name of old)assert(!stores.has(name),'stale cache survived activation: '+name);
 for(const name of keep)assert(stores.has(name),name);
 // A tab from v373, v374 or v377–382 can still request the old revision after clients.claim().
 // A new tab must never read those responses under the replay URLs.
 const mixed=new Map();
 for(const url of modules.keys()){
  const pin=revisionFor(new URL(url).pathname.slice(1));
  if(!url.endsWith(pin))continue;
  if(pin===appRevision)mixed.set(url.replace(pin,'?ccg_rev=20261230_sid_timing_v1'),{body:'pre-resync timing tab'});
  if(url.includes('/core/sid/sid-worklet.js?')){
   mixed.set(url.replace(pin,'?ccg_rev=20261127_ios_sid_message_candidate_v4'),{body:'old SID worklet'});
   continue;
  }
  if(pin===appRevision)mixed.set(url.replace(pin,arenaRevision),{body:'pre-SID-fix tab'});
  if(pin===controlsRevision){
   mixed.set(url.replace(pin,arenaRevision),{body:'pre-controls tab'});
   for(let version=1;version<=4;version++)mixed.set(url.replace(pin,'?ccg_rev=20261230_game_actions_v'+version),{body:'previous controls'});
  }
  const bootstrap=/\/(?:coi-bootstrap|app)\.js$/.test(new URL(url).pathname);
  // An older touch-controls tab can repopulate these URLs after activation.
  if(bootstrap){
   for(let version=1;version<=5;version++){
    const oldPin='?ccg_rev=20261230_game_actions_v'+version;
    assert.notEqual(pin,oldPin,'the SID host must not reuse a controls revision');
    mixed.set(url.replace(pin,oldPin),{body:'controls tab '+version});
   }
  }
  const prior=bootstrap?'?ccg_rev=20261228_cabinet_scores_v1':'?ccg_rev=20261228_arena_refresh_v1';
  mixed.set(url.replace(pin,'?ccg_rev=20261229_community_arena_v1'),{body:'pre-invitation tab'});
  mixed.set(url.replace(pin,prior),{body:'previous tab'});
  mixed.set(url.replace(pin,'?ccg_rev=20261228_arena_replay_v1'),{body:'pre-community tab'});
 }
 stores.set('ccg-code-'+current,mixed);
 function get(request){
  let result;
  handlers.fetch({request,respondWith(promise){result=promise;}});
  return result;
 }
 for(const [url,body] of modules){
  const request=new Request(url);
  assert.equal((await get(request)).body===body,true,'stale first response for '+url);
  assert.equal(stores.get('ccg-code-'+current)?.get(url)?.body===body,true,'missing cache entry for '+url);
  assert.equal((await get(request)).body===body,true,'stale replay for '+url);
  assert.equal(get(new Request(url,{headers:{authorization:'fixture'}})),undefined);
  assert.equal(get(new Request(url,{cache:'no-store'})),undefined);
  assert.equal(get(new Request(url,{method:'POST'})),undefined);
  const sensitive=new URL(url);sensitive.searchParams.set('session','fixture');
  assert.equal(get(new Request(sensitive)),undefined);
 }
 assert.deepEqual(requests,[...modules.keys()].map(url=>[url,'reload']));
});
