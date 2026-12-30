// Private developer rehearsal for an independently reviewed Boxedwine Web build.
// Never deploy this server or its game/runtime files to CCG production.
// No external downloads, public listener, persistence, or third-party handoff.
import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { readFile, realpath, stat, lstat, open } from 'node:fs/promises';
import { constants } from 'node:fs';
import { resolve, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { deriveLocalFolderRuntime } from './colditz-local-shell.mjs';
import { derivePinnedWorklet, workletName } from './colditz-audio-worklet.mjs';
import { sourceFiles } from '../games/ccg-games/colditz-exploration/manifest.mjs';
import { prepareFolder, createZip, fixedName } from '../games/ccg-games/colditz-exploration/package.mjs';

const PRIVATE_APP = 'ccg-colditz-private.zip';
const MAX_RUNTIME_BYTES = 384 * 1024 * 1024;
const MAX_MANIFEST_BYTES = 128 * 1024;
const LOCAL_READ_FLAGS = constants.O_RDONLY | (constants.O_NOFOLLOW || 0) | (constants.O_NONBLOCK || 0);
const SHA = /^[a-f0-9]{64}$/;
const NAME = /^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/;
const MIME = new Map(Object.entries({
  html:'text/html; charset=utf-8', js:'text/javascript; charset=utf-8',
  mjs:'text/javascript; charset=utf-8', css:'text/css; charset=utf-8',
  wasm:'application/wasm', zip:'application/zip', json:'application/json',
  txt:'text/plain; charset=utf-8', png:'image/png', ico:'image/x-icon',
  data:'application/octet-stream', bin:'application/octet-stream',
  mem:'application/octet-stream', svg:'image/svg+xml'
}));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const safePath = name => typeof name === 'string' && name.split('/').every(s => NAME.test(s) && s !== '.' && s !== '..');
const ext = name => name.split('.').at(-1).toLowerCase();

// Read only the expected bytes from an already-opened regular file. An
// exact digest is still required by the caller; a successful read is not
// evidence of runtime or media rights. Kept exported for synthetic boundary
// tests of short reads, growth and mutation without racing real private files.
export async function readOpenedExactBytes(handle, size, name, initial) {
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_RUNTIME_BYTES ||
      !initial.isFile() || initial.size !== size) throw Error('Local file size/type mismatch: ' + name);
  const bytes = Buffer.allocUnsafe(size);
  let offset = 0;
  while (offset < size) {
    const length = Math.min(1024 * 1024, size - offset);
    const {bytesRead} = await handle.read(bytes, offset, length, offset);
    if (!Number.isInteger(bytesRead) || bytesRead <= 0 || bytesRead > length)
      throw Error('Local file changed: ' + name);
    offset += bytesRead;
  }
  const tail = Buffer.alloc(1);
  if ((await handle.read(tail, 0, 1, size)).bytesRead !== 0)
    throw Error('Local file changed: ' + name);
  const final = await handle.stat();
  if (!final.isFile() || final.size !== initial.size ||
      final.dev !== initial.dev || final.ino !== initial.ino ||
      final.mtimeMs !== initial.mtimeMs || final.ctimeMs !== initial.ctimeMs)
    throw Error('Local file changed: ' + name);
  return bytes;
}

async function checkedLocalFile(root, name, size) {
  if (!safePath(name) && !sourceFiles.some(spec => spec.path === name)) throw Error('Unsafe file path');
  const path = resolve(root, name);
  const actual = await realpath(path);
  const rel = relative(root, actual);
  // Disallow symlinks (including intermediate links) and any escape.
  if (rel !== name.split('/').join(sep)) throw Error('Path escapes or aliases the selected folder');
  // Do not stat one pathname then perform an unbounded readFile on a
  // potentially different object. Open first (no final symlink or blocking
  // FIFO on supported hosts), inspect that handle, and bound the reads.
  const handle = await open(actual, LOCAL_READ_FLAGS);
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.size !== size) throw Error('Local file size/type mismatch: ' + name);
    const current = await realpath(path);
    const currentInfo = await stat(current);
    if (current !== actual || currentInfo.dev !== info.dev || currentInfo.ino !== info.ino)
      throw Error('Path escapes or aliases the selected folder');
    return await readOpenedExactBytes(handle, size, name, info);
  } finally {
    await handle.close();
  }
}

