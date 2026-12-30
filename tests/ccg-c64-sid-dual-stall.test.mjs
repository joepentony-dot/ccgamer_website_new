// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';

const PAL = 19656;
let harnessId=0;
const worklet = new URL('../js/ccg-c64/core/sid/sid-worklet.js', import.meta.url);

async function renderHarness(t, rate, shared, wasm) {
  const secondSid={enabled:true,address:0xd420,generation:7,is8580:true,mix:'stereo'};
  let Processor;
  for (const key of ['sampleRate', 'AudioWorkletProcessor', 'registerProcessor']) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
  }
  globalThis.sampleRate = rate;
  globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage() {} }; } };
  globalThis.registerProcessor = (_, ctor) => { Processor = ctor; };
  await import(worklet.href + '?timing=' + rate + shared + wasm + '-' + (++harnessId));
  const p = new Processor();
  const send = data => p.port.onmessage({ data });
  if (!wasm) { p.engineSel='resid'; p._ensureWasm = () => { p.engineSel = 'resid'; }; }
  let sequence = 0;
  const buffer = shared ? new SharedArrayBuffer(16 + 131072 * 8) : null;
  if (shared) send({ type: 'init', shared: buffer, engine: wasm ? 'wasm' : 'resid', is8580: true, secondSid });
  function write(pairs) {
    if (shared) {
      const index = Atomics.load(p.sidCtrl, 0);
      p.sidRing32.set(pairs, index * 2);
      Atomics.store(p.sidCtrl, 0, index + pairs.length / 2);
    } else {
      send({ type: sequence ? 'sid-message-events' : 'sid-message-init',
        epoch: 1, sequence: ++sequence, is8580: true, secondSid, events: Uint32Array.from(pairs) });
    }
  }
  const left = new Float32Array(128), right = new Float32Array(128);
  const render = (blocks = 1) => {
    for (let i = 0; i < blocks; i++) p.process([], [[left, right]]);
  };
  return { p, write, render, left, right, send, secondSid };
}

const pack=(reg,val,gen=0)=>((gen<<16)|(val<<8)|reg|(gen?32:0))>>>0;
for(const shared of [true,false]) for(const wasm of [true,false]){
 const rate=shared?48000:44100;
 test(`dual SID preserves independent writes across a stall: ${rate} ${shared?'shared':'messages'} ${wasm?'WASM':'JS'}`,async t=>{
  const {p,write,render,left,right,send,secondSid}=await renderHarness(t,rate,shared,wasm);
  const start=100000;
  const initial=[];
  for(const [gen,f] of [[0,0x12],[7,0x28]])for(const [reg,val] of [[1,f],[6,0xf0],[24,15],[4,0x21]])initial.push(start,pack(reg,val,gen));
  write(initial);
  if(wasm){await p.wasmReady;await p.second.ready;assert.ok(p.wasm&&p.second.wasm);}
  render(Math.ceil(rate*.12/128));
  assert.equal(p.regShadow[1],0x12);assert.equal(p.second.regShadow[1],0x28);
  const next=start+PAL;
  write([next,pack(1,0x18),next,pack(1,0x34,7),next+PAL,pack(1,0x24),next+PAL,pack(1,0x40,7)]);
  render();
  assert.equal(p.regShadow[1],0x12);assert.equal(p.second.regShadow[1],0x28);
  let first,second,peakL=0,peakR=0;
  for(let i=0;i<26;i++){
   render();
   if(p.regShadow[1]===0x18){first??=i;assert.equal(p.second.regShadow[1],0x34);}
   if(p.regShadow[1]===0x24){second??=i;assert.equal(p.second.regShadow[1],0x40);}
   for(const s of left)peakL=Math.max(peakL,Math.abs(s));
   for(const s of right)peakR=Math.max(peakR,Math.abs(s));
  }
  assert.ok(Number.isInteger(first)&&Number.isInteger(second));
  assert.ok(Math.abs((second-first)*128/rate-PAL/985248)<=128/rate);
  assert.ok(peakL>0.001&&peakR>0.001&&peakL<=1&&peakR<=1);
  assert.equal(p.pendCount,0);assert.equal(p.diagPendDrop,0);
  const current=p.currentCycle;
  // Keep a valid future write for the old second chip, then replace the chip.
  write([current+PAL,pack(1,0x55,7)]);
  render();
  send({type:'second',secondSid:{...secondSid,generation:8}});
  write([current+PAL*2,pack(1,0x66,8)]);
  for(let i=0;i<24;i++){render();assert.notEqual(p.second.regShadow[1],0x55,'stale chip generation must not apply');}
  assert.equal(p.second.generation,8);assert.equal(p.second.regShadow[1],0x66);
  assert.equal(p.regShadow[1],0x24);
 });
}

for(const shared of [true,false]) for(const wasm of [true,false]){
 const rate=shared?48000:44100;
 test(`old second-SID writes cannot rewind primary clock: ${shared?'shared':'messages'} ${wasm?'WASM':'JS'}`,async t=>{
  const {p,write,render,send,secondSid}=await renderHarness(t,rate,shared,wasm);
  const start=100000;
  write([start,pack(1,0x12),start,pack(24,15),start,pack(1,0x28,7)]);
  if(wasm){await p.wasmReady;await p.second.ready;}
  render(Math.ceil(rate*.12/128));
  const current=p.currentCycle;
  write([start+PAL,pack(1,0x55,7)]);
  send({type:'second',secondSid:{...secondSid,generation:8}});
  write([current+500,pack(1,0x19)]);
  render();
  assert.equal(p.second.regShadow[1],0);
  assert.equal(p.regShadow[1],0x19,'obsolete second-chip write must not postpone a current primary write');
  assert.ok(((p.currentCycle-current)|0)>0,'primary clock must not move backward');
 });
}

test('retired generation wraps correctly, but a future generation remains queued',async t=>{
 const {p,write,render,send,secondSid}=await renderHarness(t,48000,true,false);
 send({type:'second',secondSid:{...secondSid,generation:65535}});
 const start=100000;
 write([start,pack(1,0x12),start,pack(1,0x28,65535)]);
 render(15);
 const current=p.currentCycle;
 write([start,pack(1,0x55,65535)]);
 send({type:'second',secondSid:{...secondSid,generation:0}});
 write([current+500,pack(1,0x19)]);
 render();
 assert.equal(p.regShadow[1],0x19);
 // New generation written before its control message; future stamp must survive.
 const target=(p.currentCycle+PAL)>>>0;
 write([target,pack(1,0x42,1)]);
 render();
 assert.ok(p.pendCount>0);
 send({type:'second',secondSid:{...secondSid,generation:1}});
 render(12);
 assert.equal(p.second.regShadow[1],0x42);
});
test('disabling the second chip retires its pending timing anchors',async t=>{
 const {p,write,render,send,secondSid}=await renderHarness(t,48000,true,false);
 const start=100000;
 write([start,pack(1,0x12),start,pack(1,0x28,7)]);
 render(40);
 const current=p.currentCycle;
 write([start+PAL,pack(1,0x55,7)]);
 send({type:'second',secondSid:{...secondSid,enabled:false}});
 write([current+500,pack(1,0x19)]);
 render();
 assert.equal(p.second,null);
 assert.equal(p.regShadow[1],0x19);
 assert.ok(((p.currentCycle-current)|0)>0);
});
