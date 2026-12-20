import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read = path => readFile(new URL(path,import.meta.url),'utf8');
test('experimental reserve-only candidate retains the pinned prime JS, root and shell', async()=>{
  const base=JSON.parse(await read('../docs/ai-work/colditz-boxedwine-164-keypad-audio-prime-candidate.json'));
  const candidate=JSON.parse(await read('../docs/ai-work/colditz-boxedwine-164-keypad-audio220-candidate.json'));
  assert.equal(candidate.revision,base.revision);
  assert.equal(candidate.root,base.root);
  assert.equal(candidate.mode,base.mode);
  assert.deepEqual(candidate.files.map(x=>x.path),base.files.map(x=>x.path));
  const changed=candidate.files.filter((x,i)=>x.sha256!==base.files[i].sha256);
  assert.deepEqual(changed.map(x=>x.path),['boxedwine.wasm']);
  assert.equal(changed[0].sha256,'268b3db64c5301532371f5a974cf73368c3ec7ac2227321616a3d6697274a4f1');
  const patch=await read('../scripts/colditz-audio-reserve220.patch');
  assert.match(patch,/^-.*getGuestVisibleQueuedFrames\(.*this->want\.freq, 180\);/m);
  assert.match(patch,/^\+.*getGuestVisibleQueuedFrames\(.*this->want\.freq, 220\);/m);
});
