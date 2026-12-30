import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const html=read('choose-your-own-adventure/index.html');
const narrative=html.match(/id="story-data">([\s\S]*?)<\/script>/)[1];
const story=JSON.parse(narrative);
const ledger=JSON.parse(read('docs/ai-work/adventure-illustrated-scene-ledger.json'));
const src=read('js/ccg-choose-your-own-adventure.js');
function fixture(art=null,saved=[]){
  let modal='';
  const storage=new Map(saved);
  const context=vm.createContext({
    document:{getElementById:id=>id==='story-data'?{textContent:narrative}:null,addEventListener(){},createElement:()=>({addEventListener(){},setAttribute(){},querySelector(){return null;}}),body:{appendChild(node){modal=node.innerHTML;}}},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
  });
  let body=src.replace(/render\(st\.steps\?'story':'cover'\);\s*$/,'');
  if(art!==null){
    const registry=/const SCENE_ART=Object\.freeze\(\{[\s\S]*?\}\);/;
    assert.match(body,registry);
    body=body.replace(registry,()=> 'const SCENE_ART=Object.freeze('+JSON.stringify(art)+');');
  }
  vm.runInContext(body+'\nrender=()=>{};globalThis.probe={renderCover,currentPage,go,back,modal,artSection,sceneIllustration,sceneArt:SCENE_ART,photoCard,photos:PHOTOS,story:STORY,findEnding:k=>discovered.push(k),state:()=>st};',context);
  return {...context.probe,getModal:()=>modal,storage};
}
test('ledger matches every existing story and all 26 endings',()=>{
  assert.equal(ledger.scenes.length,130);
  assert.deepEqual(ledger.scenes.map(s=>s.id),Object.keys(story));
  assert.equal(ledger.scenes.filter(s=>s.ending).length,26);
  for(const x of ledger.scenes){assert.equal(x.title,story[x.id].title);assert.equal(x.ending,story[x.id].grade??null);assert.ok(['queued','integrated'].includes(x.status));}
});
test('cover uses responsive local artwork and retains inline fallback and credits',()=>{
  const p=fixture(), cover=p.renderCover();
  assert.equal(html.match(/<template id="adventure-opening">([\s\S]*?)<\/template>/)?.[1],cover);
  assert.ok(html.indexOf('id="adventure-opening"')<html.indexOf('id="story-data"'));
  assert.match(cover,/class="cover-visual illustrated-cover"/);
  assert.match(cover,/src="\/resources\/images\/adventure\/cover.webp"/);
  assert.match(cover,/cover-480.webp 480w/);
  assert.match(cover,/width="960" height="1200"/);
  assert.match(cover,/loading="eager" fetchpriority="high"/);
  assert.ok(cover.includes('alt="'+ledger.cover.alt+'"'));
  assert.match(cover,/onload="this.hidden=false;this.parentElement.classList.add\('edition-art-ready'\)"/);
  assert.match(cover,/onerror="this.parentElement.classList.remove\('edition-art-ready'\);this.hidden=true"/);
  assert.match(cover,/<svg class="art-svg"/);
  assert.match(cover,/<button type="button" data-action="credits"/);
  for(const [attr,prop] of [['srcset','imageSrcset'],['sizes','imageSizes']]){
    const value=cover.match(new RegExp(' '+attr+'="([^"]+)"'))[1];
    assert.ok(html.includes("link."+prop+" = '"+value+"'"),attr+' preload mismatch');
  }
  assert.match(cover,/data-action="open"/);
  let total=0;
  for(const [path,w,h,max] of [[ledger.cover.path,960,1200,200000],[ledger.cover.medium,720,900,110000],[ledger.cover.small,480,600,90000]]){
    const buf=readFileSync(new URL(path,root));
    total+=buf.length;
    assert.equal(buf.toString('ascii',0,4),'RIFF');
    assert.equal(buf.toString('ascii',8,16),'WEBPVP8 ');
    assert.equal(buf.readUInt16LE(26)&0x3fff,w);
    assert.equal(buf.readUInt16LE(28)&0x3fff,h);
    assert.ok(buf.length<=max);
  }
  assert.equal(total,ledger.cover.bytes);
});
test('fresh opening starts one optional portrait decode and never waits on it',()=>{
  const boot=html.match(/<\/template>\s*<script>([\s\S]*?)<\/script>/)[1];
  const run=(saved,decode)=>{
    const nodes=[];
    const template={content:{}};
    const app={dataset:{},replaceChildren(fragment){
      assert.equal(fragment,template.content);
      nodes.push('mounted');
    },querySelector(selector){
      assert.equal(selector,'.edition-cover-art');
      return decode ? {decode(){nodes.push('decode');return decode();}} : {};
    }};
    vm.runInNewContext(boot,{
      localStorage:{getItem:key=>key===saved?'value':null},
      document:{getElementById:id=>id==='app'?app:template}
    });
    return nodes;
  };
  const blocked=()=>new Promise(()=>{});
  assert.deepEqual(run(null,blocked),['mounted','decode']);
  assert.deepEqual(run(null,()=>Promise.reject(new Error('missing portrait'))),['mounted','decode']);
  assert.deepEqual(run(null,null),['mounted']);
  for(const key of ['ccg-gamebook-c64-1983-v2','ccg-gamebook-c64-endings-v2'])
    assert.deepEqual(run(key,blocked),[]);
});
test('choices, back and saved story state remain unchanged',()=>{
  const p=fixture();assert.equal(p.state().current,'s001');
  assert.match(p.currentPage(),/data-choice="0"/);p.go(0);
  assert.equal(p.state().current,'s002');assert.equal(p.state().b,3);
  p.back();assert.equal(p.state().current,'s001');assert.equal(p.state().b,2);
  assert.ok(p.storage.has('ccg-gamebook-c64-1983-v2'));
});
test('ending gallery does not reveal titles or grades for locked endings',()=>{
  const p=fixture();p.modal('journal');let content=p.getModal();
  assert.equal((content.match(/data-ending-grade="locked"/g)||[]).length,26);
  assert.equal((content.match(/class="ending-tile" data-ending-grade="locked"/g)||[]).length,26);
  assert.doesNotMatch(content,/class="ending-tile hidden"/);
  for(const [k,s] of Object.entries(story))if(s.grade)assert.ok(!content.includes(s.title));
  const found=ledger.scenes.find(s=>s.ending);p.findEnding(found.id);p.modal('journal');content=p.getModal();
  assert.equal((content.match(/data-ending-grade="locked"/g)||[]).length,25);assert.ok(content.includes('data-ending-grade="'+found.ending+'"'));
});

