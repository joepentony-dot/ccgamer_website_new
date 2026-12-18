import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const navCore = fs.readFileSync('js/ccg-nav-core.js', 'utf8');
const randomizer = fs.readFileSync('js/ccg-archive-pulse-randomizer.js', 'utf8');
const engagement = fs.readFileSync('js/ccg-engagement-engine.js', 'utf8');
const home = fs.readFileSync('home.html', 'utf8');
const key = 'ccgArchivePulseHistoryV3';
const games = ['one','two','three','four','five','six','seven','eight'].map(slug=>({slug,title:slug,thumbnail:'resources/images/thumbnails/all/'+slug+'.png',system:'C64',year:1986}));
const specials = ['zzap-one','zzap-two','zzap-three'].map(slug=>({slug,title:'Zzap!64 '+slug,summary:slug}));

function fixture({storage=new Map(),denied=false,offline=false,page='home'}={}) {
  const events = {}, listeners = {}, requests = [], warnings = [], emitted = [];
  const node = () => ({textContent:'',classList:{add(){},remove(){}},addEventListener(){},removeAttribute(){},complete:false});
  const card = (slug, type='games') => {
    const parts = Object.fromEntries(['.ccg-archive-pulse__name','.ccg-archive-pulse__meta','.ccg-archive-pulse__thumb','.home-discovery-feature-thumb'].map(k=>[k,node()]));
    return {href:'/'+type+'/'+slug+'/',querySelector:k=>parts[k]};
  };
  const cards=[card('ace-of-aces'),card('20-tons')], feature=card('zzap-static','retro-specials');
  const button={disabled:false,addEventListener:(k,fn)=>listeners[k]=fn}, status=node();
  const pulse={dataset:{},querySelector(selector){
    if(selector.includes('game-of-the-day'))return cards[0];
    if(selector.includes('archive-pick'))return cards[1];
    if(selector.includes('zzap-feature'))return feature;
    if(selector==='[data-ccg-pulse-shuffle]')return button;
    if(selector==='[data-ccg-pulse-status]')return status;
    return null;
  }};
  const window={addEventListener:(k,fn)=>events[k]=fn,dispatchEvent(event){emitted.push(event.type);events[event.type]?.(event);return true;}};
  const localStorage={
    getItem(k){if(denied)throw Error('denied');return storage.get(k)??null;},
    setItem(k,v){if(denied)throw Error('denied');storage.set(k,v);}
  };
  let fail=offline;
  const context={window,document:{querySelector:()=>pulse,documentElement:{getAttribute:()=>page}},
    location:{href:'https://ccg.test/home.html'},URL,Event,localStorage,crypto:{getRandomValues(v){v[0]=0;return v;}},
    fetch:async url=>{requests.push(url);if(fail&&url==='/games/games.json')throw Error('offline');return {ok:true,json:async()=>url==='/games/games.json'?games:specials};},
    console:{warn:(...args)=>warnings.push(args)}};
  vm.runInNewContext(randomizer,context);
  const settled=async()=>{for(let i=0;i<40&&button.disabled;i++)await new Promise(setImmediate);assert.equal(button.disabled,false);};
  return {cards,feature,pulse,button,window,events,listeners,requests,warnings,status,emitted,settled,online:()=>{fail=false;},
    picks:()=>cards.map(c=>c.href.split('/')[2]),featureSlug:()=>feature.href.split('/')[2]};
}

test('Archive Pulse registration follows the base engagement engine; non-home is inert', () => {
  const engagementIndex = navCore.indexOf('/js/ccg-engagement-engine.js');
  const randomizerIndex = navCore.indexOf('/js/ccg-archive-pulse-randomizer.js');
  assert.ok(engagementIndex >= 0 && randomizerIndex > engagementIndex);
  assert.match(navCore, /data-ccg-archive-pulse-randomizer-loader/);
  assert.match(engagement, /function dailyGame/);
  const f=fixture({page:'game'});
  assert.deepEqual(f.requests,[]);
  assert.equal(f.window.ccgLoadHomeCatalogue,undefined);
});

test('first visit immediately selects two distinct games and persists the pair and Zzap feature', async()=>{
  const storage=new Map(), f=fixture({storage});
  await f.settled();
  assert.equal(f.pulse.dataset.ccgEveryVisitRandomized,'true');
  assert.deepEqual(f.emitted,['ccg:home-discovery-rotated']);
  assert.deepEqual(f.picks(),['one','two']);
  assert.equal(f.featureSlug(),'zzap-one');
  assert.deepEqual(JSON.parse(storage.get(key)),{games:f.picks(),zzap:f.featureSlug()});
  assert.deepEqual(f.requests,['/games/games.json','/data/retro-specials.json']);
  assert.equal(await f.window.ccgLoadHomeCatalogue(),games);
  assert.equal(f.requests.filter(r=>r==='/games/games.json').length,1);
});

test('a new visit, shuffle and a restored page exclude the preceding games and Zzap feature', async()=>{
  const storage=new Map(), first=fixture({storage});
  await first.settled();
  const next=fixture({storage});
  await next.settled();
  assert.ok(next.picks().every(s=>!first.picks().includes(s)));
  assert.notEqual(next.featureSlug(),first.featureSlug());
  const prior=next.picks(), priorFeature=next.featureSlug();
  next.listeners.click(); await next.settled();
  assert.ok(next.picks().every(s=>!prior.includes(s)));
  assert.notEqual(next.featureSlug(),priorFeature);
  assert.equal(next.status.textContent,'Two new games selected.');
  const shuffled=next.picks(); next.events.pageshow({persisted:true});await next.settled();
  assert.ok(next.picks().every(s=>!shuffled.includes(s)));
});

