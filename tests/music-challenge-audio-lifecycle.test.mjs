import {test} from 'node:test';
import assert from 'node:assert/strict';

// A suspended tab can delay the UI timer while WebAudio resumes asynchronously.
// Use the actual controller and engine, not a second implementation of the game.
test('a delayed audio resume cannot start a cue after the round deadline',async()=>{
  const names=['start','replay','hint','next','answers','samples','status','round','score','time','timer','availability','practice','mode-game','mode-composer','mode-year'];
  class Element{
    constructor(){this.children=[];this.dataset={};this.textContent='';this.disabled=false;this.hidden=false;}
    replaceChildren(...items){this.children=items;}
  }
  const elements=Object.fromEntries(names.map(name=>[name,new Element()]));
  for(const mode of ['game','composer','year'])elements['mode-'+mode].value=mode;
  elements['mode-game'].checked=true;
  const events=new Map(),descriptors=new Map();
  let clock=0,starts=0,resolveResume;
  class DelayedAudio{
    constructor(){this.currentTime=0;this.destination={};}
    resume(){return new Promise(resolve=>{resolveResume=resolve;});}
    createOscillator(){return {frequency:{},connect:gain=>gain,start(){starts++;},stop(){},disconnect(){}};}
    createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(){},disconnect(){}};}
    close(){return Promise.resolve();}
  }
  for(const [key,value] of Object.entries({document:{getElementById:name=>elements[name],createElement:()=>new Element()},location:new URL('http://127.0.0.1:8765/music-challenge/'),window:{addEventListener:(name,fn)=>events.set(name,fn)},performance:{now:()=>clock},AudioContext:DelayedAudio,setInterval:()=>1,clearInterval:()=>{},fetch:()=>{throw Error('No network allowed');}})){
    descriptors.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
    Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
  }
  try{
    await import('../music-challenge/practice.mjs?delayed-audio-test');
    elements.start.onclick();
    assert.equal(elements.round.textContent,'Round 1 / 5');
    assert.equal(typeof resolveResume,'function');
    // No interval callback: the stalled UI still thinks the round is active.
    clock=15001;
    resolveResume();
    await Promise.resolve();
    assert.equal(starts,0,'expired round must not start oscillators');
    assert.match(elements.status.textContent,/Time up\./);
    assert.equal(elements.score.textContent,'Score 0');
    assert.equal(elements.next.disabled,false);
    assert.equal(elements.replay.disabled,true);
    // The next, fresh round still supports sound; a stale callback must not disable it.
    elements.next.onclick();
    resolveResume();
    await Promise.resolve();
    assert.ok(starts>0);
    assert.equal(elements.round.textContent,'Round 2 / 5');
    assert.equal(elements.replay.disabled,false);
    // Round 2 expires at 30001. A replay with just 50ms left cannot fit even one pulse.
    const beforeLateReplay=starts;
    clock=29951;
    elements.replay.onclick();
    resolveResume();
    await Promise.resolve();
    assert.equal(starts,beforeLateReplay,'a full cue must fit inside the remaining round time');
    assert.match(elements.status.textContent,/Not enough time for the full signal/);
    elements.hint.onclick();
    assert.match(elements.status.textContent,/Text cue:/);
    clock=30002;
    elements.hint.onclick();
    assert.match(elements.status.textContent,/Time up\./);
    assert.equal(elements.score.textContent,'Score 0');
    elements.next.onclick();
    resolveResume();
    await Promise.resolve();
    assert.ok(starts>beforeLateReplay,'fresh round audio still works after late replay');
    assert.equal(elements.round.textContent,'Round 3 / 5');
  }finally{
    events.get('pagehide')?.();
    for(const [key,descriptor] of descriptors){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});
