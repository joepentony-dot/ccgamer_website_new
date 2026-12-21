import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm, readFile, symlink, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { derivePinnedWorklet, workletName, workletSHA, primedWorkletSHA } from '../scripts/colditz-audio-worklet.mjs';
import { readPinnedRuntime, launchLocalRuntime, buildLocalGamePackage, readOpenedExactBytes, readLocalRuntimeManifest } from '../scripts/colditz-runtime-host.mjs';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const fixture = {
  'boxedwine.html': Buffer.from('<!doctype html><title>synthetic fixture — not a runtime</title>'),
  'boxedwine.js': Buffer.from('// synthetic test fixture'),
  'boxedwine.wasm': Buffer.from([0,97,115,109,1,0,0,0]),
  'root.zip': Buffer.from('synthetic root, not Wine')
};
async function makeFixture(t) {
  const dir = await mkdtemp(join(tmpdir(),'ccg-colditz-test-'));
  t.after(() => rm(dir,{recursive:true,force:true}));
  const files = [];
  for (const [path,bytes] of Object.entries(fixture)) {
    await writeFile(join(dir,path),bytes);
    files.push({path,size:bytes.length,sha256:sha(bytes)});
  }
  return {dir,manifest:{schema:1, mode:'single-threaded-non-jit', source:'https://github.com/danoon2/Boxedwine',
    revision:'0'.repeat(40),root:'root.zip',files}};
}

test('exact runtime manifest rejects tampering, unpinned and reserved files',async t=>{
  const {dir,manifest}=await makeFixture(t);
  assert.equal((await readPinnedRuntime(dir,manifest)).files.size,4);
  await assert.rejects(readPinnedRuntime(dir,{...manifest,revision:'master'}),/exact reviewed/);
  await assert.rejects(readPinnedRuntime(dir,{...manifest,mode:'jit'}),/exact reviewed/);
  await assert.rejects(readPinnedRuntime(dir,{...manifest,root:'../root.zip'}),/exact reviewed/);
  await assert.rejects(readPinnedRuntime(dir,{...manifest,files:[...manifest.files,manifest.files[0]]}),/Invalid runtime/);
  await assert.rejects(readPinnedRuntime(dir,{...manifest,files:[...manifest.files,{...manifest.files[0],path:'ccg-colditz-private.zip'}]}),/Invalid runtime/);
  await assert.rejects(readPinnedRuntime(dir,{...manifest,files:[...manifest.files,{...manifest.files[0],path:workletName}]}),/Invalid runtime/);
  await assert.rejects(readPinnedRuntime(dir,{...manifest,files:[...manifest.files,{...manifest.files[0],path:'../outside.js'}]}),/Invalid runtime/);
  await assert.rejects(readPinnedRuntime(dir,{...manifest,files:[...manifest.files,{...manifest.files[0],path:'missing.js',size:400*1024*1024}]}),/budget/);
  const first=manifest.files[0];
  await writeFile(join(dir,first.path),Buffer.alloc(first.size,42));
  await assert.rejects(readPinnedRuntime(dir,manifest),/digest mismatch/);
});

test('symlink aliases are refused rather than serving other local files', {skip:process.platform==='win32'},async t=>{
  const {dir,manifest}=await makeFixture(t);
  await symlink(join(dir,'boxedwine.js'),join(dir,'alias.js'));
  await assert.rejects(readPinnedRuntime(dir,{...manifest,files:[...manifest.files,{...manifest.files[1],path:'alias.js'}]}),/escapes or aliases/);
});

test('opened-file reads are exact, bounded and reject truncation, growth and metadata changes',async()=>{
  // Deliberately synthetic handle: force short reads and mutations without
  // gambling on a filesystem race, and count the actual requested ranges.
  const size=2*1024*1024+17;
  const expected=Buffer.alloc(size,91);
  const info={isFile:()=>true,size,dev:1,ino:2,mtimeMs:3,ctimeMs:4};
  for(const scenario of ['valid','short','grown','mutated','replaced','not-file','wrong-size']){
    const requests=[];
    const initial=scenario==='not-file'?{...info,isFile:()=>false}:scenario==='wrong-size'?{...info,size:size+1}:info;
    const handle={
      async read(buffer,offset,length,position){
        requests.push([position,length]);
        assert(length<=1024*1024);
        assert(position+length<=size+1);
        if(position===size){
          if(scenario==='grown'){buffer[offset]=7;return {bytesRead:1}}
          return {bytesRead:0};
        }
        if(scenario==='short'&&position>=65536)return {bytesRead:0};
        const count=Math.min(length,65536,size-position);
        expected.copy(buffer,offset,position,position+count);
        return {bytesRead:count};
      },
      async stat(){return scenario==='mutated'?{...info,mtimeMs:8}:scenario==='replaced'?{...info,ino:9}:info}
    };
    if(scenario==='valid'){
      assert.deepEqual(await readOpenedExactBytes(handle,size,'fixture',initial),expected);
      assert.deepEqual(requests.at(-1),[size,1]);
      assert(requests.length>3,'short reads must be completed');
    }else{
      await assert.rejects(readOpenedExactBytes(handle,size,'fixture',initial),/Local file (changed|size\/type mismatch)/);
      if(scenario==='not-file'||scenario==='wrong-size')assert.equal(requests.length,0);
    }
  }
});

