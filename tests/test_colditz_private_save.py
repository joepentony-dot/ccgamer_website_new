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
const listeners = new Set(), saved = new Map(), writes = [];
const start = {
  isConnected:true, disabled:false, hidden:false, style:{display:'block'},
  getClientRects:()=>[{}],
  addEventListener:(event,fn,capture)=>{assert.equal(event,'click'); assert.equal(capture,true);listeners.add(fn)},
  removeEventListener:(event,fn,capture)=>{assert.equal(event,'click');assert.equal(capture,true);listeners.delete(fn)}
};
let currentStart = start;
const document = {getElementById:()=>currentStart};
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
if (scenario==='replace-button') currentStart={...start};
if (scenario==='root-changed') ROOT='/wrong';
if (scenario==='new-slot') saved.set(path,existing);
finishDigest();
const result=await settled;
assert.equal(listeners.size,0,'temporary listener leaked');
if (scenario==='valid') {
  assert.equal(result[0].status,'fulfilled');
  assert.deepEqual(result[0].value,{slot:'colditz_01.sav',size:100202,sha:args.sha});
  assert.deepEqual(saved.get(path),Uint8Array.from(args.data));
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
    ['existing','new-slot'].includes(scenario)?/overwrite/:/before Start|checksum/);
  assert.equal(writes.length,0);
  if (['existing','new-slot'].includes(scenario)) assert.equal(saved.get(path),existing);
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

    def test_preload_rejects_before_page_interaction(self):
        with self.assertRaisesRegex(ValueError, "checksum"):
            MOD.preload_first_slot(None, b"invalid", "a"*64)

    def run_browser_case(self, scenario):
        class SyntheticPage:
            def evaluate(self, source, args):
                if scenario == "bad-browser-bytes":
                    args["data"][0] = 1  # Simulate corruption in browser input.
                result = subprocess.run(
                    ["node", "--input-type=module", "-e", NODE_HARNESS],
                    input=json.dumps({"source":source, "args":args, "scenario":scenario}),
                    text=True, capture_output=True, timeout=15)
                if result.returncode:
                    raise AssertionError(result.stderr)
        data = bytes(MOD.SIZE)
        MOD.preload_first_slot(SyntheticPage(), data, hashlib.sha256(data).hexdigest())

    def test_browser_exact_commit_and_readback(self):
        for scenario in ("valid", "readback", "bad-browser-bytes"):
            with self.subTest(scenario=scenario):
                self.run_browser_case(scenario)

    def test_browser_never_writes_after_start_or_replacement(self):
        for scenario in ("already-started", "clicked", "hidden", "replace-button", "root-changed"):
            with self.subTest(scenario=scenario):
                self.run_browser_case(scenario)

    def test_browser_existing_and_concurrent_imports_never_overwrite(self):
        for scenario in ("existing", "new-slot", "concurrent"):
            with self.subTest(scenario=scenario):
                self.run_browser_case(scenario)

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
        args.manual = False
        with self.assertRaisesRegex(ValueError, "manual"):
            PROBE.private_host_command(args)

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