// The CLI manifest itself is also private input. Bound reads on the opened
// descriptor before parsing; a late file growth cannot exceed the cap.
export async function readLocalRuntimeManifest(path) {
  const handle = await open(path, LOCAL_READ_FLAGS);
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.size < 1 || info.size > MAX_MANIFEST_BYTES)
      throw Error('Invalid manifest size/type');
    return JSON.parse((await readOpenedExactBytes(handle, info.size, 'runtime manifest', info)).toString('utf8'));
  } finally {
    await handle.close();
  }
}

export async function buildLocalGamePackage(originalFolder, { experimentalDropGuard = false } = {}) {
  const root = await realpath(originalFolder);
  const files = await Promise.all(sourceFiles.map(async spec => {
    // Only allowlisted original files are ever read; ignored files are not enumerated.
    const data = await checkedLocalFile(root, spec.path, spec.size);
    return { webkitRelativePath: 'original/' + spec.path, size: data.length,
      arrayBuffer: async () => data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) };
  }));
  const entries = await prepareFolder(files);
  if (experimentalDropGuard) {
    const { guardFullDrop } = await import('./colditz-drop-guard.mjs');
    const executable = entries.find(entry => entry.path === fixedName);
    executable.bytes = await guardFullDrop(executable.bytes);
  }
  return Buffer.from(await createZip(entries).arrayBuffer());
}

