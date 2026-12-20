import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('./browser/colditz-legacy-gl-probe.js', import.meta.url), 'utf8');
function fixture() {
  class GL {
    constructor(alpha = false, framebuffer = null) {
      this.alpha = alpha;
      this.framebuffer = framebuffer;
      this.FRAMEBUFFER_BINDING = 0x8ca6;
    }
    getContextAttributes() { return {alpha: this.alpha}; }
    getParameter() { return this.framebuffer; }
    texImage2D(...args) { return args; }
    texSubImage2D(...args) { return args; }
    copyTexImage2D(...args) { return args; }
  }
  vm.runInNewContext(source, {window:{WebGLRenderingContext:GL}, Uint16Array,
    console:{log(){}}});
  return GL;
}
test('legacy packed RGBA4 probe reorders nibbles without mutating source', () => {
  const GL = fixture();
  const gl = new GL();
  const input = new Uint16Array([0x1234, 0xabcd, 0xff00, 0x000f]);
  const args = [3553,0,6408,2,2,0,6408,0x8365,input];
  const result = gl.texImage2D(...args);
  assert.equal(result[7], 0x8033);
  assert.deepEqual([...result[8]], [0x4321, 0xdcba, 0x00ff, 0xf000]);
  assert.deepEqual([...input], [0x1234, 0xabcd, 0xff00, 0x000f]);
  assert.equal(gl.texSubImage2D(...args)[7], 0x8033);
  assert.equal(gl.texImage2D(...args.slice(0,7),0x8033,input)[8], input);
  assert.equal(gl.texImage2D(...args.slice(0,7),0x8365,new Uint8Array(8))[7], 0x8365);
});
test('framebuffer format probe only changes default opaque framebuffer copies', () => {
  const GL = fixture();
  const args = [3553,0,6408,0,0,480,272,0];
  assert.equal(new GL(false).copyTexImage2D(...args)[2], 6407);
  assert.equal(new GL(true).copyTexImage2D(...args)[2], 6408);
  assert.equal(new GL(false, {}).copyTexImage2D(...args)[2], 6408);
});
