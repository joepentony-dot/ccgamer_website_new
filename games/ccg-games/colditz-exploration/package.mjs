import { sourceFiles } from './manifest.mjs';

export const fixedDigest = '79daf9e6ac587615ea4f3d073877cfb53e5af2363cb7c0295723f890e023a29a';
export const fixedName = 'COLDITZ_ALL_ITEMS_FIXED.EXE';
const executable = 'COLDITZ.EXE';
const encoder = new TextEncoder();
const known = new Map(sourceFiles.map(entry => [entry.path, entry]));
export async function digest(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');
}
const hex = s => Uint8Array.from(s.match(/../g), n => parseInt(n, 16));
const off = va => va - 0x401000 + 0x400;
function replace(bytes, at, before, after) {
  const a = hex(before), b = hex(after);
  if (a.length !== b.length || a.some((v,i) => bytes[at+i] !== v)) throw new Error('Unexpected executable bytes; use the exact original Windows v1.3 build.');
  bytes.set(b, at);
}
export async function patchExecutable(input) {
  const spec = known.get(executable);
  if (!(input instanceof Uint8Array) || input.length !== spec.size || await digest(input) !== spec.sha256) throw new Error('Unrecognised Windows executable. Select the clean original v1.3 folder.');
  const bytes = input.slice();
  replace(bytes, 0x200, '9dc90300', 'bfc90300');
  replace(bytes, off(0x410b3f), '0f110183c110', 'e85cce020090');
  replace(bytes, off(0x43d9a0), '00'.repeat(31), 'c701000a0a0ac741040a0a0a0ac741080a0a0a0ac7410c0a0a0a0083c110c3');
  replace(bytes, off(0x421527), 'f7c300000010', 'e93d07000090');
  if (await digest(bytes) !== fixedDigest) throw new Error('Patched executable checksum mismatch.');
  return bytes;
}
// File selection is explicit. Only exact matching game paths from ONE chosen root
// may enter the archive; unrelated files, saves, personal content and original EXE are excluded.
export async function prepareFolder(files, {signal, checkSelection} = {}) {
  // A private rehearsal may be abandoned while a File read or digest is
  // pending. Stop before opening further files; the current browser read
  // cannot be cancelled, but its result must not enter a stale package.
  function assertActive() {
    signal?.throwIfAborted();
    // A browser can reset its FileList without dispatching a change event.
    // Check the selecting UI's continuity before opening any further file,
    // not merely before returning the completed package.
    checkSelection?.();
    signal?.throwIfAborted();
  }
  assertActive();
  const entries = new Map();
  let root;
  if (files.length > 500) throw new Error('Select just the clean Colditz Escape folder.');
  for (const file of files) {
    const path = file.webkitRelativePath || '';
    if (!path || path.includes('\\') || path.split('/').some(p => !p || p === '.' || p === '..')) throw new Error('Choose a folder using the folder picker.');
    const slash = path.indexOf('/');
    if (slash === -1) throw new Error('Expected a single selected folder.');
    const name = path.slice(slash+1);
    const thisRoot = path.slice(0,slash);
    if (root === undefined) root = thisRoot;
    if (root !== thisRoot) throw new Error('Select one game folder only.');
    const spec = known.get(name);
    if (!spec) continue;
    if (entries.has(name)) throw new Error('Duplicate file: ' + name);
    if (file.size !== spec.size) throw new Error('Different size: ' + name + '. Use a freshly extracted v1.3 folder.');
    entries.set(name,file);
  }
  const missing = sourceFiles.filter(spec => !entries.has(spec.path));
  if (missing.length) throw new Error('Missing original game files: ' + missing.slice(0,5).map(s => s.path).join(', '));
  const assets = [];
  for (const spec of sourceFiles) {
    assertActive();
    const bytes = new Uint8Array(await entries.get(spec.path).arrayBuffer());
    assertActive();
    if (bytes.length !== spec.size) throw new Error('Checksum mismatch: ' + spec.path + '. Use a clean v1.3 extraction.');
    const actual = await digest(bytes);
    assertActive();
    if (actual !== spec.sha256) throw new Error('Checksum mismatch: ' + spec.path + '. Use a clean v1.3 extraction.');
    if (spec.path === executable) {
      const patched = await patchExecutable(bytes);
      assertActive();
      assets.push({path:fixedName, bytes:patched});
    } else assets.push({path:spec.path, bytes});
  }
  return assets;
}
// Minimal deterministic STORE ZIP; no libraries, compression or network.
// Known ASCII names only, bounded file sizes from the checked manifest.
const crcTable = Uint32Array.from({length:256}, (_,n) => {
  for (let i=0;i<8;i++) n = (n>>>1) ^ (n&1 ? 0xedb88320 : 0);
  return n>>>0;
});
export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const b of bytes) crc = (crc>>>8) ^ crcTable[(crc^b)&255];
  return (crc^0xffffffff)>>>0;
}
export function createZip(entries) {
  const expected = new Map(sourceFiles.map(s => [s.path === executable ? fixedName : s.path,s.size]));
  if (entries.length !== expected.size) throw new Error('Incomplete verified package.');
  const seen = new Set();
  const parts = [], central = [];
  let position=0, centralSize=0;
  for (const {path,bytes} of entries) {
    if (!expected.has(path) || seen.has(path) || !(bytes instanceof Uint8Array) || bytes.length !== expected.get(path)) throw new Error('Unexpected ZIP entry.');
    seen.add(path);
    const name=encoder.encode(path), crc=crc32(bytes);
    const l=new Uint8Array(30+name.length), ld=new DataView(l.buffer);
    ld.setUint32(0,0x04034b50,true); ld.setUint16(4,20,true);
    ld.setUint16(12,0x21,true); ld.setUint32(14,crc,true);
    ld.setUint32(18,bytes.length,true); ld.setUint32(22,bytes.length,true);
    ld.setUint16(26,name.length,true); l.set(name,30);
    const c=new Uint8Array(46+name.length), cd=new DataView(c.buffer);
    cd.setUint32(0,0x02014b50,true); cd.setUint16(4,20,true); cd.setUint16(6,20,true);
    cd.setUint16(14,0x21,true); cd.setUint32(16,crc,true);
    cd.setUint32(20,bytes.length,true); cd.setUint32(24,bytes.length,true);
    cd.setUint16(28,name.length,true); cd.setUint32(42,position,true); c.set(name,46);
    parts.push(l,bytes); central.push(c); position+=l.length+bytes.length; centralSize+=c.length;
  }
  const e=new Uint8Array(22), ed=new DataView(e.buffer);
  ed.setUint32(0,0x06054b50,true); ed.setUint16(8,entries.length,true); ed.setUint16(10,entries.length,true);
  ed.setUint32(12,centralSize,true); ed.setUint32(16,position,true);
  return new Blob([...parts,...central,e],{type:'application/zip'});
}