// The original-game folder path has previously run only these two complete
// locally compiled legacy-GL/keypad/primed-audio candidates. A caller-supplied
// manifest alone can describe self-pinned substitute WASM, Wine or fsfs files;
// individually pinned shell/AudioWorklet JS does not authenticate that pair.
// Reuse the existing durable full-bundle receipts (no new runtime or binaries).
// This identifies observed private candidates, not rights or release approval.
const browserCandidateRecords = [
  '../docs/ai-work/colditz-boxedwine-164-keypad-audio-prime-candidate.json',
  '../docs/ai-work/colditz-boxedwine-164-keypad-audio220-candidate.json'
];
const recordedBrowserCandidates = () => Promise.all(browserCandidateRecords.map(async path =>
  JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'))));
const bundleError = () => Error('An exact recorded browser-local runtime bundle (primed or 220ms) is required');
const orderedEntries = entries => [...entries].sort((a,b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);

async function assertRecordedBrowserManifest(manifest) {
  const {files:supplied, ...metadata} = manifest || {};
  if (!Array.isArray(supplied) || supplied.length > 200 ||
      !supplied.every(entry => entry && Object.getPrototypeOf(entry) === Object.prototype &&
        typeof entry.path === 'string' && typeof entry.sha256 === 'string' &&
        Number.isSafeInteger(entry.size))) throw bundleError();
  // The candidate records load asynchronously. Snapshot each entry, not
  // just the sorted array, so a caller cannot replace an initially chosen
  // pin or cause a spurious mismatch while those records are being read.
  const ordered = {...metadata, files:orderedEntries(supplied.map(entry=>({...entry})))};
  const candidates = await recordedBrowserCandidates();
  const recorded = candidates.find(candidate => isDeepStrictEqual(ordered,
      {...candidate, files:orderedEntries(candidate.files)}));
  if (!recorded) throw bundleError();
  // Read only this freshly parsed recorded snapshot thereafter, never
  // reconsult a programmatic caller's mutable manifest after comparison.
  return recorded;
}

async function assertRecordedBrowserBundle(runtime) {
  const candidates = (await recordedBrowserCandidates()).filter(candidate =>
    runtime.rootName === candidate.root && runtime.files instanceof Map &&
    runtime.files.size === candidate.files.length &&
    candidate.files.every(entry => Buffer.isBuffer(runtime.files.get(entry.path)) &&
      runtime.files.get(entry.path).length === entry.size));
  if (!candidates.length) throw bundleError();
  const actual = orderedEntries([...runtime.files].map(([path,bytes]) => ({
    path,size:bytes.length,sha256:hash(bytes)
  })));
  if (!candidates.some(candidate => isDeepStrictEqual(actual,orderedEntries(candidate.files))))
    throw bundleError();
}

// Share the actual launch verifier with the recovery-only audit. An exact
// digest mismatch is distinguishable from a missing or unsafe local path,
// but the audit never echoes a private absolute path or untrusted filename.
async function verifyRuntimeEntry(root, entry) {
  const bytes = await checkedLocalFile(root, entry.path, entry.size);
  if (hash(bytes) !== entry.sha256) {
    const error = Error('Runtime digest mismatch: ' + entry.path);
    error.code = 'COLDITZ_RUNTIME_DIGEST';
    throw error;
  }
  return bytes;
}

// Diagnostic only: inspect the explicitly selected folder once, using the
// same exact recorded browser-local manifest and bounded file verifier as
// launch. Report every required member, not merely the first missing file.
// Do not start a listener, inspect a game/save, copy binaries or relax pins.
// A complete audit is a point-in-time byte-identity result; launch must
// independently verify every byte again and all other gates still apply.
export async function auditRecordedBrowserRuntime(runtimeFolder, manifest) {
  const recorded = await assertRecordedBrowserManifest(manifest);
  const root = await realpath(runtimeFolder);
  if (!(await stat(root)).isDirectory()) throw Error('Select an existing runtime directory');
  const files = [];
  for (const entry of recorded.files) {
    let status = 'verified';
    try {
      await verifyRuntimeEntry(root, entry);
    } catch (error) {
      status = error.code === 'COLDITZ_RUNTIME_DIGEST' ? 'digest-mismatch'
        : error.code === 'ENOENT' ? 'missing' : 'unverified';
    }
    files.push({path:entry.path,status});
  }
  return {variant:recorded.variant, byteIdentityComplete:files.every(file=>file.status === 'verified'), files};
}

// Read-only recovery when an already acquired runtime or genuine generated
// checkpoint has been renamed by a local export/download. Only explicitly
// selected files are inspected; no directory traversal, copying, network,
// runtime execution, save parsing or save modification. The checkpoint digest
// must come from a separate genuine-save receipt, not from the candidate file.
export async function locateRecordedResumptionFiles(manifest, expectedSaveSha, candidatePaths) {
  if (typeof expectedSaveSha !== 'string' || !SHA.test(expectedSaveSha))
    throw Error('An independently recorded checkpoint SHA-256 is required');
  if (!Array.isArray(candidatePaths) || candidatePaths.length > 256)
    throw Error('Select at most 256 explicit candidate file paths');
  // Capture the operator's chosen file list before any await; a later
  // mutation must not broaden the local read scope.
  const inputs = [...candidatePaths];
  if (inputs.length > 256 ||
      !inputs.every(path=>typeof path === 'string' && path.length > 0 && !path.includes('\0')))
    throw Error('Select at most 256 explicit candidate file paths');
  const selected = inputs.map(path=>resolve(path));
  const recorded = await assertRecordedBrowserManifest(manifest);
  const runtime = recorded.files.map(entry=>({...entry,matches:[]}));
  const checkpoint = {size:100202,sha256:expectedSaveSha,matches:[]};
  const pins = [...runtime,checkpoint];
  const sizes = new Set(pins.map(pin=>pin.size));
  const candidates = [];
  // Limit total actual candidate-byte inspection even for a large list of
  // same-size nonmatching root archives. No partial candidate may match.
  const byteBudget = 512 * 1024 * 1024;
  let attemptedBytes = 0;
  for (const [index,path] of selected.entries()) {
    const source = index + 1;
    const result = {source,status:'unavailable'};
    candidates.push(result);
    let handle;
    try {
      const info = await lstat(path);
      if (!info.isFile() || await realpath(path) !== path) {
        result.status = 'unsafe';
        continue;
      }
      if (!sizes.has(info.size)) {
        result.status = 'wrong-size';
        continue;
      }
      if (attemptedBytes + info.size > byteBudget) {
        result.status = 'budget-limit';
        continue;
      }
      attemptedBytes += info.size;
      handle = await open(path, LOCAL_READ_FLAGS);
      const opened = await handle.stat();
      if (!opened.isFile() || opened.size !== info.size ||
          opened.dev !== info.dev || opened.ino !== info.ino ||
          await realpath(path) !== path) {
        result.status = 'unsafe';
        continue;
      }
      const current = await lstat(path);
      if (!current.isFile() || current.dev !== opened.dev || current.ino !== opened.ino) {
        result.status = 'unsafe';
        continue;
      }
      const bytes = await readOpenedExactBytes(handle, info.size, 'recovery candidate', opened);
      // Confirm the path still addresses that verified handle; a replaced
      // filename must not be reported as the location of the exact bytes.
      const final = await lstat(path);
      if (!final.isFile() || final.dev !== opened.dev || final.ino !== opened.ino ||
          final.size !== opened.size || final.mtimeMs !== opened.mtimeMs ||
          final.ctimeMs !== opened.ctimeMs || await realpath(path) !== path) {
        result.status = 'unsafe';
        continue;
      }
      const digest = hash(bytes);
      const matches = pins.filter(pin=>pin.size === bytes.length && pin.sha256 === digest);
      for (const pin of matches) pin.matches.push(source);
      result.status = matches.length ? 'matched' : 'digest-mismatch';
    } catch {
      // Never expose a private path or caller-provided filename in receipts.
      result.status = 'unavailable';
    } finally {
      if (handle) await handle.close();
    }
  }
  // Match numbers refer only to the operator's original input order. A
  // complete locator report is not a launch or rights receipt: the existing
  // host and Save preloader must reverify actual files independently.
  return {variant:recorded.variant, allPinsLocated:pins.every(pin=>pin.matches.length > 0),
          runtime, checkpoint, candidates};
}

// The manifest is deliberately not generated from unknown downloads by this tool.
// An independently reviewed exact upstream build must have its revision and file
// digests pinned separately. Pinning bytes alone does not prove trust or compatibility.
export async function readPinnedRuntime(runtimeFolder, manifest, { browserLocalFolder = false } = {}) {
  // Read the outer manifest once as well, including a programmatic getter
  // for files; never validate one list and then read another.
  manifest = {...manifest};
  if (manifest.schema !== 1 || manifest.mode !== 'single-threaded-non-jit' || manifest.source !== 'https://github.com/danoon2/Boxedwine' ||
      typeof manifest.revision !== 'string' || !/^[a-f0-9]{40}$/.test(manifest.revision) ||
      typeof manifest.root !== 'string' || !NAME.test(manifest.root) || !manifest.root.endsWith('.zip') ||
      !Array.isArray(manifest.files) || !manifest.files.length || manifest.files.length > 200) {
    throw Error('An exact reviewed Boxedwine Web runtime manifest is required');
  }
  // Reject unrecorded browser-local manifests before opening any runtime file.
  if (browserLocalFolder) manifest = await assertRecordedBrowserManifest(manifest);
  // Capture all validated primitive pins before any filesystem await. The
  // developer-mode caller may mutate its own manifest between realpath,
  // open and hash; only the initially selected identity is a valid receipt.
  // Browser-local mode uses the independently recorded manifest above.
  const rootName = manifest.root;
  const entries = new Map();
  let total = 0;
  for (const entry of manifest.files) {
    const {path,size,sha256} = entry || {};
    if (!safePath(path) || !MIME.has(ext(path)) ||
        path === PRIVATE_APP || path === workletName || entries.has(path) ||
        !Number.isSafeInteger(size) || size < 1 ||
        typeof sha256 !== 'string' || !SHA.test(sha256)) throw Error('Invalid runtime file entry');
    total += size;
    if (total > MAX_RUNTIME_BYTES) throw Error('Runtime exceeds private rehearsal memory budget');
    entries.set(path,{path,size,sha256});
  }
  if (!entries.has('boxedwine.html') || !entries.has(rootName) ||
      ![...entries.keys()].some(n => ext(n) === 'wasm') ||
      ![...entries.keys()].some(n => ext(n) === 'js')) throw Error('Incomplete Boxedwine Web build');
  const root = await realpath(runtimeFolder);
  const files = new Map();
  for (const [path,entry] of entries) files.set(path,await verifyRuntimeEntry(root,entry));
  return { files, rootName };
}

const headers = {
  'Cache-Control':'no-store',
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff',
  'Cross-Origin-Opener-Policy':'same-origin',
  'Cross-Origin-Embedder-Policy':'require-corp',
  'Cross-Origin-Resource-Policy':'same-origin',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  // The upstream runtime has inline controls and compiled WASM. Only local
  // sources are allowed; this is a temporary isolated loopback origin.
  'Content-Security-Policy':"default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; connect-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
};

function getRange(value, size) {
  if (value === undefined) return [0, size - 1, false];
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2])) return null;
  let start, end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix < 1) return null;
    start = Math.max(0, size - suffix); end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) return null;
  return [start, end, true];
}