test('scene artwork registry equals the integrated ledger and uses real budgeted WebPs',()=>{
  const p=fixture(), entries=ledger.scenes.filter(s=>s.status==='integrated');
  assert.deepEqual(Object.keys(p.sceneArt).sort(),entries.map(s=>s.id).sort());
  for(const entry of entries){
    assert.ok(p.sceneArt[entry.id].trim());
    assert.equal(p.sceneArt[entry.id],entry.alt);
    const markup=p.artSection(story[entry.id],entry.id);
    assert.ok(markup.includes('/adventure/scenes/'+entry.id+'.webp'));
    assert.match(markup,/loading="lazy"/);
    assert.equal(entry.plannedPath,'resources/images/adventure/scenes/'+entry.id+'.webp');
    for(const [path,max] of [[entry.plannedPath,ledger.sceneArtProfile.largeMaxBytes],[entry.plannedPath.replace(/\.webp$/,'-480.webp'),ledger.sceneArtProfile.smallMaxBytes]]){
      const buf=readFileSync(new URL(path,root));assert.equal(buf.toString('ascii',0,4),'RIFF');assert.equal(buf.toString('ascii',8,12),'WEBP');assert.ok(buf.length<=max);
    }
  }
  for(const entry of ledger.scenes.filter(s=>s.status==='queued')){
    assert.equal(p.sceneIllustration(entry.id),'');
    assert.doesNotMatch(p.artSection(story[entry.id],entry.id),/edition-scene-art/);
  }
});
test('synthetic scene registry fixture exercises responsive markup, failure fallback and safe text',()=>{
  const p=fixture({s001:'Brothers & "television" <scene>',e01:'Ending illustration'});
  const markup=p.currentPage();
  assert.match(markup,/s001-480\.webp 480w/);
  assert.match(markup,/s001\.webp 960w/);
  assert.match(markup,/width="960" height="720" loading="lazy"/);
  assert.match(markup,/Brothers &amp; &quot;television&quot; &lt;scene&gt;/);
  assert.match(markup,/classList.remove\('edition-art-ready'\);this.hidden=true/);
  assert.match(markup,/<svg class="art-svg"/);
  assert.equal(p.sceneIllustration('../cover'),'');
  p.go(0);assert.doesNotMatch(p.currentPage(),/edition-scene-art/);
  p.modal('journal');assert.doesNotMatch(p.getModal(),/e01\.webp|Ending illustration/);
});