test('storage denial retains in-memory non-repeat history; offline fallback can retry', async()=>{
  const denied=fixture({denied:true});await denied.settled();
  const first=denied.picks();denied.listeners.click();await denied.settled();
  assert.ok(denied.picks().every(s=>!first.includes(s)));
  const offline=fixture({offline:true});await offline.settled();
  assert.deepEqual(offline.picks(),['ace-of-aces','20-tons']);
  assert.equal(offline.pulse.dataset.ccgEveryVisitRandomized,undefined);
  assert.equal(offline.warnings.length,1);
  assert.deepEqual(offline.emitted,[]);
  offline.online();offline.listeners.click();await offline.settled();
  assert.deepEqual(offline.picks(),['one','two']);
  assert.equal(offline.requests.filter(r=>r==='/games/games.json').length,2);
});

test('real fallback artwork, canonical links and responsive card classes remain in initial HTML',()=>{
  assert.match(home,/data-ccg-static-pulse="true"/);
  assert.match(home,/href="\/games\/ace-of-aces\/" data-ccg-archive-pulse="game-of-the-day"><img class="ccg-archive-pulse__thumb"[^>]+width="460" height="215"/);
  assert.match(home,/href="\/games\/20-tons\/" data-ccg-archive-pulse="archive-pick"><img class="ccg-archive-pulse__thumb"[^>]+width="460" height="215"/);
  assert.match(home,/ccg-archive-pulse__card--has-thumb/);
  assert.match(home,/Fresh Game Pick/);
  assert.match(home,/data-ccg-pulse-shuffle/);
  assert.doesNotMatch(randomizer,/innerHTML\s*=/);
});

test('community rating follows rotation immediately and ignores late RPCs from earlier picks', async()=>{
  const community=fs.readFileSync('js/ccg-home-community.js','utf8');
  const events={}, pending=new Map(), requests=[];
  let selected={key:'ace-of-aces',title:'Ace Of Aces'}, reviewReads=0, clientReads=0;
  const node=tag=>({tagName:tag,children:[],textContent:'',className:'',append(...children){this.children.push(...children);},replaceChildren(...children){this.children=children;}});
  const mount=node('mount');
  const walk=(root,predicate)=>predicate(root)?root:root.children.map(child=>walk(child,predicate)).find(Boolean);
  const value=className=>walk(mount,n=>n.className===className)?.textContent;
  const rate=()=>walk(mount,n=>n.className==='ccg-community-btn')?.href;
  const supabase={
    rpc(name,args){
      assert.equal(name,'ccg_game_rating_summary');requests.push(args.p_game_key);
      return new Promise(resolve=>pending.set(args.p_game_key,resolve));
    },
    from(name){
      assert.equal(name,'comments');reviewReads++;
      const query={select(){return query;},eq(){return query;},not(){return query;},order(){return query;},limit(){return Promise.resolve({data:[{game_key:'reviewed-game',body:'Excellent'}]});}};
      return query;
    }
  };
  const window={ccgSupabase:{getClient:async()=>{clientReads++;return supabase;}},
    ccgLoadHomeCatalogue:async()=>[{slug:'reviewed-game',title:'Reviewed Game'}],
    addEventListener:(name,fn)=>events[name]=fn};
  const document={readyState:'complete',getElementById:()=>mount,createElement:node,querySelector(selector){
    if(selector.includes('game-of-the-day'))return {getAttribute:()=>'/games/'+selected.key+'/',querySelector:()=>({textContent:selected.title})};
    return null;
  }};
  vm.runInNewContext(community,{window,document,console:{warn(){}}});
  const settle=()=>new Promise(setImmediate);
  await settle();
  assert.deepEqual(requests,['ace-of-aces']);
  assert.equal(rate(),'/games/ace-of-aces/#ccg-community-game-title');
  selected={key:'first-rotation',title:'First Rotation'};
  events['ccg:home-discovery-rotated']();await settle();
  assert.equal(value('home-community-rating-pick__title'),'First Rotation');
  assert.equal(rate(),'/games/first-rotation/#ccg-community-game-title');
  assert.equal(value('home-community-rating-pick__score'),'Checking community score…');
  selected={key:'second-rotation',title:'Second Rotation'};
  events['ccg:home-discovery-rotated']();await settle();
  pending.get('second-rotation')({data:[{rating_count:2,average_rating:8}]});await settle();
  assert.equal(value('home-community-rating-pick__score'),'8.0/10 · 2 community votes');
  pending.get('first-rotation')({data:[{rating_count:9,average_rating:1}]});
  pending.get('ace-of-aces')({data:[{rating_count:1,average_rating:10}]});await settle();
  assert.equal(value('home-community-rating-pick__title'),'Second Rotation');
  assert.equal(rate(),'/games/second-rotation/#ccg-community-game-title');
  assert.equal(value('home-community-rating-pick__score'),'8.0/10 · 2 community votes');
  assert.equal(reviewReads,1);
  assert.equal(clientReads,1);
  assert.ok(walk(mount,n=>n.textContent==='Reviewed Game'));
  events['ccg:home-discovery-rotated']();await settle();
  assert.deepEqual(requests,['ace-of-aces','first-rotation','second-rotation']);
});
