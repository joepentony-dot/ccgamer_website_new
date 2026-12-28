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
function fixture(){
  let modal='';
  const storage=new Map();
  const context=vm.createContext({
    document:{getElementById:id=>id==='story-data'?{textContent:narrative}:null,addEventListener(){},createElement:()=>({addEventListener(){},querySelector(){return null;}}),body:{appendChild(node){modal=node.innerHTML;}}},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
  });
  const body=src.replace(/render\(st\.steps\?'story':'cover'\);\s*$/,'');
  vm.runInContext(body+'\nrender=()=>{};globalThis.probe={renderCover,currentPage,go,back,modal,story:STORY,findEnding:k=>discovered.push(k),state:()=>st};',context);
  return {...context.probe,getModal:()=>modal,storage};
}
test('ledger matches every existing story and all 26 endings',()=>{
  assert.equal(ledger.scenes.length,130);
  assert.deepEqual(ledger.scenes.map(s=>s.id),Object.keys(story));
  assert.equal(ledger.scenes.filter(s=>s.ending).length,26);
  for(const x of ledger.scenes){assert.equal(x.title,story[x.id].title);assert.equal(x.ending,story[x.id].grade??null);assert.equal(x.status,'queued');}
});
test('cover uses responsive local artwork and retains inline fallback and credits',()=>{
  const p=fixture(), cover=p.renderCover();
  assert.match(cover,/class="cover-visual illustrated-cover"/);
  assert.match(cover,/src="\/resources\/images\/adventure\/cover.webp"/);
  assert.match(cover,/cover-480.webp 480w/);
  assert.match(cover,/width="960" height="1200"/);
  assert.match(cover,/fetchpriority="high"/);
  assert.match(cover,/onerror="this.hidden=true"/);
  assert.match(cover,/<svg class="art-svg"/);
  assert.match(cover,/data-action="credits"/);
  assert.match(cover,/data-action="open"/);
  for(const path of [ledger.cover.path,ledger.cover.small]){
    const buf=readFileSync(new URL(path,root));assert.equal(buf.toString('ascii',0,4),'RIFF');assert.equal(buf.toString('ascii',8,12),'WEBP');assert.ok(buf.length<=200000);
  }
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
  for(const [k,s] of Object.entries(story))if(s.grade)assert.ok(!content.includes(s.title));
  const found=ledger.scenes.find(s=>s.ending);p.findEnding(found.id);p.modal('journal');content=p.getModal();
  assert.equal((content.match(/data-ending-grade="locked"/g)||[]).length,25);assert.ok(content.includes('data-ending-grade="'+found.ending+'"'));
});
