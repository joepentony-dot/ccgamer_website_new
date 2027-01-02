// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';

const PAL = 19656;
let harnessId = 0;
const worklet = new URL('../js/ccg-c64/core/sid/sid-worklet.js', import.meta.url);

async function renderHarness(t, rate, shared, wasm) {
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
  if (!wasm) p._ensureWasm = () => { p.engineSel = 'resid'; };
  let sequence = 0;
  const buffer = shared ? new SharedArrayBuffer(16 + 131072 * 8) : null;
  if (shared) send({ type: 'init', shared: buffer, engine: wasm ? 'wasm' : 'resid', is8580: true });
  function write(pairs) {
    if (shared) {
      const index = Atomics.load(p.sidCtrl, 0);
      p.sidRing32.set(pairs, index * 2);
      Atomics.store(p.sidCtrl, 0, index + pairs.length / 2);
    } else {
      send({ type: sequence ? 'sid-message-events' : 'sid-message-init',
        epoch: 1, sequence: ++sequence, is8580: true, events: Uint32Array.from(pairs) });
    }
  }
  const left = new Float32Array(128), right = new Float32Array(128);
  const render = (blocks = 1) => {
    for (let i = 0; i < blocks; i++) p.process([], [[left, right]]);
  };
  return { p, write, render, left };
}

for (const shared of [true, false]) {
  for (const wasm of [true, false]) {
    const rate = shared ? 48000 : 44100;
    test(`SID preserves note spacing after a short stall, ${shared ? 'shared' : 'messages'}, ${wasm ? 'WASM' : 'JS'}`, async t => {
      const { p, write, render, left } = await renderHarness(t, rate, shared, wasm);
      // The first two PAL frames straddle the 32-bit SID cycle rollover.
      const start = 0xffffe000;
      write([start, 0x1201, start, 0xf006, start, 0x0f18, start, 0x2104]);
      if (wasm) { await p.wasmReady; assert.ok(p.wasm); }
      render(Math.ceil(rate * 0.12 / 128));
      assert.equal(p.regShadow[1], 0x12);
      const next = (start + PAL) >>> 0;
      // The input scheduler can produce two frames at once after a stall.
      write([next, 0x1801, next + PAL, 0x2401]);
      render();
      assert.equal(p.regShadow[1], 0x12, 'late writes must not collapse into the same audio block');
      let first, second, peak = 0;
      for (let i = 0; i < 24; i++) {
        render();
        if (p.regShadow[1] === 0x18) first ??= i;
        if (p.regShadow[1] === 0x24) second ??= i;
        for (const sample of left) peak = Math.max(peak, Math.abs(sample));
      }
      assert.ok(Math.abs((second - first) * 128 / rate - PAL / 985248) <= 128 / rate);
      assert.ok(peak > 0.001 && peak <= 1);
      assert.equal(p.pendCount, 0);
      assert.equal(p.diagBacklogFF, 0);
      assert.equal(p.diagPendDrop, 0);
    });
  }
}

test('SID leaves small jitter and buffered future music on the original clock', async t => {
  const { p, write, render } = await renderHarness(t, 48000, false, false);
  write([100000, 0x1201]);
  render(12);
  const before = p.currentCycle;
  write([before - 1000, 0x1401, before + 4 * PAL, 0x1801]);
  render();
  assert.equal(p.regShadow[1], 0x14);
  render();
  assert.equal(p.pendCount, 1);
  assert.ok(Math.abs(p.currentCycle - before - 256 * 985248 / 48000) <= 1);
  render(30);
  assert.equal(p.regShadow[1], 0x18);
});

for (const wasm of [true, false]) {
  test(`shared SID resync preserves buffered music through fullscreen changes, ${wasm ? 'WASM' : 'JS'}`, async t => {
    const rate = 48000;
    const { p, write, render } = await renderHarness(t, rate, true, wasm);
    const start = 0xffffa000;
    write([start, 0x1201, (start + PAL) >>> 0, 0x1801, (start + 2 * PAL) >>> 0, 0x2401]);
    if (wasm) { await p.wasmReady; assert.ok(p.wasm); }
    render(15);
    assert.equal(p.regShadow[1], 0x12);
    assert.equal(p.pendCount, 2);
    const before = p.currentCycle;
    // The browser can signal another resize before the next video frame.
    const resync = () => p.port.onmessage({ data: { type: 'resync' } });
    for (let i = 0; i < 4; i++) {
      resync();
      render();
    }
    assert.ok(Math.abs(((p.currentCycle - before) | 0) - 512 * 985248 / rate) <= 1,
      'fullscreen must not move the playing clock away from buffered notes');
    assert.equal(p.regShadow[1], 0x18);
    render(7);
    assert.equal(p.regShadow[1], 0x24);
    assert.equal(p.pendCount, 0);
    // With no queued music, a real pause still needs a fresh time origin.
    render(45);
    resync();
    write([(start + 3 * PAL) >>> 0, 0x3001, (start + 4 * PAL) >>> 0, 0x3801]);
    render();
    assert.equal(p.regShadow[1], 0x24);
    render(10);
    assert.equal(p.regShadow[1], 0x30);
    render(8);
    assert.equal(p.regShadow[1], 0x38);
    assert.equal(p.pendCount, 0);
    assert.equal(p.diagPendDrop, 0);
  });
}

test('shared SID preserves unread ring writes when resync arrives before the next audio block', async t => {
  const { p, write, render } = await renderHarness(t, 48000, true, false);
  write([100000, 0x1201]);
  render(15);
  const before = p.currentCycle;
  assert.equal(p.pendCount, 0);
  write([before + 500, 0x1801]);
  p.port.onmessage({ data: { type: 'resync' } });
  render();
  assert.equal(p.regShadow[1], 0x18);
  assert.ok(Math.abs(p.currentCycle - before - 128 * 985248 / 48000) <= 1);
});
