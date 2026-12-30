import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm, readFile, symlink, mkdir } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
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

test('the developer runtime reader retains the initially selected manifest across asynchronous file reads', async t=>{
  const {dir,manifest}=await makeFixture(t);
  const replacement=Buffer.from('alternative synthetic fixture, not the selected runtime');
  await writeFile(join(dir,'other.js'),replacement);
  await writeFile(join(dir,'other.zip'),replacement);
  const expectedRoot=manifest.root;
  // The selected digest/filename must not change while realpath/open/read
  // are pending. A mutable programmatic manifest is not a new approval.
  const pending=readPinnedRuntime(dir,manifest);
  const js=manifest.files.find(entry=>entry.path==='boxedwine.js');
  Object.assign(js,{path:'other.js',size:replacement.length,sha256:sha(replacement)});
  manifest.files=manifest.files.filter(entry=>entry.path!==expectedRoot);
  manifest.files.push({path:'other.zip',size:replacement.length,sha256:sha(replacement)});
  manifest.root='other.zip';
  const result=await pending;
  assert.equal(result.rootName,expectedRoot);
  assert.deepEqual([...result.files.keys()],Object.keys(fixture));
  for(const [name,bytes] of Object.entries(fixture))assert.deepEqual(result.files.get(name),bytes);
});

test('the manifest is fully bounded and validated before opening any runtime member', async t=>{
  const {dir,manifest}=await makeFixture(t);
  const missing={...manifest.files[0],path:'absent.html'};
  const oversized={path:'too-large.js',size:400*1024*1024,sha256:'0'.repeat(64)};
  await assert.rejects(readPinnedRuntime(dir,{...manifest,files:[missing,...manifest.files.slice(1),oversized]}),/budget/);
  await assert.rejects(readPinnedRuntime(dir,{...manifest,files:[missing,...manifest.files.slice(1),{...manifest.files[1]}]}),/Invalid runtime file entry/);
});

test('browser-local manifest rejects a self-pinned substitute before any runtime read', async t=>{
  const {dir,manifest}=await makeFixture(t);
  // The generic developer reader deliberately supports synthetic manifests;
  // browser-local original-game rehearsal must not equate one with a
  // previously observed complete runtime identity.
  assert.equal((await readPinnedRuntime(dir,manifest)).files.size,4);
  await assert.rejects(readPinnedRuntime(dir,manifest,{browserLocalFolder:true}),
    /exact recorded browser-local runtime/);
});

test('browser-local candidate comparison snapshots each independently recorded pin', async t=>{
  const {dir}=await makeFixture(t);
  const candidate=JSON.parse(await readFile(new URL(
    '../docs/ai-work/colditz-boxedwine-164-keypad-audio220-candidate.json',import.meta.url),'utf8'));
  // The runtime files are intentionally synthetic. Reaching the actual
  // file verifier rather than failing record comparison proves this exact
  // candidate was selected; it is not a positive real-runtime launch.
  const pending=readPinnedRuntime(dir,candidate,{browserLocalFolder:true});
  candidate.files[0].sha256='0'.repeat(64);
  candidate.files[0].size=1;
  await assert.rejects(pending,/Local file size\/type mismatch|ENOENT/);

  // Conversely, an initially substituted pin must not be legitimised by
  // restoring it while the trusted candidate records load.
  const original=JSON.parse(await readFile(new URL(
    '../docs/ai-work/colditz-boxedwine-164-keypad-audio220-candidate.json',import.meta.url),'utf8'));
  const saved=original.files[0].sha256;
  original.files[0].sha256='0'.repeat(64);
  const rejected=readPinnedRuntime(dir,original,{browserLocalFolder:true});
  original.files[0].sha256=saved;
  await assert.rejects(rejected,/exact recorded browser-local runtime/);
});

