import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { deriveLocalFolderRuntime } from '../scripts/colditz-local-shell.mjs';
import { launchLocalRuntime, readPinnedRuntime, buildLocalGamePackage } from '../scripts/colditz-runtime-host.mjs';
import { sourceFiles } from '../games/ccg-games/colditz-exploration/manifest.mjs';
const sha = input => createHash('sha256').update(input).digest('hex');

test('local-only mode rejects unpinned shell and never falls back to server app bytes', async () => {
  const files = new Map([['boxedwine.html',Buffer.from('synthetic html')],['boxedwine-shell.js',Buffer.from('synthetic shell')]]);
  assert.throws(()=>deriveLocalFolderRuntime(files), /exact pinned upstream/);
  await assert.rejects(launchLocalRuntime({files,rootName:'root.zip'}, null, {browserLocalFolder:true,experimentalAudio:true}), /exact recorded browser-local runtime/);
});

test('in-memory browser-local startup rejects altered complete bundle bytes before listening', async () => {
  const manifest = JSON.parse(await readFile(new URL(
    '../docs/ai-work/colditz-boxedwine-164-keypad-audio220-candidate.json',import.meta.url),'utf8'));
  // Match every recorded filename and size using synthetic zero buffers.
  // This takes the complete-bundle checksum path, not just the shape guard.
  const files = new Map(manifest.files.map(({path,size})=>[path,Buffer.alloc(size)]));
  await assert.rejects(launchLocalRuntime({files,rootName:manifest.root},null,
    {browserLocalFolder:true,experimentalAudio:true}), /exact recorded browser-local runtime/);
});

test('local-only browser picker is explicit, single use, and has no network transport',async()=>{
  const source = await readFile(new URL('../scripts/colditz-browser-local-folder.mjs',import.meta.url),'utf8');
  assert.match(source,/picker\.addEventListener\('change', onChange\)/);
  assert.match(source,/picker\.removeEventListener\('change', onChange\)/);
  assert.match(source,/await prepareFolder\(files, \{signal, checkSelection:assertSelection\}\)/);
  assert.match(source,/await guardFullDrop\(executable.bytes\)/);
  assert.match(source,/requested = true/);
  assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|indexedDB|serviceWorker)\b/);
});

