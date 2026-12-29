import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile, writeFile, mkdtemp, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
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

test('cancelled local verification stops before opening another original file',async()=>{
  const controller=new AbortController();
  let readCount=0;
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  const files=sourceFiles.map(spec=>({webkitRelativePath:'original/'+spec.path,size:spec.size,
    async arrayBuffer(){readCount++; await gate; return new ArrayBuffer(spec.size);}}));
  const pending=prepareFolder(files,{signal:controller.signal});
  assert.equal(readCount,1);
  controller.abort();
  release();
  await assert.rejects(pending,{name:'AbortError'});
  assert.equal(readCount,1);
  await assert.rejects(prepareFolder(files,{signal:controller.signal}),{name:'AbortError'});
  assert.equal(readCount,1);
});

test('genuine original-folder cancellation reads only active file, then clean retry retains exact fixed archive', {skip:!process.env.COLDITZ_ORIGINAL_FOLDER}, async()=>{
  const controller=new AbortController();
  const root=process.env.COLDITZ_ORIGINAL_FOLDER;
  let readCount=0, release;
  const gate=new Promise(resolve=>{release=resolve;});
  const data=await Promise.all(sourceFiles.map(spec=>readFile(join(root,spec.path))));
  const files=sourceFiles.map((spec,i)=>({webkitRelativePath:'original/'+spec.path,size:spec.size,
    async arrayBuffer(){readCount++;if(i===0) await gate; const b=data[i];return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}}));
  const pending=prepareFolder(files,{signal:controller.signal});
  assert.equal(readCount,1);
  controller.abort();
  release();
  await assert.rejects(pending,{name:'AbortError'});
  assert.equal(readCount,1);
  const entries=await prepareFolder(files);
  assert.equal(readCount,49);
  assert.equal(await digest(new Uint8Array(await createZip(entries).arrayBuffer())),
    '6476ac0b0b327c196f04b6cd0de5481464306ecaa1aa7fe0c1d8555de39a172b');
});

// Exercise the served preparation module with controlled DOM events. A stub
// package is used only for the timing fixture; the optional original-folder
// test below runs the actual verifier and checks the existing approved digest.
async function draftPickerFixture(t, synthetic=false) {
  const dir=await mkdtemp(join(tmpdir(),'ccg-colditz-draft-'));
  const originalDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
  const originalWindow=Object.getOwnPropertyDescriptor(globalThis,'window');
  const created=new Set();
  function element() {
    return {disabled:false,hidden:true,files:[],listeners:new Map(),href:undefined,
      get value(){return this.files.length?'selected':'';},
      set value(value){if(value==='')this.files=[];},
      addEventListener(type,fn){this.listeners.set(type,fn);},
      removeAttribute(name){delete this[name];},
      fire(type,event={}){return this.listeners.get(type)?.(event);}};
  }
  const input=element(),build=element(),download=element(),status=element(),lifecycle=element(),documentLifecycle=element();
  build.disabled=true;
  const originalCreate=URL.createObjectURL,originalRevoke=URL.revokeObjectURL;
  URL.createObjectURL=blob=>{const url=originalCreate(blob);created.add(url);return url;};
  URL.revokeObjectURL=url=>{created.delete(url);originalRevoke(url);};
  Object.defineProperty(globalThis,'document',{configurable:true,value:{...documentLifecycle,getElementById:id=>({folder:input,build,download,status})[id]}});
  Object.defineProperty(globalThis,'window',{configurable:true,value:lifecycle});
  t.after(async()=>{
    for(const url of created)originalRevoke(url);
    URL.createObjectURL=originalCreate;URL.revokeObjectURL=originalRevoke;
    if(originalDocument)Object.defineProperty(globalThis,'document',originalDocument);else delete globalThis.document;
    if(originalWindow)Object.defineProperty(globalThis,'window',originalWindow);else delete globalThis.window;
    await rm(dir,{recursive:true,force:true});
  });
  for(const filename of ['pilot.mjs','package.mjs','manifest.mjs']){
    let source=await readFile(new URL('../games/ccg-games/colditz-exploration/'+filename,import.meta.url),'utf8');
    if(synthetic&&filename==='package.mjs')source=`
      export async function prepareFolder(files,{signal}={}) {
        const bytes=await files[0].arrayBuffer();
        signal?.throwIfAborted();
        await files[1].arrayBuffer();
        return bytes;
      }
      export function createZip(bytes){return new Blob([bytes]);}
    `;
    await writeFile(join(dir,filename),source);
  }
  await import(pathToFileURL(join(dir,'pilot.mjs')));
  return {input,build,download,status,lifecycle,documentLifecycle,created};
}