test('missing archival photos never masquerade as different hardware',()=>{
  const p=fixture();
  for(const [key,photo] of Object.entries(p.photos)){
    const markup=p.photoCard(key);
    assert.ok(markup.includes('src="'+photo.src+'"'));
    assert.ok(markup.includes('Photograph unavailable<br>'+photo.name));
    assert.doesNotMatch(markup,/hardware-fallback/);
    assert.match(markup,/photo-loaded/);assert.match(markup,/photo-failed/);
  }
  assert.equal(p.photoCard('missing'),'');
});

test('discovered ending gallery lazily requests only its registered small illustration',()=>{
  const ends=ledger.scenes.filter(s=>s.ending);
  const p=fixture(Object.fromEntries(ends.map(s=>[s.id,'Ending illustration '+s.id])));
  p.modal('journal');assert.doesNotMatch(p.getModal(),/ending-art-thumb|\/adventure\/scenes\//);
  const first=ends[0];p.findEnding(first.id);p.modal('journal');const markup=p.getModal();
  assert.equal((markup.match(/class="ending-art-thumb"/g)||[]).length,1);
  assert.ok(markup.includes('/resources/images/adventure/scenes/'+first.id+'-480.webp'));
  assert.match(markup,/width="480" height="360" loading="lazy"/);
  assert.match(markup,/Illustration unavailable/);
  assert.match(markup,/classList.remove\('ending-art-ready'\);this.hidden=true/);
  for(const e of ends.slice(1))assert.ok(!markup.includes('/scenes/'+e.id));
  const absent=fixture({});absent.findEnding(first.id);absent.modal('journal');
  assert.doesNotMatch(absent.getModal(),/ending-art-thumb/);assert.ok(absent.getModal().includes(first.title));
  for(const key of Object.keys(p.photos))assert.match(p.photoCard(key),/loading="lazy"/);
});

test('partial artwork keeps fallback when returning to an unillustrated path',()=>{
  const p=fixture({s001:'Opening',s003:'Newsagent'});assert.match(p.currentPage(),/\/scenes\/s001\.webp/);
  p.go(1);assert.equal(p.state().current,'s003');assert.match(p.currentPage(),/\/scenes\/s003\.webp/);
  p.back();assert.match(p.currentPage(),/\/scenes\/s001\.webp/);
  p.go(0);assert.equal(p.state().current,'s002');assert.doesNotMatch(p.currentPage(),/edition-scene-art/);
});

test('each opening choice shows only its own illustration and restores the first scene on Back',()=>{
  const p=fixture();
  for(const [choice,id] of ['s002','s003','s004'].entries()){
    p.go(choice);
    assert.equal(p.state().current,id);
    assert.deepEqual([...p.currentPage().matchAll(/class="edition-scene-art" src="([^"]+)"/g)].map(m=>m[1]),['/resources/images/adventure/scenes/'+id+'.webp']);
    p.back();
    assert.equal(p.state().current,'s001');
    assert.match(p.currentPage(),/scenes\/s001\.webp/);
  }
});

test('archival photographs sit outside the new paintings without changing the fallback layout',()=>{
  const p=fixture(), legacy=fixture({});
  for(const id of ['s002','s004']){
    const current=p.artSection(story[id],id), original=legacy.artSection(story[id],id);
    assert.match(current,/<\/span><\/div><div class="art-photos">/);
    assert.match(original,/<\/span><div class="art-photos">/);
    const sources=s=>[...s.matchAll(/class="photo-img"[^>]+src="([^"]+)"/g)].map(m=>m[1]);
    assert.ok(sources(current).length);
    assert.deepEqual(sources(current),sources(original));
  }
});

test('the shop and teasing choices retain separate illustrations, photographs and saved progress',()=>{
  const p=fixture();
  p.go(0);
  assert.equal(p.state().current,'s002');
  const before=JSON.stringify(p.state());
  for(const [choice,id] of ['s005','s006'].entries()){
    p.go(choice);
    const page=p.currentPage();
    assert.equal(JSON.parse(p.storage.get('ccg-gamebook-c64-1983-v2')).current,id);
    assert.deepEqual([...page.matchAll(/class="edition-scene-art" src="([^"]+)"/g)].map(m=>m[1]),['/resources/images/adventure/scenes/'+id+'.webp']);
    assert.ok(page.includes('/scenes/'+id+'-480.webp 480w'));
    if(id==='s005'){
      const art=p.artSection(story[id],id);
      for(const key of ['c64','spectrum'])assert.ok(art.includes(p.photos[key].src));
    }
    p.back();
    assert.equal(JSON.stringify(p.state()),before);
    assert.match(p.currentPage(),/scenes\/s002\.webp/);
  }
});

test('every page in The First Spark has its own painting, with accurate byte counts',()=>{
  const chapter=ledger.scenes.filter(entry=>entry.chapter==='01 · THE FIRST SPARK');
  assert.equal(chapter.length,11);
  for(const entry of chapter)assert.equal(entry.status,'integrated',entry.id);
  const variants=new Set();
  for(const entry of ledger.scenes.filter(entry=>entry.status==='integrated')){
    for(const size of ['large','small']){
      const path=size==='large'?entry.plannedPath:entry.plannedPath.replace(/\.webp$/,'-480.webp');
      const data=readFileSync(new URL(path,root));
      assert.equal(data.length,entry.artBytes[size],path);
      const bytes=data.toString('base64');
      assert.ok(!variants.has(bytes),'Repeated artwork at '+path);
      variants.add(bytes);
    }
  }
});

test('classroom, demonstrations and savings show the selected scene and restore the previous page',()=>{
  const routes=[
    [[0,1,1],'s008'],[[0,0,0],'s009','c64'],[[1,1],'s010','spectrum'],
    [[0,2],'s011'],[[0,0,0,1],'s013','c64'],[[1,1,0],'s015','spectrum']
  ];
  for(const [steps,id,photo] of routes){
    const p=fixture();
    for(const choice of steps.slice(0,-1))p.go(choice);
    const before=JSON.stringify(p.state());
    p.go(steps.at(-1));
    const page=p.currentPage();
    assert.equal(p.state().current,id);
    assert.equal(JSON.parse(p.storage.get('ccg-gamebook-c64-1983-v2')).current,id);
    assert.deepEqual([...page.matchAll(/class="edition-scene-art" src="([^"]+)"/g)].map(m=>m[1]),['/resources/images/adventure/scenes/'+id+'.webp']);
    assert.ok(page.includes('/scenes/'+id+'-480.webp 480w'));
    if(photo)assert.ok(p.artSection(story[id],id).includes(p.photos[photo].src));
    p.back();
    assert.equal(JSON.stringify(p.state()),before);
  }
});

test('every illustrated page can be reached, saved, restored and revisited with Back',()=>{
  const queue=[[]],covered=new Set();
  const scheduled=new Set(['s001:2']);
  const saveKey='ccg-gamebook-c64-1983-v2';
  for(const saved of queue){
    const p=fixture(null,saved);
    if(saved.length)assert.equal(JSON.stringify(p.state()),p.storage.get(saveKey));
    const {current:id,m}=p.state();
    const scene=story[id];
    if(!covered.has(id)){
      const page=p.currentPage();
      assert.deepEqual([...page.matchAll(/class="edition-scene-art" src="([^"]+)"/g)].map(m=>m[1]),
        ['/resources/images/adventure/scenes/'+id+'.webp'],id);
      assert.ok(page.includes('/scenes/'+id+'-480.webp 480w'),id);
      assert.equal(page.match(/data-action="picture"/g)?.length,1,id);
      assert.ok(page.includes('width="960" height="720" loading="lazy"'),id);
      if(scene.grade){
        p.modal('journal');
        const thumbs=[...p.getModal().matchAll(/class="ending-art-thumb" src="([^"]+)"/g)];
        assert.deepEqual(thumbs.map(m=>m[1]),['/resources/images/adventure/scenes/'+id+'-480.webp'],id);
        assert.ok(p.getModal().includes(scene.title),id);
      }
      covered.add(id);
      if(covered.size===130)break;
    }
    if(scene.grade)continue;
    for(const [i,choice] of scene.choices.entries()){
      const before=JSON.stringify(p.state());
      const branch=fixture(null,p.storage);
      branch.go(i);
      if(JSON.stringify(branch.state())===before){
        const cost=Number((choice.effect||'').match(/m-(\d+)/)?.[1]||0);
        assert.ok(cost>m,'Unexpectedly blocked '+id+' choice '+i);
        continue;
      }
      assert.equal(branch.state().current,choice.to);
      assert.equal(branch.storage.get(saveKey),JSON.stringify(branch.state()));
      // Save each new scene and balance for reload. Only money gates choices.
      const key=choice.to+':'+branch.state().m;
      if(!scheduled.has(key)){
        scheduled.add(key);
        queue.push([...branch.storage]);
      }
      branch.back();
      assert.equal(JSON.stringify(branch.state()),before);
      assert.equal(branch.storage.get(saveKey),before);
      if(story[choice.to].grade){
        branch.modal('journal');
        assert.ok(branch.getModal().includes('/scenes/'+choice.to+'-480.webp'));
      }
    }
  }
  assert.deepEqual([...covered].sort(),Object.keys(story).sort());
  assert.ok(ledger.scenes.every(s=>s.status==='integrated'));
});
