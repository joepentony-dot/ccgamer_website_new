import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

// Exercise the production page-alignment implementation without depending
// on a browser's automatic scroll restoration or a live website session.
const source=readFileSync(
  new URL('../js/ccg-choose-your-own-adventure.js',import.meta.url),'utf8');
const start=source.indexOf('let readingPositionGeneration=');
const end=source.indexOf("\nfunction render(mode='story')",start);
assert.ok(start>=0&&end>start,'Expected production alignment routine');
const routine=source.slice(start,end);

function harness({mobile=true,pinned=false}={}){
  const callbacks=[],scrolls=[],root={style:Object.freeze({scrollBehavior:'smooth'})};
  const header={
    getBoundingClientRect:()=>({top:0,height:56})
  };
  const targets={
    '.story-page':{isConnected:true,absoluteTop:900},
    '#gamebook':{isConnected:true,absoluteTop:860},
    '.cover':{isConnected:true,absoluteTop:100}
  };
  const win={
    scrollY:1500,
    matchMedia:()=>({matches:mobile}),
    scrollTo({left,top,behavior}){
      assert.equal(behavior,'instant');
      assert.equal(left,0);
      scrolls.push(top);
      this.scrollY=top;
    }
  };
  const doc={
    documentElement:root,
    querySelector(selector){
      return selector==='[data-ccg-header]'?header:targets[selector]||null;
    }
  };
  for(const t of Object.values(targets)){
    t.getBoundingClientRect=()=>({top:t.absoluteTop-win.scrollY});
  }
  const context={window:win,document:doc,
    getComputedStyle:()=>({position:pinned?'sticky':'static'}),
    requestAnimationFrame:callback=>{callbacks.push(callback);}
  };
  runInNewContext(routine,context);
  const pump=()=>{
    const length=callbacks.length;
    for(let n=0;n<length;n++)callbacks.shift()();
  };
  return {context,root,targets,win,scrolls,pump,callbacks};
}

test('mobile choice places the story opening below a pinned header',()=>{
  const h=harness({mobile:true,pinned:true});
  runInNewContext("positionPageForReading('story')",h.context);
  assert.equal(h.win.scrollY,832); // 900 - (56 + 12)
  assert.equal(h.root.style.scrollBehavior,'smooth');
  h.pump();
  h.targets['.story-page'].absoluteTop=920; // viewport/layout adjustment
  h.pump();
  assert.equal(h.win.scrollY,852);
  assert.equal(h.root.style.scrollBehavior,'smooth');
});

test('Back accounts for phone browser controls changing the visible top without overriding zoom',()=>{
  const h=harness();
  h.win.visualViewport={scale:1,offsetTop:20};
  runInNewContext("positionPageForReading('story')",h.context);
  assert.equal(h.win.scrollY,868);
  h.win.visualViewport.offsetTop=0;
  h.pump();h.pump();
  assert.equal(h.win.scrollY,888);
  h.win.visualViewport={scale:2,offsetTop:130};
  runInNewContext("positionPageForReading('story')",h.context);
  h.pump();h.pump();
  assert.equal(h.win.scrollY,888);
});
test('rapid page turns ignore stale callbacks without changing document scroll behaviour',()=>{
  const h=harness();
  runInNewContext("positionPageForReading('story')",h.context);
  h.targets['.story-page'].isConnected=false;
  const next={isConnected:true,absoluteTop:1120};
  next.getBoundingClientRect=()=>({top:next.absoluteTop-h.win.scrollY});
  h.targets['.story-page']=next;
  runInNewContext("positionPageForReading('story')",h.context);
  assert.equal(h.root.style.scrollBehavior,'smooth');
  h.pump(); // stale page callback is ignored, latest schedules final alignment
  h.pump(); // latest alone may align
  assert.equal(h.root.style.scrollBehavior,'smooth');
  assert.equal(h.win.scrollY,1108); // 1120 - 12, no header overlap
});

test('desktop story opens at spread top; cover opens at its own top',()=>{
  const h=harness({mobile:false});
  runInNewContext("positionPageForReading('story')",h.context);
  assert.equal(h.win.scrollY,848);
  h.pump();h.pump();
  runInNewContext("positionPageForReading('cover')",h.context);
  assert.equal(h.win.scrollY,88);
  h.pump();h.pump();
  assert.equal(h.root.style.scrollBehavior,'smooth');
});

test('without ResizeObserver the cover aligns on the next frame, then stops',()=>{
  const h=harness();
  let reads=0;
  const cover=h.targets['.cover'];
  const measure=cover.getBoundingClientRect;
  cover.getBoundingClientRect=()=>{reads++;return measure();};
  runInNewContext("positionPageForReading('cover',true)",h.context);
  assert.equal(reads,0);
  cover.absoluteTop=140;
  h.pump();
  assert.equal(h.win.scrollY,128);
  h.pump();
  assert.equal(reads,2);
  assert.deepEqual(h.scrolls,[128]);
  assert.equal(h.callbacks.length,0);
});

test('opening the book before the first frame cancels the pending cover scroll',()=>{
  const h=harness();
  runInNewContext("positionPageForReading('cover',true);positionPageForReading('story')",h.context);
  h.pump();h.pump();
  assert.deepEqual(h.scrolls,[888]);
});

function observeCover(h){
  let observer;
  h.context.ResizeObserver=class{
    constructor(notify){this.notify=notify;observer=this;}
    observe(target){assert.equal(target,h.targets['.cover']);this.active=true;}
    disconnect(){this.active=false;}
  };
  runInNewContext("positionPageForReading('cover',true)",h.context);
  return observer;
}

test('first portrait uses the layout notification, then corrects once for a moved header',()=>{
  const h=harness();
  const observer=observeCover(h);
  h.pump();
  assert.deepEqual(h.scrolls,[]);
  assert.ok(observer.active);
  observer.notify();
  assert.equal(observer.active,false);
  assert.deepEqual(h.scrolls,[88]);
  h.targets['.cover'].absoluteTop=128;
  h.pump();
  assert.deepEqual(h.scrolls,[88,116]);
  assert.equal(h.callbacks.length,0);
});

test('a missed layout notification cannot leave the observer attached or the cover unaligned',()=>{
  const h=harness();
  const observer=observeCover(h);
  h.pump();h.pump();
  assert.equal(observer.active,false);
  assert.deepEqual(h.scrolls,[88]);
});

test('a late observer delivery cannot pull readers away from the first story page',()=>{
  const h=harness();
  const observer=observeCover(h);
  runInNewContext("positionPageForReading('story')",h.context);
  observer.notify();
  h.pump();h.pump();
  assert.equal(observer.active,false);
  assert.deepEqual(h.scrolls,[888]);
});