test('draft local preparation aborts on pagehide and restores with no old selection or stale download',async t=>{
  const {input,build,download,status,lifecycle,created}=await draftPickerFixture(t,true);
  let reads=0,release;
  const gate=new Promise(resolve=>{release=resolve;});
  input.files=[{async arrayBuffer(){reads++;await gate;return Uint8Array.of(1).buffer;}},
    {async arrayBuffer(){reads++;return Uint8Array.of(2).buffer;}}];
  input.fire('change');
  const pending=build.fire('click');
  assert.equal(reads,1);
  lifecycle.fire('pagehide');
  lifecycle.fire('pageshow',{persisted:true});
  release();
  await pending;
  assert.equal(reads,1,'abandoned verification must not open the second file');
  assert.equal(input.files.length,0);
  assert.equal(input.disabled,false);
  assert.equal(build.disabled,true);
  assert.equal(download.hidden,true);
  assert.equal(download.href,undefined);
  assert.equal(created.size,0);
  assert.match(status.textContent,/choose.*folder/i);
  // Fresh explicit selection remains usable; pagehide revokes its actual blob.
  input.files=[{async arrayBuffer(){return Uint8Array.of(3).buffer;}},
    {async arrayBuffer(){return Uint8Array.of(4).buffer;}}];
  input.fire('change');
  await build.fire('click');
  assert.equal(download.hidden,false);
  assert.equal(created.size,1);
  assert.deepEqual(new Uint8Array(await (await fetch(download.href)).arrayBuffer()),Uint8Array.of(3));
  lifecycle.fire('pagehide');
  assert.equal(download.hidden,true);
  assert.equal(created.size,0);
});

test('draft superseded verification cannot overwrite active result or open more files',async t=>{
  const {input,build,download,status,created}=await draftPickerFixture(t,true);
  let reads=0,release;
  const gate=new Promise(resolve=>{release=resolve;});
  input.files=[{async arrayBuffer(){reads++;await gate;return Uint8Array.of(1).buffer;}},
    {async arrayBuffer(){reads++;return Uint8Array.of(2).buffer;}}];
  input.fire('change');
  const pending=build.fire('click');
  // A queued build click during verification must not launch another read.
  const duplicate=build.fire('click');
  assert.equal(reads,1,'in-flight verification must ignore another build');
  // Simulate a queued selection change; the new selection must take ownership.
  input.files=[{async arrayBuffer(){return Uint8Array.of(7).buffer;}},
    {async arrayBuffer(){return Uint8Array.of(8).buffer;}}];
  input.fire('change');
  await build.fire('click');
  const url=download.href;
  release();
  await Promise.all([pending,duplicate]);
  assert.equal(reads,1);
  assert.equal(download.href,url);
  assert.equal(download.hidden,false);
  assert.equal(created.size,1);
  assert.equal(input.disabled,false);
  assert.match(status.textContent,/Verified package ready/);
  assert.deepEqual(new Uint8Array(await (await fetch(url)).arrayBuffer()),Uint8Array.of(7));
});