// Use a dedicated allocation, not a small Buffer.from copy that may share
// Node's pooled ArrayBuffer with a caller-owned buffer.
function ownedByteCopy(bytes) {
  const owned = Buffer.alloc(bytes.length);
  owned.set(bytes);
  return owned;
}

// A Map copy does not copy the Buffer backing stores. The private host must
// serve only its own bounded byte snapshot, not buffers still owned by a
// caller that may change while loading candidate records/source modules or
// after the listener starts. In browser-local mode hash this exact snapshot
// before deriving the local-only shell and worklet. No pin is substituted.
function snapshotRuntimeForLaunch(runtime) {
  const { rootName, files: supplied } = runtime;
  if (!(supplied instanceof Map) || supplied.size < 1 || supplied.size > 200 ||
      typeof rootName !== 'string') throw Error('Invalid private runtime snapshot');
  // Validate the complete aggregate before allocating any binary copies.
  const entries = [...supplied];
  let total = 0;
  for (const [, bytes] of entries) {
    if (!Buffer.isBuffer(bytes) || bytes.length < 1)
      throw Error('Invalid private runtime snapshot');
    total += bytes.length;
    if (total > MAX_RUNTIME_BYTES) throw Error('Runtime exceeds private rehearsal memory budget');
  }
  return {rootName, files:new Map(entries.map(([name,bytes])=>[name,ownedByteCopy(bytes)]))};
}

