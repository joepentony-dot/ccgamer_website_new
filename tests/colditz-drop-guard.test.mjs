import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { guardFullDrop, guardedDigest } from '../scripts/colditz-drop-guard.mjs';
import { buildLocalGamePackage } from '../scripts/colditz-runtime-host.mjs';
import { fixedDigest, patchExecutable, digest, fixedName } from '../games/ccg-games/colditz-exploration/package.mjs';

test('private drop guard rejects every wrong executable and non-byte input', async () => {
  await assert.rejects(guardFullDrop(new Uint8Array(623616)), /exact previously verified/);
  await assert.rejects(guardFullDrop(new Uint8Array(1)), /exact previously verified/);
  await assert.rejects(guardFullDrop({ length:623616 }), /exact previously verified/);
});

function entries(zip) {
  const result = new Map(); let at = 0;
  while (zip.readUInt32LE(at) === 0x04034b50) {
    assert.equal(zip.readUInt16LE(at + 8), 0); // STORE
    const size=zip.readUInt32LE(at+18), nameLen=zip.readUInt16LE(at+26), extraLen=zip.readUInt16LE(at+28);
    const name = zip.toString('utf8',at+30,at+30+nameLen);
    const dataAt=at+30+nameLen+extraLen;
    assert(!result.has(name));
    result.set(name,zip.subarray(dataAt,dataAt+size));
    at=dataAt+size;
  }
  return result;
}

test('actual private guard preserves original fixed package, assets, cheat and successful-drop path', {skip:!process.env.COLDITZ_ORIGINAL_FOLDER}, async () => {
  const root = process.env.COLDITZ_ORIGINAL_FOLDER;
  const fixed = await patchExecutable(new Uint8Array(await readFile(join(root, 'COLDITZ.EXE'))));
  const guarded = await guardFullDrop(fixed);
  assert.equal(await digest(guarded),guardedDigest);
  assert.equal(await digest(fixed),fixedDigest);
  assert.equal(guarded.length,fixed.length);
  const off = addr => addr - 0x401000 + 0x400;
  const edits = [[0x200,4], [off(0x41e197),5], [off(0x43d9c0),13], [0x6e15c,58]];
  for(let i=0;i<fixed.length;i++) if(fixed[i] !== guarded[i]) {
    assert(edits.some(([at,n]) => i>=at && i<at+n), 'unexpected change at '+i.toString(16));
  }
  assert.deepEqual(guarded.slice(off(0x410b3f),off(0x410b3f)+6),fixed.slice(off(0x410b3f),off(0x410b3f)+6));
  assert.deepEqual(guarded.slice(off(0x43d9a0),off(0x43d9a0)+31),fixed.slice(off(0x43d9a0),off(0x43d9a0)+31));
  assert.deepEqual(guarded.slice(off(0x421527),off(0x421527)+6),fixed.slice(off(0x421527),off(0x421527)+6));
  assert.deepEqual(guarded.slice(off(0x41e1a5),off(0x41e1a5)+5),fixed.slice(off(0x41e1a5),off(0x41e1a5)+5));
  assert.deepEqual(guarded.slice(off(0x41e280),off(0x41e280)+5),fixed.slice(off(0x41e280),off(0x41e280)+5));
  await assert.rejects(guardFullDrop(guarded),/exact previously verified/);
  const oldZip=entries(await buildLocalGamePackage(root));
  const newZip=entries(await buildLocalGamePackage(root,{experimentalDropGuard:true}));
  assert.equal(oldZip.size,48);assert.equal(newZip.size,48);
  for(const [name,bytes] of oldZip) {
    assert.equal(newZip.get(name).length,bytes.length);
    assert.equal(await digest(newZip.get(name)),name===fixedName?guardedDigest:await digest(bytes));
  }
  assert.equal(await digest(oldZip.get(fixedName)),fixedDigest);
});