test('draft actual original-folder interruption stops after first read and fresh selection retains exact archive',{skip:!process.env.COLDITZ_ORIGINAL_FOLDER},async t=>{
  const {input,build,download,lifecycle,created}=await draftPickerFixture(t);
  const root=process.env.COLDITZ_ORIGINAL_FOLDER;
  const data=await Promise.all(sourceFiles.map(spec=>readFile(join(root,spec.path))));
  let reads=0,release;
  const gate=new Promise(resolve=>{release=resolve;});
  const files=sourceFiles.map((spec,i)=>({webkitRelativePath:'original/'+spec.path,size:data[i].length,
    async arrayBuffer(){reads++;if(i===0)await gate;const b=data[i];return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}}));
  input.files=files;
  input.fire('change');
  const pending=build.fire('click');
  assert.equal(reads,1);
  lifecycle.fire('pagehide');
  lifecycle.fire('pageshow',{persisted:true});
  release();
  await pending;
  assert.equal(reads,1);
  assert.equal(created.size,0);
  input.files=files;
  input.fire('change');
  await build.fire('click');
  assert.equal(reads,49);
  const bytes=new Uint8Array(await (await fetch(download.href)).arrayBuffer());
  assert.equal(bytes.length,1707445);
  assert.equal(await digest(bytes),'6476ac0b0b327c196f04b6cd0de5481464306ecaa1aa7fe0c1d8555de39a172b');
});

test('draft freeze aborts in-flight original folder reads and resume requires fresh explicit selection',async t=>{
  const {input,build,download,documentLifecycle,created}=await draftPickerFixture(t,true);
  let reads=0,release;
  const gate=new Promise(resolve=>{release=resolve;});
  input.files=[{async arrayBuffer(){reads++;await gate;return Uint8Array.of(1).buffer;}},
    {async arrayBuffer(){reads++;return Uint8Array.of(2).buffer;}}];
  input.fire('change');
  const pending=build.fire('click');
  assert.equal(reads,1);
  documentLifecycle.fire('freeze');
  documentLifecycle.fire('resume');
  release();await pending;
  assert.equal(reads,1);
  assert.equal(input.files.length,0);
  assert.equal(input.disabled,false);
  assert.equal(build.disabled,true);
  assert.equal(download.hidden,true);
  assert.equal(created.size,0);
});

test('draft freeze revokes a completed ZIP and overlapping navigation cannot rearm the picker early',async t=>{
  const {input,build,download,lifecycle,documentLifecycle,created}=await draftPickerFixture(t,true);
  const files=[{async arrayBuffer(){return Uint8Array.of(3).buffer;}},
    {async arrayBuffer(){return Uint8Array.of(4).buffer;}}];
  input.files=files;input.fire('change');await build.fire('click');
  assert.equal(created.size,1);
  documentLifecycle.fire('freeze');
  assert.equal(created.size,0);
  assert.equal(download.hidden,true);
  assert.equal(input.files.length,0);
  lifecycle.fire('pagehide');
  documentLifecycle.fire('resume');
  assert.equal(input.disabled,true,'navigation is still suspended');
  lifecycle.fire('pageshow',{persisted:true});
  assert.equal(input.disabled,false);
  assert.equal(build.disabled,true);
  input.files=files;input.fire('change');await build.fire('click');
  assert.equal(created.size,1);
  documentLifecycle.fire('freeze');
  lifecycle.fire('pagehide');
  lifecycle.fire('pageshow',{persisted:true});
  assert.equal(input.disabled,true,'document is still frozen');
  documentLifecycle.fire('resume');
  assert.equal(input.disabled,false);
  assert.equal(build.disabled,true);
  assert.equal(created.size,0);
  input.files=files;input.fire('change');await build.fire('click');
  assert.equal(created.size,1);
});

