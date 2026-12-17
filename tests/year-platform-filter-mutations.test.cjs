const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname,'..');
const script = fs.readFileSync(path.join(root,'js/year-platform-archives.js'),'utf8');
const generator = fs.readFileSync(path.join(root,'scripts/generate-year-platform-pages.js'),'utf8');

function fixture(records, initial = {}) {
  const events = {};
  let writes = 0, reads = 0, countWrites = 0, emptyWrites = 0;
  const cards = records.map(r => {
    let hidden = !!r.hidden;
    return {
      get hidden() { return hidden; },
      set hidden(v) { writes++; hidden = v; },
      getAttribute(k) { reads++; return r[k] ?? null; }
    };
  });
  const control = (value, name) => ({value, addEventListener(event, callback){events[name+':'+event]=callback;}});
  const search = control(initial.search || '', 'search');
  const year = control(initial.year || 'all', 'year');
  const buttons = ['all','c64','amiga'].map(system => ({
    value:system, pressed:system==='all', classList:{toggle(){}},
    getAttribute(){return system;},
    setAttribute(k,v){if(k==='aria-pressed')this.pressed=v==='true';},
    addEventListener(event,callback){events[system+':'+event]=callback;}
  }));
  let count = String(records.length), emptyHidden = true;
  const counter = {get textContent(){return count;},set textContent(v){countWrites++;count=v;}};
  const empty = {get hidden(){return emptyHidden;},set hidden(v){emptyWrites++;emptyHidden=v;}};
  const document = {
    readyState:'complete',
    querySelectorAll(s){return s==='[data-archive-game]' ? cards : buttons;},
    querySelector(s){return {'[data-archive-search]':search,'[data-archive-year]':year,'[data-archive-visible-count]':counter,'[data-archive-empty]':empty}[s] || null;}
  };
  vm.runInNewContext(script,{document});
  return {cards,buttons,search,year,events,snapshot:()=>({writes,reads,countWrites,emptyWrites,count,emptyHidden}),visible:()=>cards.map(c=>!c.hidden)};
}
const rec = (title,system,year) => ({'data-game-title':title,'data-game-system':system,'data-game-year':year});
test('authoritative generator and public runtime are identical',()=>{
  assert.ok(generator.includes('return `'+script+'`;'));
});
test('564 initially visible cards produce zero redundant DOM writes; repeated filters reuse metadata',()=>{
  const f=fixture(Array.from({length:564},(_,i)=>rec('game '+i,'c64','1986')));
  assert.deepEqual(f.snapshot(),{writes:0,reads:1692,countWrites:0,emptyWrites:0,count:'564',emptyHidden:true});
  f.events['search:input']();
  assert.equal(f.snapshot().writes,0);
  assert.equal(f.snapshot().reads,1692);
  f.search.value='no match'; f.events['search:input']();
  assert.equal(f.snapshot().writes,564); assert.equal(f.snapshot().count,'0');
  assert.equal(f.snapshot().emptyHidden,false);
  f.events['search:input']();
  assert.equal(f.snapshot().writes,564); assert.equal(f.snapshot().countWrites,1);
  assert.equal(f.snapshot().emptyWrites,1);
  f.search.value='';f.events['search:input']();
  assert.equal(f.snapshot().writes,1128);assert.equal(f.snapshot().count,'564');
  assert.equal(f.snapshot().emptyHidden,true);
});
test('title, system and year combine; only changed cards are written; clearing restores all links',()=>{
  const f=fixture([rec('alien breed','amiga','1991'),rec('aliens','c64','1986'),rec('other','c64','1986')]);
  f.search.value=' ALIEN ';f.events['search:input']();assert.deepEqual(f.visible(),[true,true,false]);
  assert.equal(f.snapshot().writes,1);
  f.events['c64:click']();assert.deepEqual(f.visible(),[false,true,false]);assert.equal(f.snapshot().writes,2);
  assert.deepEqual(f.buttons.map(b=>b.pressed),[false,true,false]);
  f.year.value='1991';f.events['year:change']();assert.deepEqual(f.visible(),[false,false,false]);
  assert.equal(f.snapshot().count,'0');assert.equal(f.snapshot().emptyHidden,false);
  f.events['all:click']();assert.deepEqual(f.visible(),[true,false,false]);
  f.year.value='all';f.events['year:change']();f.search.value='';f.events['search:input']();
  assert.deepEqual(f.visible(),[true,true,true]);assert.equal(f.snapshot().count,'3');
  assert.equal(f.snapshot().reads,9);
});
test('browser-restored search and year still apply on startup',()=>{
  const f=fixture([rec('a','c64','1986'),rec('b','amiga','1991')],{search:'b',year:'1991'});
  assert.deepEqual(f.visible(),[false,true]);assert.equal(f.snapshot().count,'1');
});
