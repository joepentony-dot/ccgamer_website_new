import base64
import hashlib
import importlib.util
import json
import pathlib
import subprocess
import tempfile
from types import SimpleNamespace
import unittest

SPEC = importlib.util.spec_from_file_location(
    "save_transfer", pathlib.Path(__file__).resolve().parent / "browser/colditz-private-save-transfer.py")
MOD = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MOD)
PROBE_SPEC = importlib.util.spec_from_file_location(
    "gameplay_probe", pathlib.Path(__file__).resolve().parent / "browser/colditz-private-gameplay-probe.py")
PROBE = importlib.util.module_from_spec(PROBE_SPEC)
PROBE_SPEC.loader.exec_module(PROBE)

# Run the actual browser-side function from the helper with a synthetic DOM,
# controlled digest completion and in-memory FS. No genuine save or runtime.
NODE_HARNESS = r"""
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
const {source,args,scenario} = JSON.parse(readFileSync(0,'utf8'));
let ROOT = '/root/app/ccg-colditz-private.zip';
let isRunning = scenario==='already-running'?true:scenario==='running-unknown'?undefined:false;
let awaitingStart = scenario==='not-ready'?false:true;
const listeners = new Set(), saved = new Map(), writes = [];
const start = {
  isConnected:true, disabled:false, hidden:false, style:{display:'block'},
  getClientRects:()=>[{}],
  addEventListener:(event,fn,capture)=>{assert.equal(event,'click'); assert.equal(capture,true);listeners.add(fn)},
  removeEventListener:(event,fn,capture)=>{assert.equal(event,'click');assert.equal(capture,true);listeners.delete(fn)}
};
let currentStart = start;
const window = new EventTarget(), document = new EventTarget();
document.getElementById=()=>currentStart;
let lifecycleListeners=0;
for(const target of [window,document]){
  const add=target.addEventListener.bind(target), remove=target.removeEventListener.bind(target);
  target.addEventListener=(type,fn,...options)=>{lifecycleListeners++;add(type,fn,...options)};
  target.removeEventListener=(type,fn,...options)=>{lifecycleListeners--;remove(type,fn,...options)};
}
let finishDigest;
const digestGate = new Promise(resolve=>{finishDigest=resolve});
const crypto={subtle:{digest:async (...params)=>{
  await digestGate;
  return webcrypto.subtle.digest(...params);
}}};
const path = ROOT+'/home/username/.wine/drive_c/files/colditz_01.sav';
const FS = {
  analyzePath:(name)=>({exists:saved.has(name)}),
  mkdirTree:()=>{},
  writeFile:(name,data,opts)=>{
    assert.equal(name,path);
    assert.equal(opts.flags,193);
    assert(!saved.has(name),'exclusive creation required');
    writes.push(name);saved.set(name,Uint8Array.from(data));
  },
  readFile:(name)=>scenario==='readback' ? new Uint8Array(1) : saved.get(name)
};
const preload = eval('('+source+')');
const existing=Uint8Array.of(42);
if (scenario==='existing') saved.set(path,existing);
if (scenario==='already-started') start.hidden=true;
const first=preload(args);
const settled=Promise.allSettled([first,
  ...(scenario==='concurrent' ? [preload(args)] : [])]);
if (scenario==='clicked') for (const listener of listeners) listener();
if (scenario==='hidden') start.style.display='none';
if (scenario==='runtime-started') {isRunning=true; awaitingStart=false;}
if (scenario==='runtime-not-ready') awaitingStart=false;
if (scenario==='replace-button') currentStart={...start};
if (scenario==='root-changed') ROOT='/wrong';
if (scenario==='new-slot') saved.set(path,existing);
if (scenario==='pagehide') {
  window.dispatchEvent(new Event('pagehide'));
  window.dispatchEvent(new Event('pageshow')); // restored, flags still unchanged
}
if (scenario==='freeze') {
  document.dispatchEvent(new Event('freeze'));
  document.dispatchEvent(new Event('resume'));
}
finishDigest();
const result=await settled;
assert.equal(listeners.size,0,'temporary listener leaked');
assert.equal(lifecycleListeners,0,'temporary lifecycle listener leaked');
if (scenario==='valid') {
  assert.equal(result[0].status,'fulfilled');
  assert.deepEqual(result[0].value,{slot:'colditz_01.sav',size:100202,sha:args.sha});
  assert.deepEqual(saved.get(path),Uint8Array.from(atob(args.data), c=>c.charCodeAt(0)));
  assert.equal(writes.length,1);
} else if (scenario==='concurrent') {
  assert.equal(result.filter(r=>r.status==='fulfilled').length,1);
  assert.match(result.find(r=>r.status==='rejected').reason.message,/overwrite/);
  assert.equal(writes.length,1);
} else if (scenario==='readback') {
  assert.match(result[0].reason.message,/readback/);
  assert.equal(writes.length,1);
} else {
  assert.equal(result[0].status,'rejected');
  assert.match(result[0].reason.message,
    ['existing','new-slot'].includes(scenario)?/overwrite/:/before Start|checksum|lifecycle/);
  assert.equal(writes.length,0);
  if (['existing','new-slot'].includes(scenario)) assert.equal(saved.get(path),existing);
}
"""


# Execute the actual export function with bounded reads of a synthetic slot.
EXPORT_HARNESS = r"""
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
const {source,scenario} = JSON.parse(readFileSync(0,'utf8'));
let ROOT='/root/app/ccg-colditz-private.zip';
let isRunning = scenario==='running-unknown'?undefined:!['pre-start','disabled-before-start','hidden-before-start'].includes(scenario);
let awaitingStart = scenario==='still-awaiting-start'||scenario==='disabled-before-start'||scenario==='pre-start';
const path=ROOT+'/home/username/.wine/drive_c/files/colditz_01.sav';
const start={hidden:!['pre-start','disabled-before-start'].includes(scenario),disabled:scenario==='disabled-before-start',style:{},
  getClientRects:()=>['pre-start','disabled-before-start'].includes(scenario)?[{}]:[]};
const window=new EventTarget(), document=new EventTarget();
document.getElementById=()=>start;
let lifecycleListeners=0;
for(const target of [window,document]){
  const add=target.addEventListener.bind(target), remove=target.removeEventListener.bind(target);
  target.addEventListener=(type,fn,...options)=>{lifecycleListeners++;add(type,fn,...options)};
  target.removeEventListener=(type,fn,...options)=>{lifecycleListeners--;remove(type,fn,...options)};
}
let content=Uint8Array.from({length:100202},(_,i)=>i%256);content[100201]=117;
let opened=0, closed=0;
let slotNode={mode:1,id:41}, stamp=1000, atime=1000, generation=41;
const FS={
  lstat: name=>{assert.equal(name,path);if(scenario==='missing')throw Error('No slot');
    return {mode:scenario==='symlink'?2:1,size:scenario==='size'?100201:100202,
      dev:1,ino:scenario==='missing-identity'?undefined:generation,mtime:new Date(stamp),ctime:new Date(stamp),atime:new Date(atime)};},
  isFile: mode=>mode===1,
  open:(name,flags)=>{assert.equal(name,path);assert.equal(flags,0);opened++;
    if(scenario==='replaced-at-open' && opened===1){generation++;slotNode={mode:1,id:generation}}
    return {node:slotNode};},
  read:(stream,bytes,offset,length,position)=>{
    assert.equal(offset,0);assert.equal(length,100203);assert.equal(position,0);
    bytes.set(content);
    atime++; // Ordinary first-slot reads may advance access time.
    if(scenario==='changed-during-read' && opened===1)stamp++;
    return scenario==='short'?100201:content.length;
  },
  close:()=>{closed++}
};
const crypto={subtle:{digest:async (...params)=>{
  const result=await webcrypto.subtle.digest(...params);
  if(scenario==='changed')content[0]=99;
  if(scenario==='same-bytes-replaced'){generation++;slotNode={mode:1,id:generation}}
  if(scenario==='same-bytes-rewritten')stamp++;
  if(scenario==='root')ROOT='/wrong';
  if(scenario==='runtime-stopped')isRunning=false;
  if(scenario==='runtime-awaiting')awaitingStart=true;
  if(scenario==='pagehide'){
    window.dispatchEvent(new Event('pagehide'));
    window.dispatchEvent(new Event('pageshow'));
  }
  if(scenario==='freeze'){
    document.dispatchEvent(new Event('freeze'));
    document.dispatchEvent(new Event('resume'));
  }
  return result;
}}};
let result, failure;
try { result=await eval('('+source+')')(); }
catch(error) {failure=error;}
assert.equal(opened,closed);
assert.equal(lifecycleListeners,0,'temporary lifecycle listener leaked');
if (scenario==='valid') {
 assert.equal(failure,undefined);
 assert.equal(opened,2);
 process.stdout.write(JSON.stringify(result));
} else {
 assert(failure, 'unexpected export success: '+scenario);
 if (['pre-start','disabled-before-start','hidden-before-start','running-unknown','still-awaiting-start','missing-identity'].includes(scenario))
   assert.equal(opened,0,'must reject before reading any bytes');
 if (['runtime-stopped','runtime-awaiting','pagehide','freeze','same-bytes-replaced','same-bytes-rewritten','replaced-at-open','changed-during-read'].includes(scenario))
   assert.equal(opened,1,'must reject before second read');
 process.stdout.write(JSON.stringify({error:failure.message}));
}
"""