export async function launchLocalRuntime(runtime, applicationZip, { experimentalAudio = false, browserLocalFolder = false } = {}) {
  // Called only with readPinnedRuntime + buildLocalGamePackage in the CLI.
  // Tests may inject tiny synthetic buffers; public code never accepts network input.
  if (browserLocalFolder && (applicationZip !== null || !experimentalAudio))
    throw Error('Private browser folder mode must not receive server game bytes');
  // Own the data before the first await. A caller may still mutate its
  // original Map, Buffer views or rootName while this async launch proceeds.
  const snapshot = snapshotRuntimeForLaunch(runtime);
  if (browserLocalFolder) {
    // Also verify actual owned bytes here: exported/programmatic callers
    // cannot skip the complete bundle identity check by bypassing the CLI.
    await assertRecordedBrowserBundle(snapshot);
  } else {
    if (!Buffer.isBuffer(applicationZip) || applicationZip.length < 1 ||
        applicationZip.length > MAX_RUNTIME_BYTES)
      throw Error('Invalid private application snapshot');
    applicationZip = ownedByteCopy(applicationZip);
  }
  const files = browserLocalFolder ? deriveLocalFolderRuntime(snapshot.files) : snapshot.files;
  if (files.has(PRIVATE_APP)) throw Error('Reserved application path');
  if (files.has(workletName)) throw Error('Reserved worklet path');
  if (experimentalAudio) files.set(workletName, derivePinnedWorklet(files.get('boxedwine.js')));
  if (browserLocalFolder) {
    const sourceModules = {
      'ccg-local-folder.mjs': './colditz-browser-local-folder.mjs',
      'package.mjs': '../games/ccg-games/colditz-exploration/package.mjs',
      'manifest.mjs': '../games/ccg-games/colditz-exploration/manifest.mjs',
      'drop-guard.mjs': './colditz-drop-guard.mjs'
    };
    for (const [name, path] of Object.entries(sourceModules)) {
      if (files.has(name)) throw Error('Reserved local-folder module path');
      let bytes = await readFile(new URL(path, import.meta.url));
      if (name === 'drop-guard.mjs') bytes = Buffer.from(bytes.toString('utf8').replace('../games/ccg-games/colditz-exploration/package.mjs', './package.mjs'));
      files.set(name, bytes);
    }
  } else {
    files.set(PRIVATE_APP, applicationZip);
  }
  const prefix = '/' + randomBytes(24).toString('hex') + '/';
  const params = new URLSearchParams({
    root: snapshot.rootName, app: PRIVATE_APP, p: fixedName,
    w: 'c:/files', storage:'memory', rootfs:'memory', network:'off',
    auto:'false', 'jit-record':'false', 'wine-override':'nomono'
  });
  const launchPath = prefix + 'boxedwine.html?' + params;
  let origin, host;
  const server = createServer((request, response) => {
    const reject = code => { response.writeHead(code, headers); response.end(); };
    if (request.headers.host !== host ||
        (request.headers.origin !== undefined && request.headers.origin !== origin) ||
        (request.headers['sec-fetch-site'] !== undefined &&
         !['same-origin','none'].includes(request.headers['sec-fetch-site']))) return reject(403);
    if (!['GET','HEAD'].includes(request.method)) return reject(405);
    // Match raw paths: do not decode, normalise, traverse, expose directories,
    // or serve anything outside the in-memory allowlist.
    const path = (request.url || '').split('?')[0];
    if (!path.startsWith(prefix)) return reject(404);
    const name = path.slice(prefix.length);
    // Prevent altered launch parameters from enabling networking, persistence,
    // arbitrary images, overlays or an alternate executable.
    if (name === 'boxedwine.html' && request.url !== launchPath) return reject(403);
    const bytes = files.get(name);
    if (!bytes) return reject(404);
    const range = getRange(request.headers.range, bytes.length);
    if (!range) {
      response.writeHead(416, {...headers, 'Content-Range':'bytes */' + bytes.length});
      return response.end();
    }
    const [start, end, partial] = range;
    response.writeHead(partial ? 206 : 200, {
      ...headers, 'Content-Type': MIME.get(ext(name)),
      'Content-Length': end - start + 1, 'Accept-Ranges':'bytes',
      ...(partial ? {'Content-Range':`bytes ${start}-${end}/${bytes.length}`} : {})
    });
    response.end(request.method === 'HEAD' ? undefined : bytes.subarray(start, end + 1));
  });
  // Ephemeral, IPv4 loopback only; never expose via a proxy/tunnel.
  await new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', ok);
  });
  host = '127.0.0.1:' + server.address().port;
  origin = 'http://' + host;
  return {
    url: origin + launchPath,
    close: () => new Promise((ok, fail) => {
      server.close(error => error ? fail(error) : ok());
      server.closeAllConnections();
    })
  };
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--locate-recorded-resumption-files' && args.length >= 3) {
    const [,manifestPath,expectedSaveSha,...candidatePaths] = args;
    const manifest = await readLocalRuntimeManifest(manifestPath).catch(()=>{
      throw Error('Cannot read selected recorded runtime manifest');
    });
    const report = await locateRecordedResumptionFiles(manifest,expectedSaveSha,candidatePaths);
    console.log(JSON.stringify(report));
    if (!report.allPinsLocated) process.exitCode = 1;
    return;
  }
  if (args[0] === '--audit-recorded-browser-runtime' && args.length === 3) {
    const [, runtimeDir, manifestPath] = args;
    const report = await auditRecordedBrowserRuntime(runtimeDir, await readLocalRuntimeManifest(manifestPath));
    console.log(JSON.stringify(report));
    if (!report.byteIdentityComplete) process.exitCode = 1;
    return;
  }
  if (args[0] === '--reviewed-runtime-browser-folder-rehearsal' && args.length === 3) {
    const [, runtimeDir, manifestPath] = args;
    const runtime = await readPinnedRuntime(runtimeDir, await readLocalRuntimeManifest(manifestPath), {browserLocalFolder:true});
    const pilot = await launchLocalRuntime(runtime, null, { experimentalAudio:true, browserLocalFolder:true });
    console.log('Private browser-only local folder rehearsal. No game files on server.');
    console.log(pilot.url);
    for (const signal of ['SIGINT','SIGTERM']) process.once(signal, async () => { await pilot.close(); });
    return;
  }
  if (args.length !== 4 || !['--reviewed-runtime-rehearsal', '--reviewed-runtime-audio-rehearsal', '--reviewed-runtime-drop-guard-rehearsal'].includes(args[0])) {
    throw Error('Usage: node scripts/colditz-runtime-host.mjs --reviewed-runtime-rehearsal (or --reviewed-runtime-audio-rehearsal or --reviewed-runtime-drop-guard-rehearsal) ORIGINAL_FOLDER BOXEDWINE_WEB_FOLDER REVIEWED_MANIFEST.json');
  }
  const [ , original, runtimeDir, manifestPath] = args;
  const manifest = await readLocalRuntimeManifest(manifestPath);
  const runtime = await readPinnedRuntime(runtimeDir, manifest);
  const app = await buildLocalGamePackage(original, { experimentalDropGuard: args[0] === '--reviewed-runtime-drop-guard-rehearsal' });
  const pilot = await launchLocalRuntime(runtime, app, { experimentalAudio: args[0] !== '--reviewed-runtime-rehearsal' });
  console.log('Private loopback rehearsal only — NOT qualified or published.');
  console.log('Open the following URL in a fresh private browser window on this computer, then select Start.');
  console.log(pilot.url);
  console.log('Close the browser tab and press Ctrl+C to discard the in-memory session.');
  for (const signal of ['SIGINT','SIGTERM']) process.once(signal, async () => { await pilot.close(); });
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