test('draft freeze during genuine original read aborts and a fresh selection reproduces the approved ZIP',{skip:!process.env.COLDITZ_ORIGINAL_FOLDER},async t=>{
  const {input,build,download,documentLifecycle,created}=await draftPickerFixture(t);
  const data=await Promise.all(sourceFiles.map(spec=>readFile(join(process.env.COLDITZ_ORIGINAL_FOLDER,spec.path))));
  let reads=0,release;
  const gate=new Promise(resolve=>{release=resolve;});
  const files=sourceFiles.map((spec,i)=>({webkitRelativePath:'original/'+spec.path,size:data[i].length,
    async arrayBuffer(){reads++;if(i===0)await gate;const b=data[i];return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}}));
  input.files=files;input.fire('change');const pending=build.fire('click');
  assert.equal(reads,1);
  documentLifecycle.fire('freeze');documentLifecycle.fire('resume');release();await pending;
  assert.equal(reads,1);assert.equal(created.size,0);assert.equal(input.files.length,0);
  input.files=files;input.fire('change');await build.fire('click');
  assert.equal(reads,49);
  const bytes=new Uint8Array(await (await fetch(download.href)).arrayBuffer());
  assert.equal(bytes.length,1707445);
  assert.equal(await digest(bytes),'6476ac0b0b327c196f04b6cd0de5481464306ecaa1aa7fe0c1d8555de39a172b');
});

test('draft silent picker reset during genuine read discards the abandoned package and stops reading', {skip:!process.env.COLDITZ_ORIGINAL_FOLDER},async t=>{
  const {input,build,download,status,created}=await draftPickerFixture(t);
  const root=process.env.COLDITZ_ORIGINAL_FOLDER;
  let reads=0,release;
  const gate=new Promise(resolve=>{release=resolve;});
  const data=await Promise.all(sourceFiles.map(spec=>readFile(join(root,spec.path))));
  const files=sourceFiles.map((spec,i)=>({webkitRelativePath:'original/'+spec.path,size:data[i].length,
    async arrayBuffer(){reads++;if(reads===1)await gate;const b=data[i];return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}}));
  input.files=files;input.fire('change');const pending=build.fire('click');
  assert.equal(reads,1);
  input.value=''; // native programmatic clear does not dispatch change
  release();await pending;
  assert.equal(reads,1,'no further original-file reads after silent reset');
  assert.equal(download.hidden,true);assert.equal(created.size,0);
  assert.equal(build.disabled,true);assert.equal(input.disabled,false);
  assert.match(status.textContent,/selection changed/i);
  input.files=files;input.fire('change');await build.fire('click');
  assert.equal(reads,49);
  assert.equal(await digest(new Uint8Array(await (await fetch(download.href)).arrayBuffer())),
    '6476ac0b0b327c196f04b6cd0de5481464306ecaa1aa7fe0c1d8555de39a172b');
});

test('shared original verifier observes selection loss before opening another file',async()=>{
  const controller=new AbortController();let reads=0,release;
  const gate=new Promise(resolve=>{release=resolve;});
  const files=sourceFiles.map(spec=>({webkitRelativePath:'original/'+spec.path,size:spec.size,
    async arrayBuffer(){reads++;await gate;return new ArrayBuffer(spec.size);}}));
  let active=true;
  const checkSelection=()=>{if(!active)controller.abort();controller.signal.throwIfAborted();};
  const pending=prepareFolder(files,{signal:controller.signal,checkSelection});
  assert.equal(reads,1);active=false;release();
  await assert.rejects(pending,{name:'AbortError'});assert.equal(reads,1);
});

test('a silently cleared selection invalidates an already prepared draft download before activation',async t=>{
  const {input,build,download,status,created}=await draftPickerFixture(t,true);
  input.files=[{arrayBuffer:async()=>Uint8Array.of(3).buffer},{arrayBuffer:async()=>Uint8Array.of(4).buffer}];
  input.fire('change');await build.fire('click');assert.equal(created.size,1);
  input.value='';let prevented=false;
  download.fire('click',{preventDefault(){prevented=true;}});
  assert.equal(prevented,true);assert.equal(created.size,0);
  assert.equal(download.hidden,true);assert.equal(download.href,undefined);
  assert.equal(build.disabled,true);assert.match(status.textContent,/selection changed/i);
});