test('exact derived private shell has no app archive HTTP route; only verified runtime/module files', {skip:!process.env.COLDITZ_PRIMED_RUNTIME || !process.env.COLDITZ_PRIMED_MANIFEST}, async t=>{
  const manifest=JSON.parse(await readFile(process.env.COLDITZ_PRIMED_MANIFEST,'utf8'));
  const runtime=await readPinnedRuntime(process.env.COLDITZ_PRIMED_RUNTIME,manifest);
  const derived=deriveLocalFolderRuntime(runtime.files);
  const shell=derived.get('boxedwine-shell.js').toString('utf8');
  const branch=shell.slice(shell.indexOf('function buildAppFileSystem'),shell.indexOf('// Only disc 1 is loaded'));
  assert.match(branch,/prepareBrowserLocalApp/);
  assert.doesNotMatch(branch,/loadFile\(|fetch\(|getBase64Data/);
  assert.notEqual(sha(derived.get('boxedwine-shell.js')),sha(runtime.files.get('boxedwine-shell.js')));
  await assert.rejects(launchLocalRuntime(runtime,Buffer.from('not allowed'),{browserLocalFolder:true,experimentalAudio:true}), /must not receive server game bytes/);
  const engine=runtime.files.get('boxedwine.js');
  const wasm=runtime.files.get('boxedwine.wasm');
  const expectedEngine=sha(engine);
  const expectedWasm=sha(wasm);
  const root=runtime.files.get(manifest.root);
  const expectedRootStart=Buffer.from(root.subarray(0,16));
  const launching=launchLocalRuntime(runtime,null,{browserLocalFolder:true,experimentalAudio:true});
  // Optional exact-runtime qualification: the host must hash and serve its
  // own snapshot, rather than reject a changed caller buffer or later serve
  // altered bytes. No substitute manifest or bypass is introduced.
  engine.fill(0);
  runtime.rootName='changed.zip';
  const pilot=await launching;
  t.after(()=>pilot.close());
  wasm.fill(1);
  root.fill(2,0,16);
  runtime.files.clear();
  const url=new URL(pilot.url);
  assert.equal(url.searchParams.get('root'),manifest.root);
  assert.equal(sha(Buffer.from(await (await fetch(new URL('boxedwine.js',url))).arrayBuffer())),expectedEngine);
  assert.equal(sha(Buffer.from(await (await fetch(new URL('boxedwine.wasm',url))).arrayBuffer())),expectedWasm);
  const rootRange=await fetch(new URL(manifest.root,url),{headers:{Range:'bytes=0-15'}});
  assert.equal(rootRange.status,206);
  assert.deepEqual(Buffer.from(await rootRange.arrayBuffer()),expectedRootStart);
  const archive=new URL('ccg-colditz-private.zip',url);
  assert.equal((await fetch(archive)).status,404);
  assert.equal((await fetch(archive,{method:'POST',body:'synthetic'})).status,405);
  const html=await fetch(url);
  assert.equal(html.status,200);
  assert.match(await html.text(),/id="ccg-local-folder"/);
  assert.equal((await fetch(new URL('ccg-local-folder.mjs',url))).status,200);
  assert.equal((await fetch(new URL('drop-guard.mjs',url))).status,200);
  url.searchParams.set('network','on');
  assert.equal((await fetch(url)).status,403);
  console.log('Private derived shell SHA:',sha(derived.get('boxedwine-shell.js')));
  console.log('Private derived HTML SHA:',sha(derived.get('boxedwine.html')));
});


// Execute the actual served picker module with a controlled synthetic DOM.
// No browser/guest acceptance is inferred. Real crypto, manifest and ZIP code
// are used unless explicitly labelled as a synthetic success lifecycle fixture.
async function pickerFixture(t, syntheticSuccess = false) {
  const dir = await mkdtemp(join(tmpdir(), 'ccg-colditz-picker-'));
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const lifecycle = new EventTarget();
  Object.defineProperty(globalThis,'window',{configurable:true,value:lifecycle});
  t.after(async () => {
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else delete globalThis.document;
    if (originalWindow) Object.defineProperty(globalThis,'window',originalWindow);
    else delete globalThis.window;
    await rm(dir,{recursive:true,force:true});
  });
  const sources = {
    'ccg-local-folder.mjs': '../scripts/colditz-browser-local-folder.mjs',
    'package.mjs': '../games/ccg-games/colditz-exploration/package.mjs',
    'manifest.mjs': '../games/ccg-games/colditz-exploration/manifest.mjs',
    'drop-guard.mjs': '../scripts/colditz-drop-guard.mjs'
  };
  for (const [name, path] of Object.entries(sources)) {
    let source = await readFile(new URL(path, import.meta.url), 'utf8');
    if (name === 'drop-guard.mjs') source = source.replace('../games/ccg-games/colditz-exploration/package.mjs', './package.mjs');
    if (syntheticSuccess && name === 'package.mjs') source = `
      export const fixedName = 'synthetic';
      export async function prepareFolder(files) {
        return [{path:fixedName,bytes:new Uint8Array(await files[0].arrayBuffer())}];
      }
      export function createZip(entries) {return new Blob([entries[0].bytes]);}
    `;
    if (syntheticSuccess && name === 'drop-guard.mjs') source = 'export async function guardFullDrop(bytes){return bytes;}';
    await writeFile(join(dir,name),source);
  }
  const listeners = new Set();
  const picker = {
    disabled:true, files:[], _value:'',
    set value(value) {this._value=value;if (value==='')this.files=[];},
    get value(){return this._value;},
    addEventListener(type,listener){assert.equal(type,'change');listeners.add(listener);},
    removeEventListener(type,listener){assert.equal(type,'change');listeners.delete(listener);}
  };
  const status = {textContent:''};
  const doc = new EventTarget();
  doc.getElementById = id=>id==='ccg-local-folder'?picker:id==='ccg-local-status'?status:null;
  Object.defineProperty(globalThis,'document',{configurable:true,value:doc});
  const {prepareBrowserLocalApp} = await import(pathToFileURL(join(dir,'ccg-local-folder.mjs')));
  const result = prepareBrowserLocalApp();
  assert.throws(prepareBrowserLocalApp,/already requested/);
  assert.equal(listeners.size,1);
  const change = [...listeners][0];
  return {picker,status,listeners,result,change,lifecycle,doc};
}

function controlledFile(spec, gate, read) {
  return {webkitRelativePath:'original/'+spec.path,size:spec.size,
    arrayBuffer:async()=>{read(); await gate; return new ArrayBuffer(spec.size);}};
}

test('local-folder transaction ignores cancel, refuses superseded reads and permits retry', async t=>{
  const {picker,status,listeners,change} = await pickerFixture(t);
  await change();
  assert.match(status.textContent,/Choose your clean/);
  assert.equal(picker.disabled,false);
  let release, reads=0, unrelatedReads=0;
  const gate = new Promise(resolve=>{release=resolve;});
  picker.files=sourceFiles.map(spec=>controlledFile(spec,gate,()=>reads++));
  const pending = change();
  assert.equal(picker.disabled,true);
  assert.match(status.textContent,/Verifying/);
  // Even if a queued event encounters an unexpectedly enabled DOM input,
  // the actual in-flight transaction—not the presentation—owns the lock.
  picker.disabled=false;
  picker.files=[{webkitRelativePath:'original/unrelated.txt',size:1,arrayBuffer:async()=>{unrelatedReads++;throw Error('private file');}}];
  await change();
  assert.equal(reads,1);
  assert.equal(unrelatedReads,0);
  release();
  await pending;
  assert.match(status.textContent,/selection changed/);
  assert.equal(picker.disabled,false);
  assert.equal(picker.files.length,0);
  assert.equal(listeners.size,1);
  picker.files=[{webkitRelativePath:'wrong/unrelated.txt',size:1,arrayBuffer:async()=>{unrelatedReads++;throw Error('private file');}}];
  await change();
  assert.equal(unrelatedReads,0);
  assert.equal(picker.disabled,false);
  assert.match(status.textContent,/Folder rejected/);
});

test('oversized native-style FileList is refused before enumeration or file reads', async t=>{
  const {picker,status,listeners,change}=await pickerFixture(t);
  let iterations=0;
  picker.files={length:501,[Symbol.iterator](){iterations++;throw Error('must not enumerate oversized selection');}};
  await change();
  assert.equal(iterations,0);
  assert.match(status.textContent,/Folder rejected/);
  assert.equal(picker.disabled,false);
  assert.equal(picker.files.length,0);
  assert.equal(listeners.size,1);
});

test('synthetic success lifecycle makes handoff terminal and drops stale events', async t=>{
  const {picker,status,listeners,result,change,lifecycle,doc} = await pickerFixture(t,true);
  let reads=0, release;
  const gate=new Promise(resolve=>{release=resolve;});
  picker.files=[{arrayBuffer:async()=>{reads++;await gate;return Uint8Array.of(1,2,3).buffer;}}];
  const pending=change();
  picker.disabled=false;
  await change();
  assert.equal(reads,1);
  release();
  await pending;
  assert.deepEqual(await result,Uint8Array.of(1,2,3));
  assert.equal(listeners.size,0);
  assert.equal(picker.disabled,true);
  assert.equal(picker.files.length,0);
  assert.match(status.textContent,/Verified local files/);
  lifecycle.dispatchEvent(new Event('pagehide'));
  doc.dispatchEvent(new Event('freeze'));
  doc.dispatchEvent(new Event('resume'));
  assert.match(status.textContent,/Verified local files/);
  picker.disabled=false;
  picker.files=[{arrayBuffer:async()=>{reads++;throw Error('stale selection');}}];
  await change();
  assert.equal(reads,1);
  assert.match(status.textContent,/Verified local files/);
});

test('new folder selection during a successful private verification discards the older package and requires fresh selection', async t=>{
  const {picker,status,result,change}=await pickerFixture(t,true);
  let released, oldReads=0, replacedReads=0, freshReads=0, handedOff=0;
  const gate=new Promise(resolve=>{released=resolve;});
  result.then(()=>handedOff++);
  picker.files=[{arrayBuffer:async()=>{oldReads++;await gate;return Uint8Array.of(1).buffer;}}];
  const pending=change();
  picker.files=[{arrayBuffer:async()=>{replacedReads++;return Uint8Array.of(2).buffer;}}];
  await change();
  released();
  await pending;
  assert.equal(handedOff,0);
  assert.equal(oldReads,1);
  assert.equal(replacedReads,0);
  assert.match(status.textContent,/selection changed/i);
  assert.equal(picker.disabled,false);
  assert.equal(picker.files.length,0);
  picker.files=[{arrayBuffer:async()=>{freshReads++;return Uint8Array.of(3).buffer;}}];
  await change();
  assert.deepEqual(await result,Uint8Array.of(3));
  assert.equal(freshReads,1);
  assert.equal(handedOff,1);
});

test('unannounced picker selection change cannot silently commit the older verified package', async t=>{
  const {picker,status,result,change}=await pickerFixture(t,true);
  let released, handedOff=0;
  const gate=new Promise(resolve=>{released=resolve;});
  result.then(()=>handedOff++);
  picker.files=[{arrayBuffer:async()=>{await gate;return Uint8Array.of(1).buffer;}}];
  const pending=change();
  picker.files=[];
  released();
  await pending;
  assert.equal(handedOff,0);
  assert.match(status.textContent,/selection changed/i);
  assert.equal(picker.disabled,false);
  picker.files=[{arrayBuffer:async()=>Uint8Array.of(8).buffer}];
  await change();
  assert.deepEqual(await result,Uint8Array.of(8));
});

test('actual private original-folder picker retry hands off the exact verified guarded package once', {skip:!process.env.COLDITZ_ORIGINAL_FOLDER}, async t=>{
  const {picker,status,listeners,result,change}=await pickerFixture(t);
  const root=process.env.COLDITZ_ORIGINAL_FOLDER;
  let unrelatedReads=0, reads=0;
  const unrelated={webkitRelativePath:'original/private.txt',size:1,arrayBuffer:async()=>{unrelatedReads++;throw Error('private file');}};
  picker.files=[unrelated];
  await change();
  assert.match(status.textContent,/Folder rejected/);
  assert.equal(picker.disabled,false);
  picker.files=[...await Promise.all(sourceFiles.map(async spec=>{
    const data=await readFile(join(root,spec.path));
    return {webkitRelativePath:'original/'+spec.path,size:data.length,arrayBuffer:async()=>{
      reads++;return data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
    }};
  })),unrelated];
  await change();
  const actual=Buffer.from(await result);
  const expected=await buildLocalGamePackage(root,{experimentalDropGuard:true});
  assert.deepEqual(actual,expected);
  assert.equal(reads,48);
  assert.equal(unrelatedReads,0);
  assert.equal(listeners.size,0);
  assert.equal(picker.files.length,0);
  assert.equal(picker.disabled,true);
  picker.disabled=false;
  picker.files=[unrelated];
  await change();
  assert.equal(unrelatedReads,0);
  assert.match(status.textContent,/Verified local files/);
});

test('private folder picker fails closed on pagehide during verification; no stale handoff after restore', async t=>{
  const {picker,status,listeners,result,change,lifecycle}=await pickerFixture(t,true);
  let reads=0, release;
  const gate=new Promise(resolve=>{release=resolve;});
  const outcome=result.then(bytes=>({bytes}),error=>({error}));
  picker.files=[{arrayBuffer:async()=>{reads++;await gate;return Uint8Array.of(1,2,3).buffer;}}];
  const pending=change();
  lifecycle.dispatchEvent(new Event('pagehide'));
  lifecycle.dispatchEvent(new Event('pageshow'));
  release();
  await pending;
  const settled=await outcome;
  assert.match(settled.error?.message??'',/interrupted/i);
  assert.equal(settled.bytes,undefined);
  assert.equal(picker.disabled,true);
  assert.equal(picker.files.length,0);
  assert.equal(listeners.size,0);
  assert.match(status.textContent,/interrupted/i);
  picker.disabled=false;
  picker.files=[{arrayBuffer:async()=>{reads++;throw Error('stale selection');}}];
  await change();
  assert.equal(reads,1);
});

test('private folder picker pagehide before selection is terminal, even on restored document',async t=>{
  const {picker,status,listeners,result,change,lifecycle}=await pickerFixture(t,true);
  const outcome=result.then(bytes=>({bytes}),error=>({error}));
  lifecycle.dispatchEvent(new Event('pagehide'));
  lifecycle.dispatchEvent(new Event('pageshow'));
  let reads=0;
  picker.disabled=false;
  picker.files=[{arrayBuffer:async()=>{reads++;return Uint8Array.of(1).buffer;}}];
  await change();
  const settled=await outcome;
  assert.match(settled.error?.message??'',/interrupted/i);
  assert.equal(reads,0);
  assert.equal(listeners.size,0);
  assert.match(status.textContent,/interrupted/i);
});

test('pagehide during genuine original-folder read rejects the entire private handoff', {skip:!process.env.COLDITZ_ORIGINAL_FOLDER},async t=>{
  const {picker,status,listeners,result,change,lifecycle}=await pickerFixture(t);
  const root=process.env.COLDITZ_ORIGINAL_FOLDER;
  let reads=0,release;
  const gate=new Promise(resolve=>{release=resolve;});
  const outcome=result.then(bytes=>({bytes}),error=>({error}));
  picker.files=await Promise.all(sourceFiles.map(async(spec,i)=>{
    const b=await readFile(join(root,spec.path));
    return {webkitRelativePath:'original/'+spec.path,size:b.length,arrayBuffer:async()=>{
      reads++;if(i===0) await gate;return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
    }};
  }));
  const pending=change();
  assert.equal(reads,1);
  lifecycle.dispatchEvent(new Event('pagehide'));
  const settled=await outcome;
  assert.match(settled.error?.message??'',/interrupted/i);
  assert.equal(settled.bytes,undefined);
  assert.equal(picker.files.length,0);
  assert.equal(listeners.size,0);
  release();
  await pending;
  assert.equal(reads,1);
  assert.equal(picker.disabled,true);
  assert.match(status.textContent,/interrupted/i);
});

test('document freeze/resume during in-flight private picker read refuses stale handoff', async t=>{
  const {picker,status,listeners,result,change,doc}=await pickerFixture(t,true);
  let reads=0,release;
  const gate=new Promise(resolve=>{release=resolve;});
  const outcome=result.then(bytes=>({bytes}),error=>({error}));
  picker.files=[{arrayBuffer:async()=>{reads++;await gate;return Uint8Array.of(1,2,3).buffer;}}];
  const pending=change();
  assert.equal(reads,1);
  doc.dispatchEvent(new Event('freeze'));
  doc.dispatchEvent(new Event('resume'));
  release();
  await pending;
  const settled=await outcome;
  assert.match(settled.error?.message??'',/interrupted/i);
  assert.equal(settled.bytes,undefined);
  assert.equal(picker.disabled,true);
  assert.equal(picker.files.length,0);
  assert.equal(listeners.size,0);
  assert.match(status.textContent,/interrupted/i);
  picker.disabled=false;
  picker.files=[{arrayBuffer:async()=>{reads++;throw Error('stale selection');}}];
  await change();
  assert.equal(reads,1);
});

test('freeze before selection requires a fresh private document rather than a restored picker', async t=>{
  const {picker,status,listeners,result,change,doc}=await pickerFixture(t,true);
  const outcome=result.then(bytes=>({bytes}),error=>({error}));
  doc.dispatchEvent(new Event('freeze'));
  doc.dispatchEvent(new Event('resume'));
  let reads=0;
  picker.disabled=false;
  picker.files=[{arrayBuffer:async()=>{reads++;return Uint8Array.of(1).buffer;}}];
  await change();
  const settled=await outcome;
  assert.match(settled.error?.message??'',/interrupted/i);
  assert.equal(reads,0);
  assert.equal(listeners.size,0);
  assert.match(status.textContent,/interrupted/i);
});

test('document freeze during genuine original-folder read stops reads and refuses old package',{skip:!process.env.COLDITZ_ORIGINAL_FOLDER},async t=>{
  const {picker,status,listeners,result,change,doc}=await pickerFixture(t);
  const root=process.env.COLDITZ_ORIGINAL_FOLDER;
  let reads=0,release;
  const gate=new Promise(resolve=>{release=resolve;});
  const outcome=result.then(bytes=>({bytes}),error=>({error}));
  picker.files=await Promise.all(sourceFiles.map(async(spec,i)=>{
    const b=await readFile(join(root,spec.path));
    return {webkitRelativePath:'original/'+spec.path,size:b.length,arrayBuffer:async()=>{
      reads++;if(i===0) await gate;return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
    }};
  }));
  const pending=change();
  assert.equal(reads,1);
  doc.dispatchEvent(new Event('freeze'));
  doc.dispatchEvent(new Event('resume'));
  release();
  await pending;
  const settled=await outcome;
  assert.match(settled.error?.message??'',/interrupted/i);
  assert.equal(settled.bytes,undefined);
  assert.equal(reads,1);
  assert.equal(picker.disabled,true);
  assert.equal(picker.files.length,0);
  assert.equal(listeners.size,0);
  assert.match(status.textContent,/interrupted/i);
});

test('private silent picker reset stops further genuine original reads before rejecting handoff', {skip:!process.env.COLDITZ_ORIGINAL_FOLDER},async t=>{
  const {picker,status,result,change}=await pickerFixture(t);
  const root=process.env.COLDITZ_ORIGINAL_FOLDER;
  let reads=0,release,handoffs=0;
  const gate=new Promise(resolve=>{release=resolve;});
  const files=await Promise.all(sourceFiles.map(async spec=>{
    const b=await readFile(join(root,spec.path));
    return {webkitRelativePath:'original/'+spec.path,size:b.length,arrayBuffer:async()=>{
      reads++;if(reads===1)await gate;return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
    }};
  }));
  result.then(()=>handoffs++);
  picker.files=files;const pending=change();assert.equal(reads,1);
  picker.value=''; // deliberately no change event
  release();await pending;
  assert.equal(reads,1);assert.equal(handoffs,0);
  assert.match(status.textContent,/selection changed/i);assert.equal(picker.disabled,false);
  picker.files=files;await change();const bytes=await result;
  assert.equal(reads,49);assert.equal(handoffs,1);
  assert.equal(sha(bytes),'bd8dee937f2dab2b2280cde4d90f35d1c2fd0f95046268c9c1dfd494d5a38c0a');
});
