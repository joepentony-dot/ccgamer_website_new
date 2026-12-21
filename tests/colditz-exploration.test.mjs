import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {sourceFiles} from '../games/ccg-games/colditz-exploration/manifest.mjs';
import {prepareFolder,patchExecutable,createZip,crc32,digest,fixedDigest,fixedName} from '../games/ccg-games/colditz-exploration/package.mjs';

test('CRC standard test vector and manifest boundary',()=>{
  assert.equal(crc32(new TextEncoder().encode('123456789')),0xcbf43926);
  assert.equal(new Set(sourceFiles.map(s=>s.path)).size,sourceFiles.length);
  assert.equal(sourceFiles.filter(s=>s.path.endsWith('.EXE')).length,1);
  assert(sourceFiles.every(s=>s.size>0 && /^[a-f0-9]{64}$/.test(s.sha256)));
});
test('reject bad inputs without reading unrelated files',async()=>{
  await assert.rejects(patchExecutable(new Uint8Array(4)),/Unrecognised/);
  const exe=sourceFiles.find(s=>s.path==='COLDITZ.EXE');
  await assert.rejects(patchExecutable(new Uint8Array(exe.size)),/Unrecognised/);
  await assert.rejects(prepareFolder([]),/Missing/);
  const fake={webkitRelativePath:'root/private.txt',size:10,async arrayBuffer(){throw Error('must not read');}};
  await assert.rejects(prepareFolder([fake]),/Missing/);
  await assert.rejects(prepareFolder([{...fake,webkitRelativePath:'root/../COLDITZ.EXE'}]),/Choose a folder/);
  await assert.rejects(prepareFolder([fake,{...fake,webkitRelativePath:'other/file'}]),/one game folder/);
  await assert.rejects(prepareFolder([{...fake,webkitRelativePath:'root/COLDITZ.EXE'}]),/Different size/);
});
test('ZIP rejects incomplete and unexpected entries',()=>{
  assert.throws(()=>createZip([]),/Incomplete/);
  const synthetic=sourceFiles.map(s=>({path:s.path==='COLDITZ.EXE'?fixedName:s.path,bytes:new Uint8Array(s.size)}));
  assert.equal(createZip(synthetic).type,'application/zip');
  synthetic[0].path='../other';
  assert.throws(()=>createZip(synthetic),/Unexpected/);
});
test('local original archive integration', {skip:!process.env.COLDITZ_ORIGINAL_FOLDER},async()=>{
  const root=process.env.COLDITZ_ORIGINAL_FOLDER;
  const all=await Promise.all(sourceFiles.map(async s=>{
    const data=await readFile(join(root,s.path));
    return {webkitRelativePath:'Colditz Escape/'+s.path,size:data.length,arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)};
  }));
  const unrelated={webkitRelativePath:'Colditz Escape/private.txt',size:100,arrayBuffer:async()=>{throw Error('must not read private file');}};
  const result=await prepareFolder([...all,unrelated]);
  assert.equal(result.length,sourceFiles.length);
  assert(!result.some(s=>s.path==='COLDITZ.EXE'||s.path==='private.txt'));
  assert.equal(await digest(result.find(s=>s.path===fixedName).bytes),fixedDigest);
  await assert.rejects(prepareFolder([...all,all[0]]),/Duplicate/);
  const mutated=[...all]; const first=mutated[0];
  mutated[0]={...first,arrayBuffer:async()=>new ArrayBuffer(first.size)};
  await assert.rejects(prepareFolder(mutated),/Checksum mismatch/);
  if(process.env.COLDITZ_TEST_ZIP) await writeFile(process.env.COLDITZ_TEST_ZIP,new Uint8Array(await createZip(result).arrayBuffer()));
});