test('browser-local CLI refuses substitute manifests without a listening URL', async t=>{
  const {dir,manifest}=await makeFixture(t);
  const path=join(dir,'manifest.json');
  await writeFile(path,JSON.stringify(manifest));
  const host=new URL('../scripts/colditz-runtime-host.mjs',import.meta.url);
  const result=spawnSync(process.execPath,[fileURLToPath(host),
    '--reviewed-runtime-browser-folder-rehearsal',dir,path],
    {encoding:'utf8',timeout:5000});
  assert.equal(result.error,undefined);
  assert.equal(result.status,1);
  assert.match(result.stderr,/exact recorded browser-local runtime/);
  assert.doesNotMatch(result.stdout,/http:\/\/127\.0\.0\.1:/);
});

test('browser-local manifest accepts only whole recorded bundles, never mixed candidates', async t=>{
  const {dir}=await makeFixture(t);
  const loadCandidate = async name => JSON.parse(await readFile(new URL(
    '../docs/ai-work/colditz-boxedwine-164-keypad-'+name+'-candidate.json',import.meta.url),'utf8'));
  const prime = await loadCandidate('audio-prime');
  const latest = await loadCandidate('audio220');
  // The metadata-only positive control reaches the real reader (fixture
  // bytes are intentionally not the runtime). No native launch is claimed.
  for (const candidate of [prime,latest,{...latest,files:[...latest.files].reverse()}])
    await assert.rejects(readPinnedRuntime(dir,candidate,{browserLocalFolder:true}),
      /Local file size\/type mismatch|ENOENT/);
  const replace = (candidate,name,entry)=>({...candidate,files:candidate.files.map(
    f=>f.path===name?entry:f)});
  const wasm = latest.files.find(f=>f.path==='boxedwine.wasm');
  const primeWasm = prime.files.find(f=>f.path==='boxedwine.wasm');
  const rejected=[
    replace(latest,'boxedwine.wasm',{...wasm,sha256:'0'.repeat(64)}),
    replace(latest,'boxedwine.wasm',primeWasm),
    {...latest,revision:'0'.repeat(40)},
    {...latest,root:'root.zip'},
    {...latest,files:latest.files.filter(f=>f.path!=='fsfs.js')},
    {...latest,files:[...latest.files,{path:'extra.js',size:8,sha256:'0'.repeat(64)}]},
    {...latest,files:[...latest.files,latest.files[0]]}
  ];
  for (const candidate of rejected)
    await assert.rejects(readPinnedRuntime(dir,candidate,{browserLocalFolder:true}),
      /exact recorded browser-local runtime/);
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

test('private host serves a stable byte snapshot despite caller mutation during and after startup',async t=>{
  const {dir,manifest}=await makeFixture(t);
  const runtime=await readPinnedRuntime(dir,manifest);
  const zip=Buffer.from('synthetic private application fixture');
  const originalZip=Buffer.from(zip);
  const html=runtime.files.get('boxedwine.html');
  const engine=runtime.files.get('boxedwine.js');
  const wasm=runtime.files.get('boxedwine.wasm');
  const root=runtime.files.get('root.zip');
  const launching=launchLocalRuntime(runtime,zip);
  // Act before the listening promise resolves. Map-only cloning is not
  // sufficient: mutable Buffer storage may still alias the caller's data.
  html.fill(0);
  engine.fill(1);
  zip.fill(2);
  const handle=await launching;
  t.after(()=>handle.close());
  // The runtime object and its original buffer views remain caller-owned
  // and may be changed after launch too.
  runtime.rootName='changed.zip';
  runtime.files.clear();
  wasm.fill(3);
  root.fill(4);
  const url=new URL(handle.url);
  assert.equal(url.searchParams.get('root'),'root.zip');
  for(const [name,expected] of Object.entries(fixture)){
    const asset=name==='boxedwine.html'?url:new URL(name,url);
    const result=await fetch(asset);
    assert.equal(result.status,200);
    assert.deepEqual(Buffer.from(await result.arrayBuffer()),expected,name);
  }
  const app=new URL('ccg-colditz-private.zip',url);
  const partial=await fetch(app,{headers:{Range:'bytes=2-9'}});
  assert.equal(partial.status,206);
  assert.deepEqual(Buffer.from(await partial.arrayBuffer()),originalZip.subarray(2,10));
  assert.deepEqual(Buffer.from(await (await fetch(app)).arrayBuffer()),originalZip);
});

test('programmatic private startup rejects invalid buffers and aggregate oversize before listening',async()=>{
  const app=Buffer.from('synthetic app');
  const shared=Buffer.alloc(4*1024*1024);
  // Only one 4 MiB fixture allocated; the 97 views would exceed the existing
  // 384 MiB runtime budget if each were copied. Reject before making copies.
  const over=new Map(Array.from({length:97},(_,i)=>['part-'+i+'.bin',shared]));
  const cases=[
    [{rootName:'root.zip',files:over},app,/memory budget/],
    [{rootName:'root.zip',files:new Map([['boxedwine.html','not a byte buffer']])},app,/runtime snapshot/],
    [{rootName:'root.zip',files:new Map(Object.entries(fixture))},new Uint8Array(4),/application snapshot/]
  ];
  for(const [runtime,application,expected] of cases)
    await assert.rejects(async()=>{
      const handle=await launchLocalRuntime(runtime,application);
      await handle.close(); // Ensure unexpected success cannot leak a listener.
    },expected);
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

test('private recovery audit reports every pinned member without starting a runtime', async t=>{
  const {dir}=await makeFixture(t);
  // Only production-recorded metadata is accepted. These files are not
  // actual runtime bytes: missing, size-mismatched and same-size corrupt
  // members must all be reported in one read-only visit.
  const candidate=JSON.parse(await readFile(new URL(
    '../docs/ai-work/colditz-boxedwine-164-keypad-audio220-candidate.json',import.meta.url),'utf8'));
  const {auditRecordedBrowserRuntime}=await import('../scripts/colditz-runtime-host.mjs');
  const wrong= candidate.files.find(f=>f.path==='boxedwine.js');
  await writeFile(join(dir,wrong.path),Buffer.alloc(wrong.size,42));
  const report=await auditRecordedBrowserRuntime(dir,candidate);
  assert.equal(report.byteIdentityComplete,false);
  assert.equal(report.variant,candidate.variant);
  assert.deepEqual(report.files.map(f=>f.path),candidate.files.map(f=>f.path));
  const byName=Object.fromEntries(report.files.map(f=>[f.path,f.status]));
  assert.equal(byName['boxedwine.html'],'unverified');
  assert.equal(byName['boxedwine.js'],'digest-mismatch');
  assert.equal(byName['boxedwine.wasm'],'unverified');
  assert.equal(byName['boxedwine-shell.js'],'missing');
  assert.equal(byName[candidate.root],'missing');
  assert.equal(byName['fsfs.js'],'missing');
  assert.equal(byName['boxedwine.css'],'missing');
  assert.equal(await readFile(join(dir,wrong.path)).then(sha),sha(Buffer.alloc(wrong.size,42)));
  // Reject arbitrary caller-generated pins even if those bytes exist.
  const substitute={...candidate,files:candidate.files.map(f=>f.path===wrong.path?
    {...f,sha256:sha(Buffer.alloc(f.size,42))}:f)};
  await assert.rejects(auditRecordedBrowserRuntime(dir,substitute),/exact recorded browser-local runtime/);
});

test('private recovery audit CLI fails closed on incomplete files without exposing private paths or a URL', async t=>{
  const {dir}=await makeFixture(t);
  const candidate=fileURLToPath(new URL(
    '../docs/ai-work/colditz-boxedwine-164-keypad-audio220-candidate.json',import.meta.url));
  const host=fileURLToPath(new URL('../scripts/colditz-runtime-host.mjs',import.meta.url));
  const result=spawnSync(process.execPath,[host,'--audit-recorded-browser-runtime',dir,candidate],
    {encoding:'utf8',timeout:5000});
  assert.equal(result.error,undefined);
  assert.equal(result.status,1);
  assert.doesNotMatch(result.stdout,/http:\/\/127\.0\.0\.1:/);
  assert(!result.stdout.includes(dir));
  const report=JSON.parse(result.stdout);
  assert.equal(report.byteIdentityComplete,false);
  assert.equal(report.files.length,7);
  assert(report.files.every(f=>['path','status'].every(k=>Object.hasOwn(f,k))));
  assert(!report.files.some(f=>f.status==='verified'));
});

test('private recovery audit uses recorded entry snapshot rather than rereading caller-controlled manifest', async t=>{
  const {dir}=await makeFixture(t);
  const candidate=JSON.parse(await readFile(new URL(
    '../docs/ai-work/colditz-boxedwine-164-keypad-audio220-candidate.json',import.meta.url),'utf8'));
  const {auditRecordedBrowserRuntime}=await import('../scripts/colditz-runtime-host.mjs');
  // Programmatic callers can expose a mutable object instead of parsed JSON.
  // A manifest that changes after comparison must not redirect the exact
  // verifier to any other local file or produce a false complete receipt.
  const bytes=Buffer.from('synthetic non-runtime file');
  const extra={path:'not-a-runtime.txt',size:bytes.length,sha256:sha(bytes)};
  await writeFile(join(dir,extra.path),bytes);
  let accesses=0;
  const caller={...candidate};
  Object.defineProperty(caller,'files',{enumerable:true,get(){
    return ++accesses<=4 ? candidate.files : [extra];
  }});
  const report=await auditRecordedBrowserRuntime(dir,caller);
  assert.equal(report.byteIdentityComplete,false);
  assert.deepEqual(report.files.map(f=>f.path),candidate.files.map(f=>f.path));
  assert(!report.files.some(f=>f.path===extra.path));
});

test('browser-local launch reader also uses the validated recorded snapshot', async t=>{
  const {dir}=await makeFixture(t);
  const candidate=JSON.parse(await readFile(new URL(
    '../docs/ai-work/colditz-boxedwine-164-keypad-audio220-candidate.json',import.meta.url),'utf8'));
  const bytes=Buffer.from('synthetic non-runtime file');
  const extra={path:'not-a-runtime.txt',size:bytes.length,sha256:sha(bytes)};
  await writeFile(join(dir,extra.path),bytes);
  let accesses=0;
  const caller={...candidate};
  Object.defineProperty(caller,'files',{enumerable:true,get(){
    // Three initial shape reads and four exact-manifest comparison reads.
    return ++accesses<=7 ? candidate.files : [extra];
  }});
  // The recorded first member is deliberately the wrong length. The
  // verifier must fail there, not accept the later caller-controlled list.
  await assert.rejects(readPinnedRuntime(dir,caller,{browserLocalFolder:true}),
    /Local file size\/type mismatch: boxedwine.html/);
});

test('private resumption recovery locates a renamed exact checkpoint without reading or exposing unrelated paths', async t=>{
  const {dir}=await makeFixture(t);
  const candidate=JSON.parse(await readFile(new URL(
    '../docs/ai-work/colditz-boxedwine-164-keypad-audio220-candidate.json',import.meta.url),'utf8'));
  const {locateRecordedResumptionFiles}=await import('../scripts/colditz-runtime-host.mjs');
  // Synthetic byte fixture only: the digest is deliberately not a claimed
  // Colditz game-generated save. The same exact pin lookup applies to both
  // the independently recorded runtime entries and the selected save SHA.
  const save=Buffer.alloc(100202,13);
  const renamed=join(dir,'download (2).bin');
  const wrong=join(dir,'same-sized-other.bin');
  const alias=join(dir,'alias');
  const nested=join(dir,'nested');
  const ancestorAlias=join(dir,'ancestor-alias');
  const unrelated=join(dir,'unrelated.txt');
  await writeFile(renamed,save);
  await writeFile(wrong,Buffer.alloc(save.length,12));
  await writeFile(unrelated,'do not read unrelated sizes');
  await symlink(renamed,alias);
  await mkdir(nested);
  await writeFile(join(nested,'same-bytes'),save);
  await symlink(nested,ancestorAlias);
  const inputs=[wrong,renamed,unrelated,alias,dir,join(dir,'absent'),join(ancestorAlias,'same-bytes'),join(nested,'same-bytes')];
  const report=await locateRecordedResumptionFiles(candidate,sha(save),inputs);
  assert.equal(report.allPinsLocated,false);
  assert.equal(report.variant,candidate.variant);
  assert.deepEqual(report.checkpoint.matches,[2,8]);
  assert.equal(report.checkpoint.sha256,sha(save));
  assert.deepEqual(report.runtime.map(r=>r.path),candidate.files.map(r=>r.path));
  assert(report.runtime.every(r=>r.matches.length===0));
  assert.deepEqual(report.candidates.map(r=>r.status),
    ['digest-mismatch','matched','wrong-size','unsafe','unsafe','unavailable','unsafe','matched']);
  assert(!JSON.stringify(report).includes(dir));
  assert(!JSON.stringify(report).includes('download (2)'));
  assert.equal(await readFile(renamed).then(sha),sha(save));
  assert.equal(await readFile(wrong).then(sha),sha(Buffer.alloc(save.length,12)));
});

test('private resumption locator snapshots candidate inputs and rejects substitute runtime pins and invalid save digests',async t=>{
  const {dir,manifest}=await makeFixture(t);
  const candidate=JSON.parse(await readFile(new URL(
    '../docs/ai-work/colditz-boxedwine-164-keypad-audio220-candidate.json',import.meta.url),'utf8'));
  const {locateRecordedResumptionFiles}=await import('../scripts/colditz-runtime-host.mjs');
  const save=Buffer.alloc(100202,17), pinned=sha(save), file=join(dir,'renamed');
  await writeFile(file,save);
  const inputs=[file];
  const pending=locateRecordedResumptionFiles(candidate,pinned,inputs);
  inputs[0]=join(dir,'never selected');
  candidate.files[0].sha256='0'.repeat(64);
  const report=await pending;
  assert.deepEqual(report.checkpoint.matches,[1]);
  await assert.rejects(locateRecordedResumptionFiles(manifest,pinned,[file]),/exact recorded browser-local runtime/);
  await assert.rejects(locateRecordedResumptionFiles(candidate,'not-a-sha',[file]),/checkpoint SHA-256/);
  await assert.rejects(locateRecordedResumptionFiles(candidate,pinned,Array(257).fill(file)),/candidate file paths/);
});

test('private resumption locator CLI reports incomplete exact pins with no launch or private filename disclosure',async t=>{
  const {dir}=await makeFixture(t);
  const candidate=fileURLToPath(new URL('../docs/ai-work/colditz-boxedwine-164-keypad-audio220-candidate.json',import.meta.url));
  const host=fileURLToPath(new URL('../scripts/colditz-runtime-host.mjs',import.meta.url));
  const save=Buffer.alloc(100202,19), file=join(dir,'private renamed fixture.bin');
  await writeFile(file,save);
  const result=spawnSync(process.execPath,[host,'--locate-recorded-resumption-files',candidate,sha(save),file],
    {encoding:'utf8',timeout:5000});
  assert.equal(result.error,undefined);
  assert.equal(result.status,1);
  assert.equal(result.stderr,'');
  assert(!result.stdout.includes(dir));
  assert(!result.stdout.includes('private renamed fixture'));
  assert.doesNotMatch(result.stdout,/http:\/\/127\.0\.0\.1:/);
  const report=JSON.parse(result.stdout);
  assert.deepEqual(report.checkpoint.matches,[1]);
  assert.equal(report.allPinsLocated,false);
  assert.equal(report.runtime.length,7);
  const missingManifest=spawnSync(process.execPath,[host,'--locate-recorded-resumption-files',
    join(dir,'private missing manifest.json'),sha(save),file],{encoding:'utf8',timeout:5000});
  assert.equal(missingManifest.status,1);
  assert.equal(missingManifest.stderr.trim(),'Cannot read selected recorded runtime manifest');
  assert.equal(missingManifest.stdout,'');
});