test('local runtime rejects wrong-size files and nonregular opened objects',async t=>{
  const {dir,manifest}=await makeFixture(t);
  const path=join(dir,'boxedwine.js');
  await writeFile(path,Buffer.alloc(fixture['boxedwine.js'].length+1));
  await assert.rejects(readPinnedRuntime(dir,manifest),/size\/type mismatch/);
  await rm(path);await mkdir(path);
  await assert.rejects(readPinnedRuntime(dir,manifest));
  if(process.platform==='linux'){
    await rm(path,{recursive:true});
    execFileSync('mkfifo',[path]);
    // The no-block descriptor permits a prompt rejection without reading
    // from or requiring a writer on the FIFO.
    await assert.rejects(readPinnedRuntime(dir,manifest),/size\/type mismatch/);
  }
});

test('private runtime manifest is bounded before JSON parsing',async t=>{
  const {dir,manifest}=await makeFixture(t);
  const path=join(dir,'manifest.json');
  await writeFile(path,JSON.stringify(manifest));
  assert.deepEqual(await readLocalRuntimeManifest(path),manifest);
  await writeFile(path,Buffer.alloc(128*1024+1,32));
  await assert.rejects(readLocalRuntimeManifest(path),/Invalid manifest size/);
  await writeFile(path,'');
  await assert.rejects(readLocalRuntimeManifest(path),/Invalid manifest size/);
  await writeFile(path,'{"schema":');
  await assert.rejects(readLocalRuntimeManifest(path),SyntaxError);
  if(process.platform==='linux'){
    await rm(path);await symlink(join(dir,'boxedwine.js'),path);
    await assert.rejects(readLocalRuntimeManifest(path),error=>error.code==='ELOOP');
    await rm(path);execFileSync('mkfifo',[path]);
    await assert.rejects(readLocalRuntimeManifest(path),/Invalid manifest size\/type/);
  }
});

