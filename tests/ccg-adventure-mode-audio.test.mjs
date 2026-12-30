import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const engine=read('js/ccg-mode-engine.js');
const book=read('choose-your-own-adventure/index.html');
const flag=book.match(/<html\b[^>]*data-ccg-mobile-mode-audio="([^"]+)"/)?.[1];

function start({width=390,page='',optIn=flag,saved='c64'}={}){
  const audio=[],timers=new Map(),handlers={};
  class Element {
    constructor(){this.attrs=new Map();this.classList={add(){},remove(){}};this.dataset={};}
    getAttribute(name){return this.attrs.get(name)??null;}
    setAttribute(name,value){this.attrs.set(name,value);}
    appendChild(){}
    closest(selector){return selector==='[data-ccg-mode-toggle]'?this:null;}
    addEventListener(){}
  }
  const root=new Element(),button=new Element();
  root.setAttribute('data-ccg-page',page);
  if(optIn)root.setAttribute('data-ccg-mobile-mode-audio',optIn);
  const document={
    documentElement:root,body:new Element(),readyState:'interactive',
    getElementById:()=>null,querySelector:()=>new Element(),
    querySelectorAll:selector=>selector==='[data-ccg-mode-toggle]'?[button]:[],
    addEventListener:(key,listener)=>handlers[key]=listener
  };
  const window={
    location:{pathname:'/choose-your-own-adventure/'},
    matchMedia:q=>({matches:q==='(max-width: 768px)'&&width<=768}),
    Audio:class{
      constructor(src){this.src=src;this.plays=0;audio.push(this);}
      load(){}
      pause(){}
      play(){this.plays++;return new Promise(resolve=>{this.ready=resolve;});}
    },
    dispatchEvent(){},
    setTimeout(fn,ms){timers.set(ms,fn);return ms;},
    clearTimeout(ms){timers.delete(ms);}
  };
  const localStorage={getItem:key=>key==='ccg-mode'?saved:null,setItem(){}};
  vm.runInNewContext(engine,{window,document,navigator:{},localStorage,Element,CustomEvent:class{}});
  return {audio,timers,button,click:()=>handlers.click({target:button,preventDefault(){},stopImmediatePropagation(){}})};
}

test('the mobile adventure waits for a mode change and reuses each cue',async()=>{
  assert.equal(flag,'on-demand');
  for(const saved of ['c64','amiga']){
    const {audio,click,button,timers}=start({saved});
    assert.equal(audio.length,0);
    const first=saved==='c64'?'amiga':'c64';
    click();
    assert.equal(button.dataset.ccgActiveMode,first);
    assert.equal(audio.length,1);
    assert.match(audio[0].src,first==='amiga'?/lemmings-lets-go/:/c64_speech_stayawhile/);
    assert.equal(audio[0].plays,1);
    click();
    assert.equal(audio.length,2);
    assert.notEqual(audio[0].src,audio[1].src);
    assert.equal(audio[1].plays,1);
    assert.equal(timers.has(1350),false);
    audio[0].ready();
    await Promise.resolve();
    assert.equal(timers.has(1350),false,'stale cue must not stop the new sound');
    audio[1].ready();
    await Promise.resolve();
    assert.equal(timers.has(1350),saved==='c64','C64 timer starts only after playback begins');
    click();
    assert.equal(audio.length,2);
    assert.equal(audio[0].plays,2);
  }
});

test('existing mobile game behaviour, desktop warm-up and unmarked pages stay intact',()=>{
  assert.equal(start({width:768}).audio.length,0);
  assert.equal(start({width:769}).audio.length,2);
  assert.equal(start({optIn:null,page:'single-game'}).audio.length,0);
  assert.equal(start({optIn:null,page:'single-game',width:1440}).audio.length,2);
  assert.equal(start({optIn:null}).audio.length,2);
  assert.equal(start({optIn:'off'}).audio.length,2);
});
