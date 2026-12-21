// Pure PCM fixtures, no original music or game assets. Exercise the exact
// derived processor only when the privately compiled engine is supplied.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {derivePinnedWorklet} from '../scripts/colditz-audio-worklet.mjs';
async function fixture() {
  const source=derivePinnedWorklet(await readFile(process.env.COLDITZ_PRIMED_ENGINE));
  let Processor;
  vm.runInNewContext(source.toString('utf8'),{
    AudioWorkletProcessor:class {},sampleRate:1000,
    registerProcessor:(name,cls)=>{assert.equal(name,'boxedwine-pcm');Processor=cls;},
    Int32Array,Float32Array,Atomics,Math
  });
  const control=new Int32Array(new SharedArrayBuffer(40));
  const pcm=new Float32Array(new SharedArrayBuffer(512*4));
  const instance=new Processor({processorOptions:{control:control.buffer,pcm:pcm.buffer,channels:1,rate:1000,primeFrames:120}});
  function queue(n,value) {
    let w=Atomics.load(control,1);
    for(let i=0;i<n;i++) pcm[(w+i)&511]=value;
    Atomics.store(control,1,w+n);
  }
  function render(n=10) {
    const data=new Float32Array(n).fill(99);
    const alive=instance.process([],[[data]]);
    return {data:[...data],alive};
  }
  return {control,queue,render};
}
test('exact prime candidate collects real PCM up to threshold without consumption or starvation before playback', {skip:!process.env.COLDITZ_PRIMED_ENGINE}, async()=>{
  const f=await fixture();f.queue(60,0.5);
  for(let i=0;i<3;i++) assert(f.render().data.every(x=>x===0));
  assert.equal(f.control[0],0);assert.equal(f.control[3],0);
  f.queue(60,-0.5);
  assert(f.render().data.every(x=>x===0.5));assert.equal(f.control[0],10);
});
test('short packet has a bounded wait; explicit drain bypasses priming', {skip:!process.env.COLDITZ_PRIMED_ENGINE}, async()=>{
  const f=await fixture();f.queue(50,0.5);
  for(let i=0;i<7;i++) assert(f.render().data.every(x=>x===0));
  assert.equal(f.control[0],0);
  assert(f.render().data.every(x=>x===0.5));assert.equal(f.control[0],10);
  const g=await fixture();g.queue(40,0.75);Atomics.store(g.control,2,2);
  assert(g.render().data.every(x=>x===0.75));assert.equal(g.control[0],10);
});
test('a gap after playback remains reported, never replays consumed PCM', {skip:!process.env.COLDITZ_PRIMED_ENGINE}, async()=>{
  const f=await fixture();f.queue(120,0.5);
  for(let i=0;i<11;i++) assert(f.render().data.every(x=>x===0.5));
  // A recently written final frame is not an idle/explicit drain.
  f.queue(1,0.5);
  const gap=f.render(15).data;assert(gap.slice(0,11).every(x=>x===0.5));assert(gap.slice(11).every(x=>x===0));
  assert.equal(f.control[0],121);assert.equal(f.control[3],4);assert.equal(f.control[4],1);
  f.queue(120,-0.5);assert(f.render().data.every(x=>x===-0.5));assert.equal(f.control[0],131);
});