class SaveBoundary(unittest.TestCase):
    def test_exact_size_and_digest(self):
        with tempfile.TemporaryDirectory() as folder:
            p = pathlib.Path(folder) / "generated.sav"
            data = bytes(MOD.SIZE)
            p.write_bytes(data)
            digest = hashlib.sha256(data).hexdigest()
            self.assertEqual(MOD.verify_generated_save(p, digest), data)
            with self.assertRaisesRegex(ValueError, "checksum"):
                MOD.verify_generated_save(p, "a"*64)
            p.write_bytes(data[:-1])
            with self.assertRaisesRegex(ValueError, "size"):
                MOD.verify_generated_save(p, digest)

    def test_alias_and_bad_digest(self):
        with tempfile.TemporaryDirectory() as folder:
            p = pathlib.Path(folder) / "file.sav"
            p.write_bytes(bytes(MOD.SIZE))
            link = pathlib.Path(folder) / "alias"
            link.symlink_to(p)
            with self.assertRaisesRegex(ValueError, "regular"):
                MOD.verify_generated_save(link, hashlib.sha256(p.read_bytes()).hexdigest())
            with self.assertRaisesRegex(ValueError, "regular"):
                MOD.verify_generated_save(p, "not-a-hash")

    def test_import_rejects_aliased_parent_and_noncanonical_selection(self):
        with tempfile.TemporaryDirectory() as folder:
            root = pathlib.Path(folder)
            private = root / "private"
            private.mkdir()
            p = private / "generated.sav"
            data = bytes(MOD.SIZE)
            p.write_bytes(data)
            sha = hashlib.sha256(data).hexdigest()
            alias = root / "alias"
            alias.symlink_to(private, target_is_directory=True)
            for selected in (alias / p.name, private / ".." / "private" / p.name):
                with self.subTest(selected=selected.name), self.assertRaisesRegex(ValueError, "regular|alias"):
                    MOD.verify_generated_save(selected, sha)
            self.assertEqual(MOD.verify_generated_save(p, sha), data)

    def test_import_rejects_same_byte_replacement_during_open(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder:
            root = pathlib.Path(folder)
            p = root / "selected.sav"
            other = root / "replacement.sav"
            data = bytes(MOD.SIZE)
            sha = hashlib.sha256(data).hexdigest()
            p.write_bytes(data)
            other.write_bytes(data)
            actual_open = MOD.os.open
            moved = root / "original.sav"

            def replace_before_open(path, flags, *args, **kwargs):
                if pathlib.Path(path) == p:
                    p.rename(moved)
                    other.rename(p)
                return actual_open(path, flags, *args, **kwargs)

            with patch.object(MOD.os, "open", replace_before_open):
                with self.assertRaisesRegex(ValueError, "changed"):
                    MOD.verify_generated_save(p, sha)
            self.assertEqual(moved.read_bytes(), data)
            self.assertEqual(p.read_bytes(), data)

    def test_import_rejects_moved_selection_after_open(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder:
            root = pathlib.Path(folder)
            p = root / "selected.sav"
            other = root / "replacement.sav"
            data = bytes(MOD.SIZE)
            sha = hashlib.sha256(data).hexdigest()
            p.write_bytes(data)
            other.write_bytes(data)
            actual_fstat = MOD.os.fstat
            moved = root / "original.sav"
            calls = 0

            def replace_after_snapshot(fd):
                nonlocal calls
                info = actual_fstat(fd)
                calls += 1
                if calls == 1:
                    p.rename(moved)
                    other.rename(p)
                return info

            with patch.object(MOD.os, "fstat", replace_after_snapshot):
                with self.assertRaisesRegex(ValueError, "changed"):
                    MOD.verify_generated_save(p, sha)
            self.assertEqual(moved.read_bytes(), data)
            self.assertEqual(p.read_bytes(), data)

    def test_import_rejects_observable_change_after_exact_read(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder:
            p = pathlib.Path(folder) / "selected.sav"
            data = bytes(MOD.SIZE)
            sha = hashlib.sha256(data).hexdigest()
            p.write_bytes(data)
            actual_fstat = MOD.os.fstat
            calls = 0

            def change_after_read(fd):
                nonlocal calls
                calls += 1
                if calls == 2:
                    # Change only metadata after the read. The already copied
                    # bytes still match the pin, but source continuity fails.
                    info = p.stat()
                    MOD.os.utime(p, ns=(info.st_atime_ns, info.st_mtime_ns + 1000000000))
                return actual_fstat(fd)

            with patch.object(MOD.os, "fstat", change_after_read):
                with self.assertRaisesRegex(ValueError, "changed"):
                    MOD.verify_generated_save(p, sha)
            self.assertEqual(p.read_bytes(), data)
            self.assertEqual(MOD.verify_generated_save(p, sha), data)

    def test_import_invalid_digest_type_fails_closed(self):
        with tempfile.TemporaryDirectory() as folder:
            p = pathlib.Path(folder) / "generated.sav"
            p.write_bytes(bytes(MOD.SIZE))
            for sha in (None, b"a" * 64, 42):
                with self.subTest(kind=type(sha).__name__), self.assertRaisesRegex(ValueError, "regular"):
                    MOD.verify_generated_save(p, sha)

    def test_preload_rejects_before_page_interaction(self):
        with self.assertRaisesRegex(ValueError, "checksum"):
            MOD.preload_first_slot(None, b"invalid", "a"*64)

    def test_preload_requires_immutable_exact_snapshot_before_browser(self):
        from unittest.mock import Mock
        data = bytes(MOD.SIZE)
        sha = hashlib.sha256(data).hexdigest()
        for candidate, digest in ((bytearray(data), sha), (memoryview(data), sha),
                                  (data, None), (data, sha.upper())):
            with self.subTest(kind=type(candidate).__name__, digest_type=type(digest).__name__):
                page = Mock()
                with self.assertRaisesRegex(ValueError, "checksum"):
                    MOD.preload_first_slot(page, candidate, digest)
                page.evaluate.assert_not_called()

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_mutable_snapshot_must_not_issue_receipt_for_changed_bytes(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
            private=root/"private"; private.mkdir(mode=0o700)
            target=private/"checkpoint.sav"
            baseline=private/"previous.sav"
            baseline.write_bytes(b"previous checkpoint")
            data=bytearray(MOD.SIZE); sha=hashlib.sha256(data).hexdigest()
            actual_validate=MOD._validated_export_target
            def mutate_after_initial_hash(*args):
                prepared=actual_validate(*args)
                data[-1]=1
                return prepared
            # The preceding implementation accepted the modified bytearray
            # for write, readback and final comparison under the old SHA.
            # Reject mutable caller storage before target validation or I/O.
            with patch.object(MOD, "_validated_export_target", side_effect=mutate_after_initial_hash) as validate:
                with self.assertRaisesRegex(ValueError, "checksum"):
                    MOD.preserve_checkpoint(target, data, sha, repo)
                validate.assert_not_called()
            self.assertFalse(target.exists())
            self.assertEqual(baseline.read_bytes(), b"previous checkpoint")
            self.assertEqual(list(private.iterdir()), [baseline])
            self.assertEqual(data[-1], 0)

    def run_browser_case(self, scenario):
        class SyntheticPage:
            def evaluate(self, source, args):
                if scenario == "bad-browser-bytes":
                    args["data"] = "B" + args["data"][1:]
                elif scenario == "invalid-base64":
                    args["data"] = "!" + args["data"][1:]
                elif scenario == "short-base64":
                    args["data"] = args["data"][:-4]
                elif scenario == "wrong-type":
                    args["data"] = list(data)
                elif scenario == "noncanonical-base64":
                    alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
                    i = alphabet.index(args["data"][-2])
                    args["data"] = args["data"][:-2] + alphabet[i+1] + "="
                result = subprocess.run(
                    ["node", "--input-type=module", "-e", NODE_HARNESS],
                    input=json.dumps({"source":source, "args":args, "scenario":scenario}),
                    text=True, capture_output=True, timeout=15)
                if result.returncode:
                    raise AssertionError(result.stderr)
        data = bytes(i % 256 for i in range(MOD.SIZE))
        MOD.preload_first_slot(SyntheticPage(), data, hashlib.sha256(data).hexdigest())

    def test_private_save_transport_is_bounded_and_byte_exact(self):
        # A full-range synthetic save exercises NUL, high bytes and tail padding.
        data = bytes(range(256)) * (MOD.SIZE // 256) + bytes(range(MOD.SIZE % 256))
        sha = hashlib.sha256(data).hexdigest()
        encoded = base64.b64encode(data).decode("ascii")

        class CapturePage:
            def evaluate(self, source, args):
                self.args = args
                self.source = source
                return {"slot": MOD.SLOT, "size": MOD.SIZE, "sha": sha}

        page = CapturePage()
        MOD.preload_first_slot(page, data, sha)
        self.maxDiff = 200
        self.assertEqual(page.args, {"data": encoded, "sha": sha})
        self.assertEqual(len(encoded), 133604)
        self.assertEqual(base64.b64decode(encoded, validate=True), data)
        # Compare compact JSON payload sizes, not latency or guest performance.
        old = json.dumps(list(data), separators=(",", ":")).encode()
        new = json.dumps(encoded, separators=(",", ":")).encode()
        self.assertLess(len(new), len(old) * 0.4)
        exported = SimpleNamespace(evaluate=lambda _: {"slot": MOD.SLOT, "data": encoded, "sha": sha})
        self.assertEqual(MOD.read_first_slot(exported), (data, sha))

    def test_browser_exact_commit_and_readback(self):
        for scenario in ("valid", "readback", "bad-browser-bytes", "invalid-base64", "short-base64", "wrong-type", "noncanonical-base64"):
            with self.subTest(scenario=scenario):
                self.run_browser_case(scenario)

    def test_browser_never_writes_after_start_or_replacement(self):
        for scenario in ("already-started", "clicked", "hidden", "replace-button", "root-changed", "already-running", "running-unknown", "not-ready", "runtime-started", "runtime-not-ready"):
            with self.subTest(scenario=scenario):
                self.run_browser_case(scenario)

    def test_browser_preload_rejects_interrupted_lifecycle_even_after_restore(self):
        for scenario in ("pagehide", "freeze"):
            with self.subTest(scenario=scenario):
                self.run_browser_case(scenario)

    def test_browser_existing_and_concurrent_imports_never_overwrite(self):
        for scenario in ("existing", "new-slot", "concurrent"):
            with self.subTest(scenario=scenario):
                self.run_browser_case(scenario)

    def test_browser_export_stable_read_only_and_bounded(self):
        for scenario in ("valid", "pre-start", "missing", "symlink", "size", "short", "changed", "root", "disabled-before-start", "hidden-before-start", "running-unknown", "still-awaiting-start", "runtime-stopped", "runtime-awaiting", "missing-identity"):
            class SyntheticPage:
                def evaluate(self, source):
                    result = subprocess.run(
                        ["node", "--input-type=module", "-e", EXPORT_HARNESS],
                        input=json.dumps({"source":source,"scenario":scenario}),
                        text=True, capture_output=True, timeout=15, check=True)
                    output = json.loads(result.stdout)
                    if "error" in output:
                        raise ValueError(output["error"])
                    return output
            with self.subTest(scenario=scenario):
                if scenario == "valid":
                    data, sha = MOD.read_first_slot(SyntheticPage())
                    self.assertEqual(data, bytes(i % 256 for i in range(MOD.SIZE - 1)) + bytes([117]))
                    self.assertEqual(sha, hashlib.sha256(data).hexdigest())
                    with self.assertRaisesRegex(ValueError,"imported checkpoint"):
                        MOD.read_first_slot(SyntheticPage(), sha)
                else:
                    with self.assertRaises(ValueError):
                        MOD.read_first_slot(SyntheticPage())

    def test_browser_export_rejects_unstable_slot_identity_even_if_bytes_match(self):
        for scenario in ("same-bytes-replaced", "same-bytes-rewritten",
                         "replaced-at-open", "changed-during-read"):
            class SyntheticPage:
                def evaluate(self, source):
                    result = subprocess.run(
                        ["node", "--input-type=module", "-e", EXPORT_HARNESS],
                        input=json.dumps({"source":source,"scenario":scenario}),
                        text=True, capture_output=True, timeout=15, check=True)
                    output = json.loads(result.stdout)
                    if "error" in output:
                        raise ValueError(output["error"])
                    return output
            with self.subTest(scenario=scenario), self.assertRaisesRegex(ValueError, "Save changed"):
                MOD.read_first_slot(SyntheticPage())

    def test_browser_export_rejects_interrupted_lifecycle_even_after_restore(self):
        owner = self
        for scenario in ("pagehide", "freeze"):
            class SyntheticPage:
                def evaluate(self, source):
                    result = subprocess.run(
                        ["node", "--input-type=module", "-e", EXPORT_HARNESS],
                        input=json.dumps({"source":source,"scenario":scenario}),
                        text=True, capture_output=True, timeout=15)
                    owner.assertEqual(result.returncode, 0, result.stderr)
                    output = json.loads(result.stdout)
                    owner.assertRegex(output["error"], "lifecycle")
                    raise ValueError(output["error"])
            with self.subTest(scenario=scenario), self.assertRaisesRegex(ValueError, "lifecycle"):
                MOD.read_first_slot(SyntheticPage())

    def test_export_rejects_corruption_or_malformed_browser_payload(self):
        data = bytes(MOD.SIZE)
        sha = hashlib.sha256(data).hexdigest()
        encoded = base64.b64encode(data).decode("ascii")
        for slot, values, digest in (
            ("wrong.sav", encoded, sha), (MOD.SLOT, encoded[:-1], sha),
            (MOD.SLOT, list(data), sha), (MOD.SLOT, encoded, "a"*64),
            (MOD.SLOT, "!" + encoded[1:], sha), (MOD.SLOT, " " + encoded[1:], sha),
            (MOD.SLOT, "é" + encoded[1:], sha), (MOD.SLOT, encoded[:-2] + "B=", sha),
            (MOD.SLOT, encoded[:-1] + "A", sha), (MOD.SLOT, "B" + encoded[1:], sha)):
            with self.subTest(slot=slot, digest=digest):
                page = SimpleNamespace(evaluate=lambda _: {"slot":slot,"data":values,"sha":digest})
                with self.assertRaises(ValueError):
                    MOD.read_first_slot(page)

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_private_export_preserves_exact_bytes_never_replaces(self):
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder)
            repo=root/"repo";repo.mkdir()
            private=root/"private";private.mkdir(mode=0o700)
            target=private/"checkpoint.sav"
            data=bytes(MOD.SIZE);sha=hashlib.sha256(data).hexdigest()
            result=MOD.preserve_checkpoint(target,data,sha,repo)
            self.assertEqual(result,{"slot":MOD.SLOT,"size":MOD.SIZE,"sha":sha})
            self.assertEqual(MOD.verify_generated_save(target,sha),data)
            self.assertEqual(target.stat().st_mode & 0o777,0o600)
            with self.assertRaises(FileExistsError):
                MOD.preserve_checkpoint(target,data,sha,repo)
            self.assertEqual(list(private.iterdir()),[target])
            link=private/"alias.sav";link.symlink_to(private/"missing")
            with self.assertRaises(FileExistsError):
                MOD.preserve_checkpoint(link,data,sha,repo)
            with self.assertRaises(ValueError):
                MOD.preserve_checkpoint(private/"bad.sav",data,"a"*64,repo)
            self.assertFalse((private/"bad.sav").exists())

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_export_target_preflight_rejects_repository_alias_and_public_dir(self):
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder)
            repo=root/"repo";repo.mkdir(mode=0o700)
            public=root/"public";public.mkdir(mode=0o755)
            private=root/"private";private.mkdir(mode=0o700)
            alias=root/"alias";alias.symlink_to(private,target_is_directory=True)
            for target in (repo/"save.sav", public/"save.sav", alias/"save.sav", private/"save.txt"):
                with self.subTest(target=target),self.assertRaises(ValueError):
                    MOD.validate_export_target(target,repo)
            self.assertEqual(MOD.validate_export_target(private/"save.sav",repo),private/"save.sav")

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_export_concurrent_creation_keeps_winner(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder);repo=root/"repo";repo.mkdir()
            private=root/"private";private.mkdir(mode=0o700)
            target=private/"checkpoint.sav"
            data=bytes(MOD.SIZE);sha=hashlib.sha256(data).hexdigest()
            original_link=MOD.os.link
            def racing_link(src,dst,**kwargs):
                target.write_bytes(b"existing checkpoint")
                return original_link(src,dst,**kwargs)
            with patch.object(MOD.os,"link",racing_link), self.assertRaises(FileExistsError):
                MOD.preserve_checkpoint(target,data,sha,repo)
            self.assertEqual(target.read_bytes(),b"existing checkpoint")
            self.assertEqual(list(private.iterdir()),[target])

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_replaced_export_directory_before_open_is_rejected(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
            private=root/"private"; private.mkdir(mode=0o700)
            moved=root/"previous-private"; target=private/"checkpoint.sav"
            data=bytes(MOD.SIZE); sha=hashlib.sha256(data).hexdigest()
            original_open=MOD.os.open
            def racing_open(path, flags, *args, **kwargs):
                if path == private and flags & MOD.os.O_DIRECTORY:
                    private.rename(moved); private.mkdir(mode=0o700)
                return original_open(path, flags, *args, **kwargs)
            with patch.object(MOD.os,"open",racing_open), self.assertRaisesRegex(ValueError,"directory changed"):
                MOD.preserve_checkpoint(target,data,sha,repo)
            self.assertEqual(list(private.iterdir()),[])
            self.assertEqual(list(moved.iterdir()),[])

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_directory_moved_into_repository_while_staging_never_commits(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
            private=root/"private"; private.mkdir(mode=0o700)
            moved=repo/"accidental-export"; target=private/"checkpoint.sav"
            data=bytes(MOD.SIZE); sha=hashlib.sha256(data).hexdigest()
            original_fsync=MOD.os.fsync
            def racing_fsync(fd):
                original_fsync(fd)
                if not moved.exists():
                    private.rename(moved); private.mkdir(mode=0o700)
                    # The original path now refers to a different directory.
                    (private/"previous.sav").write_bytes(b"preserve me")
            with patch.object(MOD.os,"fsync",racing_fsync), self.assertRaisesRegex(ValueError,"directory changed"):
                MOD.preserve_checkpoint(target,data,sha,repo)
            self.assertEqual(list(moved.iterdir()),[])
            self.assertEqual((private/"previous.sav").read_bytes(),b"preserve me")
            self.assertFalse(target.exists())

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_directory_relocated_after_link_does_not_issue_false_receipt(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
            private=root/"private"; private.mkdir(mode=0o700)
            moved=root/"relocated"; target=private/"checkpoint.sav"
            data=bytes(MOD.SIZE); sha=hashlib.sha256(data).hexdigest()
            original_link=MOD.os.link
            def racing_link(src,dst,**kwargs):
                original_link(src,dst,**kwargs)
                private.rename(moved); private.mkdir(mode=0o700)
            with patch.object(MOD.os,"link",racing_link), self.assertRaisesRegex(ValueError,"checkpoint may already exist"):
                MOD.preserve_checkpoint(target,data,sha,repo)
            # Do not delete the valid generated save once linked, even if the
            # directory moved. Report uncertainty rather than a false receipt.
            self.assertEqual(MOD.verify_generated_save(moved/target.name,sha),data)
            self.assertFalse(target.exists())
            self.assertEqual(list(moved.iterdir()),[moved/target.name])

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_linked_checkpoint_must_still_identify_exact_private_bytes(self):
        from unittest.mock import patch
        for scenario in ("replace-identical", "rewrite", "symlink", "public-mode", "fifo"):
            with self.subTest(scenario=scenario), tempfile.TemporaryDirectory() as folder:
                root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
                private=root/"private"; private.mkdir(mode=0o700)
                target=private/"checkpoint.sav"
                data=bytes(MOD.SIZE-1)+b"x"; sha=hashlib.sha256(data).hexdigest()
                original_link=MOD.os.link
                outsider=private/"other.sav"; outsider.write_bytes(data)
                def racing_link(src,dst,**kwargs):
                    original_link(src,dst,**kwargs)
                    if scenario=="rewrite":
                        target.write_bytes(bytes(MOD.SIZE))
                    elif scenario=="public-mode":
                        target.chmod(0o644)
                    else:
                        target.unlink()
                        if scenario=="replace-identical":
                            target.write_bytes(data); target.chmod(0o600)
                        elif scenario=="symlink":
                            target.symlink_to(outsider)
                        else:
                            MOD.os.mkfifo(target,0o600)
                with patch.object(MOD.os,"link",racing_link), self.assertRaisesRegex(ValueError,"checkpoint may already exist"):
                    MOD.preserve_checkpoint(target,data,sha,repo)
                # Do not remove or overwrite any named file on an uncertain result.
                self.assertTrue(target.exists() or target.is_symlink())
                self.assertEqual(outsider.read_bytes(),data)
                self.assertFalse(any(entry.name.startswith(".colditz-checkpoint-") for entry in private.iterdir()))

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_post_link_sync_failure_preserves_named_checkpoint_without_receipt(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
            private=root/"private"; private.mkdir(mode=0o700)
            target=private/"checkpoint.sav"
            data=bytes(MOD.SIZE-1)+b"x"; sha=hashlib.sha256(data).hexdigest()
            original_fsync=MOD.os.fsync
            def failing_sync(fd):
                if target.exists():
                    raise OSError("synthetic post-link sync failure")
                return original_fsync(fd)
            with patch.object(MOD.os,"fsync",failing_sync), self.assertRaisesRegex(ValueError,"checkpoint may already exist"):
                MOD.preserve_checkpoint(target,data,sha,repo)
            self.assertEqual(MOD.verify_generated_save(target,sha),data)
            self.assertEqual(list(private.iterdir()),[target])

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_post_link_cleanup_failure_retains_recoverable_receipt_and_requires_alias_resolution(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
            private=root/"private"; private.mkdir(mode=0o700)
            target=private/"checkpoint.sav"; older=private/"older.sav"
            older.write_bytes(b"previous checkpoint fixture")
            prepared=MOD.prepare_export_target(target,repo)
            data=bytes(MOD.SIZE-1)+b"x"; sha=hashlib.sha256(data).hexdigest()
            real_unlink=MOD.os.unlink
            def failing_unlink(name,*args,**kwargs):
                if str(name).startswith(".colditz-checkpoint-") and target.exists():
                    raise PermissionError("synthetic persistent post-link cleanup failure")
                return real_unlink(name,*args,**kwargs)
            with patch.object(MOD.os,"unlink",failing_unlink), self.assertRaises(MOD.UnverifiedLinkedCheckpoint) as failure:
                MOD.preserve_checkpoint(target,data,sha,repo,prepared=prepared)
            aliases=list(private.glob(".colditz-checkpoint-*"))
            self.assertEqual(len(aliases),1)
            self.assertEqual(aliases[0].stat().st_ino,target.stat().st_ino)
            self.assertEqual(MOD.verify_generated_save(target,sha),data)
            with self.assertRaisesRegex(ValueError,"staging alias"):
                MOD.confirm_linked_checkpoint(target,data,sha,repo,prepared=prepared,linked=failure.exception.linked)
            self.assertTrue(aliases[0].exists(),"receipt retry must not mutate the alias")
            aliases[0].unlink()  # explicit operator resolution, not an automatic retry
            # Even a dangling replacement must not be followed or deleted.
            aliases[0].symlink_to(private/"missing.sav")
            with self.assertRaisesRegex(ValueError,"staging alias"):
                MOD.confirm_linked_checkpoint(target,data,sha,repo,prepared=prepared,linked=failure.exception.linked)
            self.assertTrue(aliases[0].is_symlink())
            aliases[0].unlink()
            receipt=MOD.confirm_linked_checkpoint(target,data,sha,repo,prepared=prepared,linked=failure.exception.linked)
            self.assertEqual(receipt,{"slot":MOD.SLOT,"size":MOD.SIZE,"sha":sha})
            self.assertEqual(MOD.verify_generated_save(target,sha),data)
            self.assertEqual(older.read_bytes(),b"previous checkpoint fixture")
            self.assertEqual(set(private.iterdir()),{target,older})

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_manual_cleanup_failure_retry_never_recreates_the_link(self):
        from unittest.mock import patch
        for persistent in (False, True):
            with self.subTest(persistent=persistent), tempfile.TemporaryDirectory() as folder:
                root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
                private=root/"private"; private.mkdir(mode=0o700)
                target=private/"checkpoint.sav"
                prepared=PROBE.save_transfer.prepare_export_target(target,repo)
                data=bytes(MOD.SIZE-1)+b"x"; sha=hashlib.sha256(data).hexdigest()
                real_unlink=MOD.os.unlink; real_link=MOD.os.link
                links=[]; checks=[]; prompts=[]; failed=False
                def problematic_unlink(name,*args,**kwargs):
                    nonlocal failed
                    if str(name).startswith(".colditz-checkpoint-") and target.exists() and (persistent or not failed):
                        failed=True
                        raise PermissionError("synthetic staging alias cleanup failure")
                    return real_unlink(name,*args,**kwargs)
                def count_link(*args,**kwargs):
                    links.append(True)
                    return real_link(*args,**kwargs)
                def operator(prompt):
                    prompts.append(prompt)
                    self.assertIn("verify the already-linked checkpoint",prompt)
                    self.assertEqual(target.read_bytes(),data)
                    if persistent and len(prompts)==2:
                        aliases=list(private.glob(".colditz-checkpoint-*"))
                        self.assertEqual(len(aliases),1)
                        self.assertEqual(aliases[0].stat().st_ino,target.stat().st_ino)
                        real_unlink(aliases[0])
                    if len(prompts)>2:
                        self.fail("receipt retry cannot loop indefinitely after resolution")
                    return ""
                with patch.object(PROBE,"REPO",repo), patch.object(MOD.os,"unlink",problematic_unlink), patch.object(MOD.os,"link",count_link):
                    result=PROBE.preserve_verified_snapshot(prepared,data,sha,operator,lambda:checks.append(True))
                self.assertEqual(result,{"slot":MOD.SLOT,"size":MOD.SIZE,"sha":sha})
                self.assertEqual(len(prompts),2 if persistent else 1)
                self.assertEqual(len(checks),len(prompts)+2)
                self.assertEqual(links,[True])
                self.assertEqual(list(private.iterdir()),[target])
                self.assertEqual(MOD.verify_generated_save(target,sha),data)

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_manual_retry_confirms_our_already_linked_checkpoint_without_duplicate(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
            private=root/"private"; private.mkdir(mode=0o700)
            target=private/"checkpoint.sav"; older=private/"older.sav"
            older.write_bytes(b"previous genuine checkpoint fixture")
            prepared=PROBE.save_transfer.prepare_export_target(target,repo)
            data=bytes(MOD.SIZE-1)+b"x"; sha=hashlib.sha256(data).hexdigest()
            real_sync=MOD.os.fsync; real_link=MOD.os.link
            failed=False; links=[]; checks=[]; prompts=[]; inode=[]
            def fail_once(fd):
                nonlocal failed
                if target.exists() and not failed:
                    failed=True
                    inode.append(target.stat().st_ino)
                    raise OSError("synthetic post-link directory sync failure")
                return real_sync(fd)
            def count_link(*args, **kwargs):
                links.append(True)
                return real_link(*args, **kwargs)
            def operator(prompt):
                prompts.append(prompt)
                self.assertTrue(target.exists())
                return "" if len(prompts)==1 else "skip"
            with patch.object(PROBE,"REPO",repo), patch.object(MOD.os,"fsync",fail_once), patch.object(MOD.os,"link",count_link):
                result=PROBE.preserve_verified_snapshot(prepared,data,sha,operator,lambda:checks.append(True))
            self.assertEqual(result,{"slot":MOD.SLOT,"size":MOD.SIZE,"sha":sha})
            self.assertEqual(len(prompts),1)
            self.assertEqual(len(checks),3)
            self.assertEqual(links,[True])
            self.assertEqual(target.stat().st_ino,inode[0])
            self.assertEqual(MOD.verify_generated_save(target,sha),data)
            self.assertEqual(older.read_bytes(),b"previous genuine checkpoint fixture")
            self.assertEqual(set(private.iterdir()),{target,older})

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_linked_receipt_retry_refuses_replacement_damage_or_unresolved_sync(self):
        from unittest.mock import patch
        for scenario in ("replace-identical", "modify", "symlink", "public-mode", "fifo", "move-directory", "sync-fails"):
            with self.subTest(scenario=scenario), tempfile.TemporaryDirectory() as folder:
                root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
                private=root/"private"; private.mkdir(mode=0o700)
                target=private/"checkpoint.sav"; moved=root/"moved"
                data=bytes(MOD.SIZE-1)+b"x"; sha=hashlib.sha256(data).hexdigest()
                prepared=PROBE.save_transfer.prepare_export_target(target,repo)
                real_sync=MOD.os.fsync; real_link=MOD.os.link
                failed=False; links=[]; prompts=[]
                def fail_sync(fd):
                    nonlocal failed
                    if target.exists() and (not failed or scenario=="sync-fails"):
                        failed=True
                        raise OSError("synthetic sync failure")
                    return real_sync(fd)
                def count_link(*args, **kwargs):
                    links.append(True)
                    return real_link(*args, **kwargs)
                def operator(prompt):
                    prompts.append(prompt)
                    if len(prompts)>1:
                        return "skip"
                    # Inject a different on-disk observation after the link
                    # but before the operator explicitly retries its receipt.
                    if scenario=="replace-identical":
                        target.rename(private/"original.sav")
                        target.write_bytes(data); target.chmod(0o600)
                    elif scenario=="modify":
                        target.write_bytes(bytes(MOD.SIZE))
                    elif scenario=="public-mode":
                        target.chmod(0o644)
                    elif scenario=="symlink":
                        target.rename(private/"original.sav")
                        target.symlink_to(private/"original.sav")
                    elif scenario=="fifo":
                        target.rename(private/"original.sav")
                        MOD.os.mkfifo(target,0o600)
                    elif scenario=="move-directory":
                        private.rename(moved); private.mkdir(mode=0o700)
                    return ""
                with patch.object(PROBE,"REPO",repo), patch.object(MOD.os,"fsync",fail_sync), patch.object(MOD.os,"link",count_link):
                    self.assertIsNone(PROBE.preserve_verified_snapshot(prepared,data,sha,operator,lambda:None))
                self.assertEqual(len(prompts),2)
                self.assertEqual(links,[True])
                if scenario=="move-directory":
                    self.assertEqual((moved/target.name).read_bytes(),data)
                    self.assertFalse(target.exists())
                else:
                    self.assertTrue(target.exists() or target.is_symlink())
                self.assertFalse(any(x.name.startswith(".colditz-checkpoint-") for x in private.iterdir()))

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_linked_receipt_retry_rechecks_isolation_and_requires_operator_choice(self):
        from unittest.mock import patch
        for scenario in ("skip", "late-isolation-failure", "new-target"):
            with self.subTest(scenario=scenario), tempfile.TemporaryDirectory() as folder:
                root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
                private=root/"private"; private.mkdir(mode=0o700)
                first=private/"first.sav"; second=private/"second.sav"
                prepared=PROBE.save_transfer.prepare_export_target(first,repo)
                data=bytes(MOD.SIZE-1)+b"x"; sha=hashlib.sha256(data).hexdigest()
                real_sync=MOD.os.fsync; failed=False; checks=[]; prompts=[]
                def sync_once(fd):
                    nonlocal failed
                    if first.exists() and not failed:
                        failed=True
                        raise OSError("synthetic post-link sync failure")
                    return real_sync(fd)
                def operator(prompt):
                    prompts.append(prompt)
                    self.assertEqual(first.read_bytes(),data)
                    return {"skip":"skip","late-isolation-failure":"","new-target":str(second)}[scenario]
                def boundary():
                    checks.append(True)
                    if len(checks)==2 and scenario=="late-isolation-failure":
                        raise RuntimeError("terminal browser isolation failure")
                with patch.object(PROBE,"REPO",repo), patch.object(MOD.os,"fsync",sync_once):
                    if scenario=="late-isolation-failure":
                        with self.assertRaisesRegex(RuntimeError,"terminal browser isolation"):
                            PROBE.preserve_verified_snapshot(prepared,data,sha,operator,boundary)
                    else:
                        result=PROBE.preserve_verified_snapshot(prepared,data,sha,operator,boundary)
                        if scenario=="skip":
                            self.assertIsNone(result)
                        else:
                            self.assertEqual(result["sha"],sha)
                self.assertEqual(first.read_bytes(),data)
                self.assertEqual(len(prompts),1)
                self.assertEqual(len(checks),{"skip":1,"late-isolation-failure":2,"new-target":3}[scenario])
                self.assertEqual(second.exists(),scenario=="new-target")
                if second.exists():
                    self.assertEqual(second.read_bytes(),data)

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_existing_identical_file_never_enters_link_receipt_retry(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
            private=root/"private"; private.mkdir(mode=0o700)
            target=private/"checkpoint.sav"
            prepared=PROBE.save_transfer.prepare_export_target(target,repo)
            data=bytes(MOD.SIZE-1)+b"x"; sha=hashlib.sha256(data).hexdigest()
            target.write_bytes(data); target.chmod(0o600)
            inode=target.stat().st_ino
            replies=iter(["","skip"])
            with patch.object(PROBE,"REPO",repo), patch.object(PROBE.save_transfer,"confirm_linked_checkpoint", side_effect=AssertionError("no prior successful link")):
                self.assertIsNone(PROBE.preserve_verified_snapshot(prepared,data,sha,lambda _:next(replies),lambda:None))
            self.assertEqual(target.stat().st_ino,inode)
            self.assertEqual(target.read_bytes(),data)
            self.assertEqual(list(private.iterdir()),[target])

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_export_target_identity_survives_manual_session(self):
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
            private=root/"private"; private.mkdir(mode=0o700)
            target=private/"checkpoint.sav"
            prepared=MOD.prepare_export_target(target,repo)
            private.rename(root/"relocated"); private.mkdir(mode=0o700)
            data=bytes(MOD.SIZE); sha=hashlib.sha256(data).hexdigest()
            with self.assertRaisesRegex(ValueError,"directory changed"):
                MOD.preserve_checkpoint(target,data,sha,repo,prepared=prepared)
            self.assertEqual(list(private.iterdir()),[])
            self.assertEqual(list((root/"relocated").iterdir()),[])
            # An explicitly reselected stable directory may be used.
            prepared=MOD.prepare_export_target(target,repo)
            self.assertEqual(MOD.preserve_checkpoint(target,data,sha,repo,prepared=prepared)["sha"],sha)

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_snapshot_retry_preserves_same_verified_bytes_without_another_guest_save(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
            private=root/"private"; private.mkdir(mode=0o700)
            first=private/"first.sav"; second=private/"second.sav"
            prepared=PROBE.save_transfer.prepare_export_target(first,repo)
            data=bytes(MOD.SIZE-1)+b"x"; sha=hashlib.sha256(data).hexdigest()
            first.write_bytes(b"other checkpoint")
            prompts=[]; checks=[]
            def operator(prompt):
                prompts.append(prompt)
                return str(second)
            with patch.object(PROBE,"REPO",repo):
                result=PROBE.preserve_verified_snapshot(prepared,data,sha,operator,lambda: checks.append(True))
            self.assertEqual(result["sha"],sha)
            self.assertEqual(first.read_bytes(),b"other checkpoint")
            self.assertEqual(second.read_bytes(),data)
            self.assertEqual(len(prompts),1)
            self.assertEqual(len(checks),3)

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_snapshot_retry_obeys_isolation_failure_before_second_write(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
            private=root/"private"; private.mkdir(mode=0o700)
            first=private/"first.sav"; second=private/"second.sav"
            prepared=PROBE.save_transfer.prepare_export_target(first,repo)
            data=bytes(MOD.SIZE); sha=hashlib.sha256(data).hexdigest()
            first.write_bytes(b"existing")
            n=0
            def boundary():
                nonlocal n
                n+=1
                if n==2:
                    raise RuntimeError("browser isolation lost")
            with patch.object(PROBE,"REPO",repo), self.assertRaisesRegex(RuntimeError,"isolation lost"):
                PROBE.preserve_verified_snapshot(prepared,data,sha,lambda _:str(second),boundary)
            self.assertFalse(second.exists())
            self.assertEqual(first.read_bytes(),b"existing")

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_pending_snapshot_skip_or_invalid_destination_never_overwrites(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
            private=root/"private"; private.mkdir(mode=0o700)
            target=private/"checkpoint.sav"
            prepared=PROBE.save_transfer.prepare_export_target(target,repo)
            target.write_bytes(b"existing")
            data=bytes(MOD.SIZE); sha=hashlib.sha256(data).hexdigest()
            with patch.object(PROBE,"REPO",repo):
                for answers in (["skip"], [str(repo/"forbidden.sav"), ""]):
                    replies=iter(answers)
                    self.assertIsNone(PROBE.preserve_verified_snapshot(
                        prepared,data,sha,lambda _:next(replies),lambda:None))
            self.assertEqual(target.read_bytes(),b"existing")
            self.assertEqual(list(repo.iterdir()),[])
            self.assertEqual(list(private.iterdir()),[target])

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_snapshot_pending_transport_can_recheck_without_losing_verified_bytes(self):
        from unittest.mock import patch
        for outcome in ("complete", "failed", "skip"):
            with self.subTest(outcome=outcome), tempfile.TemporaryDirectory() as folder:
                root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
                private=root/"private"; private.mkdir(mode=0o700)
                target=private/"new.sav"; existing=private/"existing.sav"
                existing.write_bytes(b"previous checkpoint")
                prepared=PROBE.save_transfer.prepare_export_target(target,repo)
                data=bytes(MOD.SIZE-1)+b"x"; sha=hashlib.sha256(data).hexdigest()
                evidence=PROBE.SessionEvidence()
                evidence.request_started(object())
                prompts=[]; checks=[]
                def boundary():
                    checks.append(True)
                    evidence.assert_transport_complete()
                def operator(prompt):
                    prompts.append(prompt)
                    self.assertFalse(target.exists(), "no write while response body pending")
                    self.assertEqual(existing.read_bytes(), b"previous checkpoint")
                    if outcome == "skip":
                        return "skip"
                    evidence.request_ended(object(), failed=outcome=="failed")
                    return ""
                with patch.object(PROBE,"REPO",repo):
                    if outcome == "failed":
                        with self.assertRaisesRegex(RuntimeError,"request-failed"):
                            PROBE.preserve_verified_snapshot(prepared,data,sha,operator,boundary)
                    else:
                        receipt=PROBE.preserve_verified_snapshot(prepared,data,sha,operator,boundary)
                        if outcome=="complete":
                            self.assertEqual(receipt["sha"],sha)
                            self.assertEqual(PROBE.save_transfer.verify_generated_save(target,sha),data)
                        else:
                            self.assertIsNone(receipt)
                self.assertEqual(len(prompts),1)
                self.assertEqual(len(checks),{"skip":1,"failed":2,"complete":3}[outcome])
                self.assertEqual(existing.read_bytes(),b"previous checkpoint")
                if outcome!="complete":
                    self.assertEqual(list(private.iterdir()),[existing])

    def test_manual_boundary_retry_never_treats_pending_cookie_or_terminal_failure_as_retryable(self):
        for failure in ("cookie", "javascript", "request-failed"):
            with self.subTest(failure=failure):
                evidence=PROBE.SessionEvidence()
                evidence.request_started(object())
                if failure == "cookie":
                    evidence._cookie_response_checks=1
                else:
                    evidence.fail(failure)
                with self.assertRaisesRegex(RuntimeError,failure):
                    PROBE.await_checkpoint_boundary(evidence.assert_transport_complete,
                                                     lambda _: self.fail("terminal evidence must not prompt"))

    def test_manual_boundary_full_recheck_after_new_request_during_storage(self):
        evidence=PROBE.SessionEvidence()
        observed=[]
        clean=dict.fromkeys(PROBE.STORAGE_TYPES,0)
        def storage(_):
            observed.append(True)
            if len(observed)==1:
                evidence.request_started(object())
            return clean
        page=SimpleNamespace(evaluate=storage)
        def operator(_):
            self.assertEqual(len(observed),1)
            evidence.request_ended(object())
            return ""
        self.assertTrue(PROBE.await_checkpoint_boundary(lambda:evidence.verify_boundary(page),operator))
        self.assertEqual(len(observed),2)

    def test_browser_launch_failure_precedes_private_save_read_and_runtime_host(self):
        from unittest.mock import patch, Mock, MagicMock
        from contextlib import redirect_stdout
        import io
        import sys
        args=SimpleNamespace(chromium=pathlib.Path("/unavailable/chromium"),
            manual=True, preload_generated_save=pathlib.Path("/private/slot.sav"),
            save_sha256="a"*64, export_generated_save=pathlib.Path("/private/new.sav"))
        launch=Mock(side_effect=RuntimeError("synthetic missing browser executable"))
        session=MagicMock()
        session.__enter__.return_value=SimpleNamespace(chromium=SimpleNamespace(launch=launch))
        # The workflow intentionally runs these synthetic tests before
        # installing Playwright; no real browser or Pillow is required.
        imports = {"PIL":SimpleNamespace(Image=None), "playwright":SimpleNamespace(),
                   "playwright.sync_api":SimpleNamespace(sync_playwright=lambda:session, expect=None)}
        with patch.dict(sys.modules,imports), \
             patch.object(PROBE,"private_host_command",return_value=["synthetic-host"]), \
             patch.object(PROBE,"private_runtime_host") as host, \
             patch.object(PROBE.save_transfer,"prepare_export_target") as prepare, \
             patch.object(PROBE.save_transfer,"verify_generated_save") as read, \
             redirect_stdout(io.StringIO()):
            with self.assertRaisesRegex(RuntimeError,"missing browser executable"):
                PROBE.run(args)
        launch.assert_called_once_with(headless=False,executable_path=str(args.chromium))
        host.assert_not_called()
        prepare.assert_not_called()
        read.assert_not_called()

    def test_launched_browser_closes_on_preparation_host_and_context_failures(self):
        from unittest.mock import patch, Mock, MagicMock
        from contextlib import contextmanager
        import sys
        args=SimpleNamespace(chromium=pathlib.Path("/synthetic/chromium"),
            manual=False, preload_generated_save=pathlib.Path("/private/slot.sav"),
            save_sha256="a"*64, export_generated_save=pathlib.Path("/private/new.sav"))
        for failure in ("prepare","save","host","context"):
            with self.subTest(failure=failure):
                order=[]
                def stage(name, result=None):
                    order.append(name)
                    if name==failure:
                        raise RuntimeError("synthetic "+name+" failure")
                    return result
                browser=SimpleNamespace(new_context=lambda **kw:stage("context"),
                    close=lambda:stage("close"))
                launch=Mock(side_effect=lambda **kw:stage("launch",browser))
                session=MagicMock()
                session.__enter__.return_value=SimpleNamespace(chromium=SimpleNamespace(launch=launch))
                @contextmanager
                def host(command):
                    stage("host")
                    try:
                        yield "http://127.0.0.1:9876/synthetic"
                    finally:
                        order.append("host-close")
                imports = {"PIL":SimpleNamespace(Image=None), "playwright":SimpleNamespace(),
                           "playwright.sync_api":SimpleNamespace(sync_playwright=lambda:session, expect=None)}
                with patch.dict(sys.modules,imports), \
                     patch.object(PROBE,"private_host_command",return_value=["synthetic-host"]), \
                     patch.object(PROBE,"private_runtime_host",side_effect=host), \
                     patch.object(PROBE.save_transfer,"prepare_export_target",
                                  side_effect=lambda *a:stage("prepare")), \
                     patch.object(PROBE.save_transfer,"verify_generated_save",
                                  side_effect=lambda *a:stage("save")):
                    with self.assertRaisesRegex(RuntimeError,"synthetic "+failure+" failure"):
                        PROBE.run(args)
                expected=["launch","prepare","save","host","context"]
                expected=expected[:expected.index(failure)+1]
                if failure=="context":
                    expected.append("host-close")
                expected.append("close")
                self.assertEqual(order,expected)

    def test_local_folder_probe_launch_precedes_private_host(self):
        from unittest.mock import patch, Mock, MagicMock
        from contextlib import redirect_stdout
        import io
        import sys
        spec = importlib.util.spec_from_file_location(
            "local_folder_probe", pathlib.Path(__file__).resolve().parent /
            "browser/colditz-private-local-folder-probe.py")
        folder = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(folder)
        args = SimpleNamespace(chromium=None, original="/private/original",
            runtime="/private/runtime", manifest="/private/pins.json")
        launch = Mock(side_effect=RuntimeError("synthetic browser launch failure"))
        session = MagicMock()
        session.__enter__.return_value = SimpleNamespace(
            chromium=SimpleNamespace(launch=launch))
        imports = {"playwright": SimpleNamespace(),
                   "playwright.sync_api": SimpleNamespace(sync_playwright=lambda: session, expect=None)}
        with patch.dict(sys.modules, imports), \
             patch.object(folder.gameplay, "private_runtime_host") as host, \
             redirect_stdout(io.StringIO()) as output:
            with self.assertRaisesRegex(RuntimeError, "synthetic browser launch failure"):
                folder.run(args)
        launch.assert_called_once_with(executable_path=None, headless=True)
        host.assert_not_called()
        self.assertIn("private runtime host was not started", output.getvalue())

    def test_local_folder_probe_closes_owned_browser_on_host_and_context_errors(self):
        from unittest.mock import patch, Mock, MagicMock
        from contextlib import contextmanager
        import sys
        spec = importlib.util.spec_from_file_location(
            "local_folder_probe", pathlib.Path(__file__).resolve().parent /
            "browser/colditz-private-local-folder-probe.py")
        folder = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(folder)
        args = SimpleNamespace(chromium=pathlib.Path("/synthetic/chromium"),
            original="/private/original", runtime="/private/runtime",
            manifest="/private/pins.json")
        for failure in ("host", "context", "init-script", "context-close"):
            with self.subTest(failure=failure):
                order = []
                def stage(name, result=None):
                    order.append(name)
                    if name == failure:
                        raise RuntimeError("synthetic " + name + " failure")
                    return result
                def initialise(**kw):
                    stage("init-script")
                    # Even when setup raises, a context whose own close
                    # subsequently fails must not leak the outer browser.
                    raise RuntimeError("synthetic init-script failure")
                ctx = SimpleNamespace(add_init_script=lambda *a, **kw: initialise(**kw),
                                      close=lambda: stage("context-close"))
                browser = SimpleNamespace(new_context=lambda **kw: stage("context", ctx),
                                          close=lambda: stage("browser-close"))
                launch = Mock(side_effect=lambda **kw: stage("launch", browser))
                session = MagicMock()
                session.__enter__.return_value = SimpleNamespace(
                    chromium=SimpleNamespace(launch=launch))
                @contextmanager
                def host(command):
                    self.assertEqual(command[2:], [
                        "--reviewed-runtime-browser-folder-rehearsal",
                        args.runtime, args.manifest])
                    self.assertNotIn(args.original, command)
                    stage("host")
                    try:
                        yield "http://127.0.0.1:9876/synthetic"
                    finally:
                        order.append("host-close")
                imports = {"playwright": SimpleNamespace(),
                           "playwright.sync_api": SimpleNamespace(sync_playwright=lambda: session, expect=None)}
                with patch.dict(sys.modules, imports), \
                     patch.object(folder.gameplay, "private_runtime_host", side_effect=host):
                    with self.assertRaisesRegex(RuntimeError, "synthetic " + failure + " failure"):
                        folder.run(args)
                launch.assert_called_once_with(executable_path=str(args.chromium), headless=True)
                expected = ["launch", "host"]
                if failure != "host":
                    expected.append("context")
                    if failure != "context":
                        expected += ["init-script", "context-close"]
                    expected.append("host-close")
                expected.append("browser-close")
                self.assertEqual(order, expected)

    def test_local_folder_resume_uses_only_runtime_host_inputs(self):
        args = SimpleNamespace(
            original="/local/original", runtime="/local/runtime", manifest="/local/pins.json",
            manual=True, sample_host_performance=False, preload_generated_save="/local/original.sav",
            save_sha256="a"*64, browser_local_folder=True,
            experimental_audio=True, experimental_drop_guard=True)
        command = PROBE.private_host_command(args)
        self.assertEqual(command[2:], [
            "--reviewed-runtime-browser-folder-rehearsal", args.runtime, args.manifest])
        self.assertNotIn(args.original, command)
        self.assertNotIn(args.preload_generated_save, command)
        args.experimental_drop_guard = False
        with self.assertRaisesRegex(ValueError, "explicit"):
            PROBE.private_host_command(args)
        args.browser_local_folder = False
        self.assertEqual(PROBE.private_host_command(args)[2:], [
            "--reviewed-runtime-audio-rehearsal", args.original, args.runtime, args.manifest])
        args.export_generated_save = "/private/checkpoint.sav"
        args.preload_generated_save = None
        args.save_sha256 = None
        with self.assertRaisesRegex(ValueError, "browser-local-folder"):
            PROBE.private_host_command(args)
        args.manual = False
        with self.assertRaisesRegex(ValueError, "manual"):
            PROBE.private_host_command(args)

    def test_backup_offer_requires_manual_checkpoint_export(self):
        args = SimpleNamespace(original="/local/original", runtime="/local/runtime",
            manifest="/local/pins.json", manual=True, sample_host_performance=False,
            preload_generated_save=None, save_sha256=None, browser_local_folder=True,
            experimental_audio=True, experimental_drop_guard=True, offer_resumption_backup=True)
        with self.assertRaisesRegex(ValueError, "checkpoint export"):
            PROBE.private_host_command(args)
        args.offer_resumption_backup = False
        self.assertIn("--reviewed-runtime-browser-folder-rehearsal", PROBE.private_host_command(args))

    def test_backup_manifest_is_exact_reviewed_candidate(self):
        expected=PROBE.REPO/"docs/ai-work/colditz-boxedwine-164-keypad-audio220-candidate.json"
        with tempfile.TemporaryDirectory() as folder:
            selected=pathlib.Path(folder)/"selected.json"
            selected.write_bytes(expected.read_bytes())
            self.assertEqual(PROBE.recorded_backup_manifest(selected),expected)
            selected.write_bytes(expected.read_bytes()+b" ")
            with self.assertRaisesRegex(ValueError,"exact recorded"):
                PROBE.recorded_backup_manifest(selected)

    def test_backup_offer_actual_portable_roundtrip_with_synthetic_pins(self):
        from unittest.mock import patch
        import zipfile
        backup=PROBE.load_resumption_backup()
        names=(*backup.__globals__["CORE"],"fsfs.js",backup.__globals__["ROOT_NAME"])
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder)
            runtime=root/"runtime"; runtime.mkdir()
            private=root/"durable"; private.mkdir(mode=0o700)
            pins=[]
            for index,name in enumerate(names):
                data=bytes([index+1])*(10+index)
                (runtime/name).write_bytes(data)
                pins.append({"path":name,"size":len(data),"sha256":hashlib.sha256(data).hexdigest()})
            checkpoint=private/"actual.sav"; data=bytes(MOD.SIZE-1)+b"x"
            checkpoint.write_bytes(data); sha=hashlib.sha256(data).hexdigest()
            target=private/"continuation.zip"
            with patch.dict(backup.__globals__,{"recorded_resumption_manifest":
                    lambda:{"variant":"synthetic fixture","files":pins}}):
                self.assertTrue(PROBE.offer_resumption_backup(runtime,checkpoint,
                    {"slot":MOD.SLOT,"size":MOD.SIZE,"sha":sha},lambda _:str(target),
                    lambda:None,backup,
                    dispatch=lambda work:PROBE.dispatch_private_disk_operation(
                        SimpleNamespace(is_closed=lambda:False,wait_for_timeout=lambda _:None),
                        SimpleNamespace(assert_clean=lambda:None),work,label="private backup")))
                result=backup.__globals__["locate_resumption_archive"](target,sha)
                self.assertTrue(result["allPinsLocated"])
            with zipfile.ZipFile(target) as archive:
                self.assertEqual(set(archive.namelist()),{"checkpoint.sav",*("runtime/"+n for n in names)})
                self.assertEqual(archive.read("checkpoint.sav"),data)
            self.assertEqual(checkpoint.read_bytes(),data)

    def test_backup_handoff_uses_successful_retargeted_save_only(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
            private=root/"private"; private.mkdir(mode=0o700)
            first=private/"first.sav"; second=private/"second.sav"
            data=bytes(MOD.SIZE-1)+b"x"; sha=hashlib.sha256(data).hexdigest()
            prepared=MOD.prepare_export_target(first,repo)
            first.write_bytes(b"older checkpoint")
            observed=[]
            def on_preserved(path, receipt):
                self.assertEqual(MOD.verify_generated_save(path,sha),data)
                observed.append((path,receipt))
            with patch.object(PROBE,"REPO",repo):
                receipt=PROBE.preserve_verified_snapshot(prepared,data,sha,lambda _:str(second),
                    lambda:None,on_preserved=on_preserved)
            self.assertEqual(observed,[(second,receipt)])
            self.assertEqual(first.read_bytes(),b"older checkpoint")

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_preservation_receipt_requires_post_write_isolation(self):
        from unittest.mock import patch
        for outcome in ("complete", "late-terminal", "pending-complete", "pending-skip"):
            with self.subTest(outcome=outcome), tempfile.TemporaryDirectory() as folder:
                root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
                private=root/"private"; private.mkdir(mode=0o700)
                target=private/"checkpoint.sav"
                prepared=MOD.prepare_export_target(target,repo)
                data=bytes(MOD.SIZE-1)+b"x"; sha=hashlib.sha256(data).hexdigest()
                checks=[]; prompts=[]; receipts=[]
                def boundary():
                    checks.append(True)
                    if len(checks)==1:
                        self.assertFalse(target.exists())
                    else:
                        self.assertEqual(MOD.verify_generated_save(target,sha),data)
                    if len(checks)==2:
                        if outcome=="late-terminal":
                            raise RuntimeError("terminal browser isolation after disk write")
                        if outcome.startswith("pending-"):
                            raise PROBE.PendingPrivateTransport("pending body after disk write")
                def operator(prompt):
                    prompts.append(prompt)
                    self.assertIn("already-preserved local file",prompt)
                    self.assertEqual(MOD.verify_generated_save(target,sha),data)
                    return "skip" if outcome=="pending-skip" else ""
                with patch.object(PROBE,"REPO",repo):
                    if outcome=="late-terminal":
                        with self.assertRaisesRegex(RuntimeError,"terminal browser isolation"):
                            PROBE.preserve_verified_snapshot(prepared,data,sha,operator,boundary,
                                on_preserved=lambda *args:receipts.append(args))
                    else:
                        receipt=PROBE.preserve_verified_snapshot(prepared,data,sha,operator,boundary,
                            on_preserved=lambda *args:receipts.append(args))
                        if outcome=="pending-skip":
                            self.assertIsNone(receipt)
                        else:
                            self.assertEqual(receipts,[(target,receipt)])
                            self.assertEqual(receipt["sha"],sha)
                self.assertEqual(len(checks),3 if outcome=="pending-complete" else 2)
                self.assertEqual(len(prompts),int(outcome.startswith("pending-")))
                if outcome in ("late-terminal","pending-skip"):
                    self.assertEqual(receipts,[])
                self.assertEqual(list(private.iterdir()),[target])
                self.assertEqual(MOD.verify_generated_save(target,sha),data)

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_snapshot_identity_precedes_disk_dispatch_and_survives_terminal_failure(self):
        from unittest.mock import patch
        import contextlib
        import io
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
            private=root/"private"; private.mkdir(mode=0o700)
            target=private/"checkpoint.sav"
            prepared=MOD.prepare_export_target(target,repo)
            data=bytes(MOD.SIZE-1)+b"x"; sha=hashlib.sha256(data).hexdigest()
            output=io.StringIO()
            receipts=[]
            def dispatch(operation):
                # Before the potentially interruptible disk write, the owner
                # must already have an independently computed identity.
                line=output.getvalue()
                self.assertIn(f"Private snapshot identity: {MOD.SIZE} bytes, SHA-256 {sha}",line)
                self.assertIn("not a durable-file or gameplay receipt",line)
                self.assertNotIn(str(target),line)
                receipt,error=operation()
                self.assertIsNone(error)
                self.assertEqual(receipt["sha"],sha)
                # Real local disk preservation succeeded, but the dispatcher
                # observed a terminal failure before returning its result.
                raise RuntimeError("terminal synthetic dispatch after local link")
            with contextlib.redirect_stdout(output), patch.object(PROBE,"REPO",repo):
                with self.assertRaisesRegex(RuntimeError,"terminal synthetic dispatch"):
                    PROBE.preserve_verified_snapshot(prepared,data,sha,
                        lambda _:self.fail("terminal failure must not prompt"),lambda:None,
                        on_preserved=lambda *args:receipts.append(args),dispatch=dispatch)
            self.assertEqual(receipts,[])
            self.assertEqual(MOD.verify_generated_save(target,sha),data)
            self.assertEqual(output.getvalue().count("Private snapshot identity:"),1)

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_snapshot_identity_once_on_retry_and_never_for_invalid_or_blocked_snapshot(self):
        from unittest.mock import patch
        import contextlib
        import io
        with tempfile.TemporaryDirectory() as folder:
            root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
            private=root/"private"; private.mkdir(mode=0o700)
            target=private/"checkpoint.sav"
            prepared=MOD.prepare_export_target(target,repo)
            data=bytes(MOD.SIZE-1)+b"y"; sha=hashlib.sha256(data).hexdigest()
            output=io.StringIO()
            attempts=[]
            def dispatch(operation):
                attempts.append(True)
                self.assertEqual(output.getvalue().count("Private snapshot identity:"),1)
                if len(attempts)==1:
                    return None,OSError("controlled local write interruption")
                return operation()
            with contextlib.redirect_stdout(output), patch.object(PROBE,"REPO",repo):
                receipt=PROBE.preserve_verified_snapshot(prepared,data,sha,
                    lambda _:"",lambda:None,dispatch=dispatch)
            self.assertEqual(receipt["sha"],sha)
            self.assertEqual(len(attempts),2)
            self.assertEqual(output.getvalue().count("Private snapshot identity:"),1)
            for scenario in ("bad-digest","blocked-boundary"):
                with self.subTest(scenario=scenario):
                    output=io.StringIO()
                    def boundary():
                        if scenario=="blocked-boundary":
                            raise RuntimeError("terminal isolation")
                    with contextlib.redirect_stdout(output):
                        with self.assertRaises((ValueError,RuntimeError)):
                            PROBE.preserve_verified_snapshot(prepared,data,
                                "0"*64 if scenario=="bad-digest" else sha,
                                lambda _:self.fail("must not prompt"),boundary,
                                dispatch=lambda _:self.fail("must not dispatch"))
                    self.assertNotIn("Private snapshot identity:",output.getvalue())

    @unittest.skipUnless(MOD.os.name=="posix", "POSIX private checkpoint host")
    def test_checkpoint_disk_sync_pumps_browser_and_terminal_dispatch_joins_write(self):
        from unittest.mock import patch
        import threading
        owner=threading.get_ident()
        for terminal in (False, True):
            with self.subTest(terminal=terminal), tempfile.TemporaryDirectory() as folder:
                root=pathlib.Path(folder); repo=root/"repo"; repo.mkdir()
                private=root/"private"; private.mkdir(mode=0o700)
                target=private/"checkpoint.sav"
                prepared=MOD.prepare_export_target(target,repo)
                data=bytes(MOD.SIZE-1)+b"x"; sha=hashlib.sha256(data).hexdigest()
                sync_entered, release=threading.Event(), threading.Event()
                fsync=MOD.os.fsync; calls=[]; receipts=[]
                def blocked_sync(fd):
                    self.assertNotEqual(threading.get_ident(),owner)
                    calls.append("sync")
                    sync_entered.set()
                    self.assertTrue(release.wait(2),"Owner did not pump during checkpoint sync")
                    return fsync(fd)
                def pump(_):
                    self.assertEqual(threading.get_ident(),owner)
                    self.assertTrue(sync_entered.wait(2))
                    calls.append("pump")
                    release.set()
                def clean():
                    self.assertEqual(threading.get_ident(),owner)
                    if terminal and release.is_set():
                        # Even a ValueError from the browser side is terminal,
                        # not a local preservation error to retry.
                        raise ValueError("terminal synthetic dispatcher violation")
                page=SimpleNamespace(is_closed=lambda:False,wait_for_timeout=pump)
                evidence=SimpleNamespace(assert_clean=clean)
                def operator(_):
                    self.fail("A terminal dispatch failure must not prompt a retry")
                def preserve():
                    return PROBE.preserve_verified_snapshot(prepared,data,sha,operator,clean,
                        on_preserved=lambda *args:receipts.append(args),
                        dispatch=lambda work:PROBE.dispatch_private_disk_operation(
                            page,evidence,work,label="private checkpoint"))
                with patch.object(PROBE,"REPO",repo), patch.object(MOD.os,"fsync",blocked_sync):
                    if terminal:
                        with self.assertRaisesRegex(ValueError,"terminal synthetic dispatcher"):
                            preserve()
                    else:
                        result=preserve()
                        self.assertEqual(receipts,[(target,result)])
                self.assertIn("pump",calls)
                self.assertEqual(MOD.verify_generated_save(target,sha),data)
                self.assertEqual(list(private.iterdir()),[target])
                if terminal:
                    self.assertEqual(receipts,[])

    def test_backup_offer_explicit_paths_and_failed_backup_do_not_resave(self):
        from unittest.mock import Mock
        receipt={"slot":MOD.SLOT,"size":MOD.SIZE,"sha":"a"*64}
        checkpoint=pathlib.Path("/private/actual.sav")
        backup=Mock(side_effect=[FileExistsError("exists"),{"allPinsLocated":True}])
        boundary=Mock()
        replies=iter(["/private/existing.zip","/private/new.zip"])
        self.assertTrue(PROBE.offer_resumption_backup("/private/runtime",checkpoint,receipt,
            lambda _:next(replies),boundary,backup,dispatch=lambda work:work()))
        self.assertEqual([c.args for c in backup.call_args_list],[
            ("/private/runtime",checkpoint,receipt["sha"],pathlib.Path("/private/existing.zip")),
            ("/private/runtime",checkpoint,receipt["sha"],pathlib.Path("/private/new.zip"))])
        self.assertEqual(boundary.call_count,4)
        backup.reset_mock()
        self.assertFalse(PROBE.offer_resumption_backup("/private/runtime",checkpoint,receipt,
            lambda _:"",boundary,backup,dispatch=lambda work:work()))
        backup.assert_not_called()

    def test_backup_copy_keeps_browser_dispatcher_on_its_owner_thread(self):
        import threading
        owner = threading.get_ident()
        work_can_finish = threading.Event()
        observations = []

        def backup(*args):
            self.assertNotEqual(threading.get_ident(), owner)
            observations.append("copy")
            self.assertTrue(work_can_finish.wait(2), "browser dispatcher stopped during local copy")
            return {"allPinsLocated": True}

        def pump(ms):
            self.assertEqual(threading.get_ident(), owner)
            self.assertGreater(ms, 0)
            observations.append("pump")
            work_can_finish.set()

        def check():
            self.assertEqual(threading.get_ident(), owner)
            observations.append("clean")

        page=SimpleNamespace(is_closed=lambda:False, wait_for_timeout=pump)
        evidence=SimpleNamespace(assert_clean=check)
        receipt={"sha":"a"*64}
        self.assertTrue(PROBE.offer_resumption_backup("runtime",pathlib.Path("slot.sav"),
            receipt,lambda _:"/private/backup.zip",check,backup,
            dispatch=lambda work:PROBE.dispatch_private_disk_operation(page,evidence,work,label="private backup")))
        self.assertIn("copy",observations)
        self.assertIn("pump",observations)
        self.assertEqual(observations[-1],"clean")

    def test_backup_dispatch_terminal_failure_joins_copy_and_does_not_retry(self):
        import threading
        owner=threading.get_ident()
        work_can_finish=threading.Event()
        completed=threading.Event()
        closed=False
        def backup(*_):
            self.assertTrue(work_can_finish.wait(2))
            completed.set()
            return {"allPinsLocated":True}
        def pump(_):
            nonlocal closed
            self.assertEqual(threading.get_ident(), owner)
            closed=True
            work_can_finish.set()
        page=SimpleNamespace(is_closed=lambda:False,wait_for_timeout=pump)
        def clean():
            self.assertEqual(threading.get_ident(),owner)
            if closed:
                raise RuntimeError("terminal browser isolation failure")
        evidence=SimpleNamespace(assert_clean=clean)
        prompts=[]
        def operator(prompt):
            prompts.append(prompt)
            if len(prompts)>1:
                self.fail("terminal browser failure became an optional backup retry")
            return "/private/backup.zip"
        with self.assertRaisesRegex(RuntimeError,"terminal browser isolation failure"):
            PROBE.offer_resumption_backup("runtime",pathlib.Path("slot.sav"),
                {"sha":"a"*64},operator,lambda:None,backup,
                dispatch=lambda work:PROBE.dispatch_private_disk_operation(page,evidence,work,label="private backup"))
        self.assertTrue(completed.is_set())
        self.assertEqual(len(prompts),1)

    def test_backup_dispatch_page_closure_is_terminal_even_if_copy_succeeds(self):
        import threading
        release=threading.Event()
        closed=False
        completed=threading.Event()
        def pump(_):
            nonlocal closed
            closed=True
            release.set()
        def copy():
            self.assertTrue(release.wait(2))
            completed.set()
            return True
        page=SimpleNamespace(is_closed=lambda:closed,wait_for_timeout=pump)
        evidence=SimpleNamespace(assert_clean=lambda:None)
        with self.assertRaisesRegex(RuntimeError,"closed during private backup"):
            PROBE.dispatch_private_disk_operation(page,evidence,copy,label="private backup")
        self.assertTrue(completed.is_set())

    def test_backup_failure_does_not_swallow_terminal_browser_boundary(self):
        from unittest.mock import Mock
        receipt={"slot":MOD.SLOT,"size":MOD.SIZE,"sha":"a"*64}
        backup=Mock(side_effect=RuntimeError("synthetic optional backup failure"))
        boundary=Mock(side_effect=[None,RuntimeError("terminal isolation failure")])
        with self.assertRaisesRegex(RuntimeError,"terminal isolation failure"):
            PROBE.offer_resumption_backup("/private/runtime",pathlib.Path("/private/actual.sav"),
                receipt,lambda _:"/private/new.zip",boundary,backup,dispatch=lambda work:work())
        self.assertEqual(backup.call_count,1)

    def test_browser_local_resume_request_boundary(self):
        origin = "http://127.0.0.1:12345"
        for url, method, expected in (
            (origin+"/private/boxedwine.js", "GET", True),
            (origin+"/private/boxedwine.html?app=ccg-colditz-private.zip", "GET", True),
            (origin+"/private/ccg-colditz-private.zip", "GET", False),
            (origin+"/private/ccg-local-folder.mjs", "POST", False),
            (origin+"/private/boxedwine.js", "HEAD", False),
            (origin+"1/private/boxedwine.js", "GET", False),
            ("https://example.invalid/boxedwine.js", "GET", False),
        ):
            with self.subTest(url=url, method=method):
                self.assertEqual(PROBE.request_allowed(url, method, origin, True), expected)
        self.assertTrue(PROBE.request_allowed(origin+"/private/ccg-colditz-private.zip", "HEAD", origin, False))


if __name__ == "__main__":
    unittest.main()