test('private loopback startup contract, memory-only flags, exact bytes and request boundaries',async t=>{
  const {dir,manifest}=await makeFixture(t);
  const zip=Buffer.from('harmless synthetic application ZIP fixture');
  const handle=await launchLocalRuntime(await readPinnedRuntime(dir,manifest),zip);
  t.after(()=>handle.close());
  const url=new URL(handle.url);
  assert.equal(url.hostname,'127.0.0.1');
  assert.equal(url.searchParams.get('root'),'root.zip');
  assert.equal(url.searchParams.get('app'),'ccg-colditz-private.zip');
  assert.equal(url.searchParams.get('p'),'COLDITZ_ALL_ITEMS_FIXED.EXE');
  assert.equal(url.searchParams.get('w'),'c:/files');
  assert.equal(url.searchParams.get('storage'),'memory');
  assert.equal(url.searchParams.get('rootfs'),'memory');
  assert.equal(url.searchParams.get('network'),'off');
  assert.equal(url.searchParams.get('jit-record'),'false');
  assert.equal(url.searchParams.get('auto'),'false');
  assert.equal(url.searchParams.get('wine-override'),'nomono');
  assert(!url.search.includes(zip.toString()));
  const app=new URL('ccg-colditz-private.zip',url);
  const response=await fetch(url);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal(response.headers.get('referrer-policy'),'no-referrer');
  assert.equal(response.headers.get('cross-origin-embedder-policy'),'require-corp');
  assert.match(response.headers.get('content-security-policy'),/connect-src 'self'/);
  assert.equal(await response.text(),fixture['boxedwine.html'].toString());
  assert.deepEqual(Buffer.from(await (await fetch(app)).arrayBuffer()),zip);
  const partial=await fetch(app,{headers:{Range:'bytes=0-4'}});
  assert.equal(partial.status,206);
  assert.equal(await partial.text(),zip.subarray(0,5).toString());
  assert.equal(partial.headers.get('content-range'),`bytes 0-4/${zip.length}`);
  assert.equal((await fetch(app,{headers:{Range:'bytes=900-'}})).status,416);
  const head=await fetch(app,{method:'HEAD'});
  assert.equal(Number(head.headers.get('content-length')),zip.length);
  assert.equal(await head.text(),'');
  assert.equal((await fetch(app,{headers:{Origin:'https://example.invalid'}})).status,403);
  assert.equal((await fetch(app,{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
  assert.equal((await fetch(app,{method:'POST'})).status,405);
  const changed=new URL(url);
  changed.searchParams.set('storage','indexeddb');
  assert.equal((await fetch(changed)).status,403);
  changed.searchParams.set('storage','memory');
  changed.searchParams.set('network','true');
  assert.equal((await fetch(changed)).status,403);
  assert.equal((await fetch(new URL('not-allowlisted.js',url))).status,404);
  assert.equal((await fetch(new URL(workletName,url))).status,404);
  assert.equal((await fetch(url.origin+'/ccg-colditz-private.zip')).status,404);
  assert.equal((await fetch(new URL('%2e%2e/ccg-colditz-private.zip',url))).status,404);
  assert.equal((await fetch(new URL('boxedwine.wasm',url))).headers.get('content-type'),'application/wasm');
});

test('local game package byte-for-byte matches already verified private ZIP', {skip:!process.env.COLDITZ_ORIGINAL_FOLDER},async()=>{
  const output=await buildLocalGamePackage(process.env.COLDITZ_ORIGINAL_FOLDER);
  assert(output.length>1000000);
  assert.equal(output.readUInt32LE(0),0x04034b50);
  if(process.env.COLDITZ_TEST_ZIP) assert.deepEqual(output,await readFile(process.env.COLDITZ_TEST_ZIP));
});

test('experimental audio fails closed for non-official engine bytes', async t=>{
  const {dir,manifest}=await makeFixture(t);
  const runtime=await readPinnedRuntime(dir,manifest);
  assert.throws(()=>derivePinnedWorklet(Buffer.alloc(305828)),/exact official/);
  await assert.rejects(launchLocalRuntime(runtime,Buffer.from('fixture'),{experimentalAudio:true}),/exact official/);
});

test('actual pinned upstream worklet is exact and same-origin only', {skip:!process.env.COLDITZ_VERIFIED_ENGINE},async t=>{
  const {dir,manifest}=await makeFixture(t);
  const original=await readFile(process.env.COLDITZ_VERIFIED_ENGINE);
  const module=derivePinnedWorklet(original);
  assert.equal(module.length,3288);
  assert.equal(sha(module),workletSHA);
  const tampered=Buffer.from(original);tampered[0]^=1;
  assert.throws(()=>derivePinnedWorklet(tampered),/exact official/);
  const runtime=await readPinnedRuntime(dir,manifest);
  runtime.files.set('boxedwine.js',original);
  const handle=await launchLocalRuntime(runtime,Buffer.from('fixture'),{experimentalAudio:true});
  t.after(()=>handle.close());
  const moduleURL=new URL(workletName,handle.url);
  const res=await fetch(moduleURL);
  assert.equal(res.status,200);
  assert.equal(sha(Buffer.from(await res.arrayBuffer())),workletSHA);
  assert.match(res.headers.get('content-security-policy'),/script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval';/);
  assert.equal((await fetch(moduleURL,{headers:{Origin:'https://example.invalid'}})).status,403);
});

test('actual bounded-prime derivative is pinned independently with unchanged same-origin CSP', {skip:!process.env.COLDITZ_PRIMED_ENGINE}, async t=>{
  const engine=await readFile(process.env.COLDITZ_PRIMED_ENGINE);
  const module=derivePinnedWorklet(engine);
  assert.equal(module.length,3288);assert.equal(sha(module),primedWorkletSHA);
  assert.notEqual(sha(module),workletSHA);
  const tampered=Buffer.from(engine);tampered[0]^=1;
  assert.throws(()=>derivePinnedWorklet(tampered),/exact official/);
  const {dir,manifest}=await makeFixture(t);
  const runtime=await readPinnedRuntime(dir,manifest);
  runtime.files.set('boxedwine.js',engine);
  const handle=await launchLocalRuntime(runtime,Buffer.from('fixture'),{experimentalAudio:true});
  t.after(()=>handle.close());
  const res=await fetch(new URL(workletName,handle.url));
  assert.equal(res.status,200);assert.equal(sha(Buffer.from(await res.arrayBuffer())),primedWorkletSHA);
  assert.match(res.headers.get('content-security-policy'),/script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval';/);
});
