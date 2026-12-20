import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { deriveLocalFolderRuntime } from '../scripts/colditz-local-shell.mjs';
import { launchLocalRuntime, readPinnedRuntime } from '../scripts/colditz-runtime-host.mjs';
const sha = input => createHash('sha256').update(input).digest('hex');

test('local-only mode rejects unpinned shell and never falls back to server app bytes', async () => {
  const files = new Map([['boxedwine.html',Buffer.from('synthetic html')],['boxedwine-shell.js',Buffer.from('synthetic shell')]]);
  assert.throws(()=>deriveLocalFolderRuntime(files), /exact pinned upstream/);
  await assert.rejects(launchLocalRuntime({files,rootName:'root.zip'}, null, {browserLocalFolder:true,experimentalAudio:true}), /exact pinned upstream/);
});

test('local-only browser picker is explicit, single use, and has no network transport',async()=>{
  const source = await readFile(new URL('../scripts/colditz-browser-local-folder.mjs',import.meta.url),'utf8');
  assert.match(source,/picker\.addEventListener\('change'/);
  assert.match(source,/await prepareFolder\(files\)/);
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
  const pilot=await launchLocalRuntime(runtime,null,{browserLocalFolder:true,experimentalAudio:true});
  t.after(()=>pilot.close());
  const url=new URL(pilot.url);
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
