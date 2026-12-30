import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startRehearsal} from '../scripts/music-challenge/rehearsal-server.mjs';
import {practiceAvailable,PUBLIC_PRACTICE_ENABLED} from '../music-challenge/release-config.mjs';
import {FIXTURES,createFixtureChallenge} from '../music-challenge/engine.mjs';
import * as original from '../scripts/music-challenge/engine.mjs';
test('website candidate is default-off and canonical engine is shared',()=>{
  assert.equal(PUBLIC_PRACTICE_ENABLED,false);
  for(const url of ['https://www.cheekycommodoregamer.co.uk/music-challenge/?unlock=true','https://example.com/','http://localhost/','https://127.0.0.1/'])
    assert.equal(practiceAvailable(new URL(url)),false);
  assert.equal(practiceAvailable(new URL('http://127.0.0.1:8765/music-challenge/')),true);
  assert.equal(original.createFixtureChallenge,createFixtureChallenge);
});
test('exact website candidate served by existing loopback with no cookies and no private media/API',async()=>{
  const server=await startRehearsal();
  try{
    const response=await fetch(server.origin+'/music-challenge/');
    assert.equal(response.status,200);assert.equal(response.headers.get('set-cookie'),null);
    const page=await response.text();assert.match(page,/noindex,nofollow/);assert.match(page,/id="practice" hidden/);assert.match(page,/not actual game soundtracks/);
    for(const name of ['practice.css','practice.mjs','engine.mjs','fixture-signals.mjs','release-config.mjs']){
      const r=await fetch(server.origin+'/music-challenge/'+name);assert.equal(r.status,200);assert.equal(r.headers.get('set-cookie'),null);
    }
    for(const name of ['rights-ledger.json','session-authority.mjs','rank-admission-rehearsal.mjs'])
      assert.equal((await fetch(server.origin+'/music-challenge/'+name)).status,404);
  }finally{await server.close();}
});
test('actual website controller completes five rounds and restarts without network or audio support',async()=>{
  const names=['start','replay','hint','next','answers','samples','status','round','score','time','timer','availability','practice','mode-game','mode-composer','mode-year'];
  class Element{
    constructor(){this.children=[];this.dataset={};this.textContent='';this.disabled=false;this.hidden=false;}
    append(item){this.children.push(item);}
    replaceChildren(...items){this.children=items;}
  }
  const elements=Object.fromEntries(names.map(n=>[n,new Element()])),events=new Map();
  elements.practice.hidden=true;
  elements['mode-game'].value='game';elements['mode-game'].checked=true;elements['mode-composer'].value='composer';elements['mode-year'].value='year';
  const descriptors=new Map();
  for(const [key,value] of Object.entries({document:{getElementById:n=>elements[n],createElement:()=>new Element()},location:new URL('http://127.0.0.1:8765/music-challenge/'),
    window:{addEventListener:(n,fn)=>events.set(n,fn)},AudioContext:class{constructor(){throw Error('No audio');}},fetch:()=>{throw Error('No network allowed');}})){
    descriptors.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
    Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
  }
  try{
    await import('../music-challenge/practice.mjs?controller-test');
    assert.equal(elements.practice.hidden,false);assert.equal(elements.samples.children.length,6);
    elements.start.onclick();
    for(let i=0;i<5;i++){
      assert.equal(elements.round.textContent,'Round '+(i+1)+' / 5');
      elements.hint.onclick();
      const pulses=Number(elements.status.textContent.match(/Text cue: (\d+)/)[1]);
      const title=FIXTURES.find(f=>f.pulses===pulses).title;
      const chosen=elements.answers.children.find(b=>b.textContent===title);assert.ok(chosen);
      chosen.onclick();assert.match(elements.status.textContent,/Correct!/);assert.equal(chosen.dataset.correct,'true');
      chosen.onclick();assert.ok(elements.next.disabled===false);
      elements.next.onclick();
    }
    assert.match(elements.status.textContent,/Finished! \d+ practice points. No score submitted./);
    assert.ok(Number(elements.score.textContent.split(' ')[1])>=500);
    assert.equal(elements['mode-composer'].disabled,false);
    elements['mode-composer'].checked=true;elements['mode-composer'].onchange();
    assert.match(elements.samples.children[0].textContent,/Nova Circuit/);
    elements.start.onclick();assert.equal(elements.score.textContent,'Score 0');
    assert.equal(elements.round.textContent,'Round 1 / 5');
    assert.ok(elements.answers.children.every(b=>FIXTURES.some(f=>f.composer===b.textContent)));
    assert.equal(elements['mode-game'].disabled,true);
    elements['mode-game'].checked=true;elements['mode-game'].onchange();
    assert.equal(elements['mode-composer'].checked,true);
    for(let i=0;i<5;i++){
      elements.hint.onclick();
      const pulses=Number(elements.status.textContent.match(/Text cue: (\d+)/)[1]);
      const composer=FIXTURES.find(f=>f.pulses===pulses).composer;
      const chosen=elements.answers.children.find(b=>b.textContent===composer);assert.ok(chosen);
      chosen.onclick();assert.match(elements.status.textContent,/Correct!/);
      assert.equal(elements['mode-game'].disabled,true);
      elements.next.onclick();
    }
    assert.match(elements.status.textContent,/Finished! \d+ practice points. No score submitted./);
    assert.equal(elements['mode-game'].disabled,false);
    elements['mode-year'].checked=true;elements['mode-year'].onchange();
    assert.match(elements.samples.children[0].textContent,/1985/);
    elements.start.onclick();assert.equal(elements.score.textContent,'Score 0');
    assert.equal(elements['mode-year'].disabled,true);
    for(let i=0;i<5;i++){
      elements.hint.onclick();
      const pulses=Number(elements.status.textContent.match(/Text cue: (\d+)/)[1]);
      const year=FIXTURES.find(f=>f.pulses===pulses).year;
      const chosen=elements.answers.children.find(b=>b.textContent===year);assert.ok(chosen);
      chosen.onclick();assert.match(elements.status.textContent,/Correct!/);
      elements.next.onclick();
    }
    assert.match(elements.status.textContent,/Finished! \d+ practice points. No score submitted./);
    assert.equal(elements['mode-year'].disabled,false);
    elements['mode-game'].checked=true;elements['mode-game'].onchange();
    assert.match(elements.samples.children[0].textContent,/Orbit Rescue/);
    elements.start.onclick();assert.ok(elements.answers.children.every(b=>FIXTURES.some(f=>f.title===b.textContent)));
  }finally{
    events.get('pagehide')?.();
    for(const [key,descriptor] of descriptors){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});
