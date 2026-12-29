"""No upstream network calls or game assets; preflight uses a synthetic loopback fixture."""
import copy
import functools
import http.server
import threading
import hashlib
import importlib.util
import io
import ssl
import urllib.error
import urllib.request
import json
import os
import tempfile
import zipfile
from pathlib import Path
import unittest
from unittest.mock import Mock, patch

SCRIPT = Path(__file__).resolve().parents[1] / "scripts/colditz-acquire-boxedwine.py"
SPEC = importlib.util.spec_from_file_location("colditz_acquire", SCRIPT)
MOD = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MOD)
PREFLIGHT_SPEC = importlib.util.spec_from_file_location(
    "colditz_preflight", SCRIPT.parents[1] / "tests/browser/colditz-runtime-preflight.py")
PREFLIGHT = importlib.util.module_from_spec(PREFLIGHT_SPEC)
PREFLIGHT_SPEC.loader.exec_module(PREFLIGHT)


def identity_fixture():
    fields = {"schema_version": 1, "mode": "single-threaded-non-jit",
              "source": {"commit": MOD.COMMIT, "dirty": None},
              "runtime": {'boxedwine-shell.js': {'bytes': 161166, 'sha256': '037e856f44acbcc3854b9aaece0a4c36f4b1ca12fc34a1fa9635e3c5509abbbb'}, 'boxedwine.css': {'bytes': 5276, 'sha256': '6712a644ebf887ce353059bb5e4666ad538adfb711ed841ab357eddb87d9553b'}, 'boxedwine.html': {'bytes': 2588, 'sha256': 'e948d6f905189bb8d5fe956a4cf1fb5ab802a3123ca9c7c61da76c9c47d8e466'}, 'boxedwine.js': {'bytes': 305828, 'sha256': '5eafdc03f9514cc25163631747d96403b2a893285c200234dbf9508b865a9f63'}, 'boxedwine.wasm': {'bytes': 3140487, 'sha256': '4f1e0ac9678be0e19914df31eb9c11605c89f89e1241cc7d6acd8b2d3c39d311'}},
              "filesystem": {"archive": dict(MOD.ROOT), "webgl_wined3d": dict(MOD.WINE_DLL_ID)}}
    return sign(fields)


def sign(fields):
    canonical = json.dumps(fields, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode()
    return {"schema_version": 1, "builds": {"st": {MOD.ROOT_NAME: {
        "id": "bwgl-" + hashlib.sha256(canonical).hexdigest(), **fields}}}}


class AcquisitionBoundary(unittest.TestCase):
    def test_exact_identity(self):
        data = identity_fixture()
        self.assertEqual(MOD.COMMIT, MOD.validate_identity(data)["source"]["commit"])
        altered = copy.deepcopy(data)
        altered["builds"]["st"][MOD.ROOT_NAME]["runtime"]["boxedwine.wasm"]["bytes"] = 1
        with self.assertRaisesRegex(ValueError, "identity hash"):
            MOD.validate_identity(altered)

    def test_resigned_wrong_parameters_rejected(self):
        for key, value in (("mode", "single-threaded-jit"), ("source", {"commit": "0" * 40}),
                           ("filesystem", {"archive": {"bytes": 1}, "webgl_wined3d": MOD.WINE_DLL_ID}),
                           ("runtime", {"unexpected": {"bytes": 10, "sha256": "1" * 64}})):
            with self.subTest(key=key):
                fields = identity_fixture()["builds"]["st"][MOD.ROOT_NAME]
                fields.pop("id")
                fields[key] = value
                with self.assertRaises(ValueError):
                    MOD.validate_identity(sign(fields))

    def test_resigned_substitution_rejected(self):
        fields = identity_fixture()["builds"]["st"][MOD.ROOT_NAME]
        fields.pop("id")
        fields["runtime"]["boxedwine.js"]["sha256"] = "2" * 64
        with self.assertRaisesRegex(ValueError, "content identity"):
            MOD.validate_identity(sign(fields))

    def test_receipt_canonical_identity_matches_exact_published_pin(self):
        receipt = MOD.pinned_identity_receipt()
        self.assertEqual(receipt, identity_fixture())
        self.assertEqual(MOD.validate_identity(receipt)["id"], MOD.CONTENT_ID)
        # The receipt is fresh, not a mutable shared override.
        receipt["builds"]["st"][MOD.ROOT_NAME]["runtime"]["boxedwine.js"]["bytes"] = 0
        self.assertEqual(MOD.validate_identity(MOD.pinned_identity_receipt())["id"], MOD.CONTENT_ID)

    def test_exact_missing_identity_uses_receipt_without_substitution(self):
        url = MOD.BASE + "graphics-builds.json"
        for code in (404, 410):
            with self.subTest(code=code), tempfile.TemporaryDirectory() as temp:
                target = Path(temp) / "identity.json"
                with patch.object(MOD, "receive", side_effect=urllib.error.HTTPError(url, code, "Gone", {}, None)) as get:
                    actual = MOD.acquire_identity(target)
                self.assertEqual(actual, MOD.validate_identity(identity_fixture()))
                self.assertEqual(json.loads(target.read_text()), identity_fixture())
                get.assert_called_once_with(url, target, limit=256 * 1024)

    def test_identity_not_replaced_after_integrity_or_nonmissing_failure(self):
        url = MOD.BASE + "graphics-builds.json"
        cases = [urllib.error.HTTPError(url, 403, "Forbidden", {}, None),
                 urllib.error.HTTPError(url + ".different", 404, "Not Found", {}, None),
                 MOD.InterruptedTransfer("TimeoutError"), ValueError("Unexpected redirect")]
        for failure in cases:
            with self.subTest(failure=failure), tempfile.TemporaryDirectory() as temp, patch.object(MOD, "receive", side_effect=failure):
                target = Path(temp) / "identity.json"
                with self.assertRaises(type(failure)):
                    MOD.acquire_identity(target)
                self.assertFalse(target.exists())
        with tempfile.TemporaryDirectory() as temp:
            target = Path(temp) / "identity.json"
            def bad(_url, dest, **_kwargs):
                altered = identity_fixture()
                altered["builds"]["st"][MOD.ROOT_NAME]["id"] = "bwgl-" + "0" * 64
                dest.write_text(json.dumps(altered))
            with patch.object(MOD, "receive", side_effect=bad):
                with self.assertRaisesRegex(ValueError, "identity hash"):
                    MOD.acquire_identity(target)
            source = Path(temp) / "local.json"
            source.write_text("{}")
            with patch.object(MOD, "receive") as get:
                with self.assertRaisesRegex(ValueError, "identity schema"):
                    MOD.acquire_identity(Path(temp) / "new-identity.json", local_identity=source)
                get.assert_not_called()

    def test_local_build_uses_receipt_without_network_identity(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(MOD, "receive") as get:
            target = Path(temp) / "identity.json"
            actual = MOD.acquire_identity(target, use_local_build=True)
            self.assertEqual(actual, MOD.validate_identity(identity_fixture()))
            get.assert_not_called()

    def test_missing_core_uses_only_exact_official_archive_and_checks_every_member(self):
        with tempfile.TemporaryDirectory() as temp:
            stage = Path(temp)
            runtime = stage / "runtime"
            runtime.mkdir()
            payloads = {name: ("synthetic " + name).encode() for name in MOD.CORE}
            identity = {"runtime": {name: {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
                                    for name, data in payloads.items()}}
            def archive_bytes(alter=False):
                stream = io.BytesIO()
                with zipfile.ZipFile(stream, "w") as archive:
                    for name, data in payloads.items():
                        if alter and name == "boxedwine.wasm":
                            data = b"z" * len(data)
                        archive.writestr("Web/SingleThreaded/" + name, data)
                    archive.writestr("unrelated.txt", b"not extracted")
                return stream.getvalue()
            calls = []
            def download(url, dest, *, limit, expected=None):
                calls.append((url, limit, expected))
                if url == MOD.BASE + "st/boxedwine.html":
                    dest.write_bytes(payloads[dest.name])
                elif url == MOD.BASE + "st/boxedwine.js":
                    raise urllib.error.HTTPError(url, 404, "Not Found", {}, None)
                elif url == MOD.BUILD_URL:
                    dest.write_bytes(archive_bytes())
                    return {"bytes": dest.stat().st_size, "sha256": hashlib.sha256(dest.read_bytes()).hexdigest()}
                else:
                    self.fail("unexpected URL " + url)
            with patch.object(MOD, "receive", side_effect=download), patch.object(MOD, "BUILD_BYTES", len(archive_bytes())):
                MOD.acquire_core(stage, runtime, identity)
            self.assertEqual([url for url, _, _ in calls], [MOD.BASE + "st/boxedwine.html", MOD.BASE + "st/boxedwine.js", MOD.BUILD_URL])
            self.assertEqual(calls[-1][1], len(archive_bytes()))
            self.assertEqual({p.name: p.read_bytes() for p in runtime.iterdir()}, payloads)
            self.assertFalse((stage / "build-164.zip").exists())
            # Archive substitution, even with correct size, must fail the member's pin.
            bad = stage / "bad.zip"
            bad.write_bytes(archive_bytes(alter=True))
            with patch.object(MOD, "BUILD_BYTES", len(archive_bytes())), \
                    self.assertRaisesRegex(ValueError, "hash/size mismatch"):
                MOD.acquire_core(stage, runtime, identity, local_build=bad)

    def test_explicit_local_core_recovers_only_exact_members_without_network(self):
        with tempfile.TemporaryDirectory() as temp:
            parent = Path(temp)
            core = parent / "old-runtime"
            core.mkdir()
            payloads = {name: ("synthetic " + name).encode() for name in MOD.CORE}
            payloads["boxedwine.html"] = (
                b"<link rel=stylesheet href=boxedwine.css>"
                b"<script src=boxedwine-shell.js></script>"
                b"<script src=boxedwine.js></script><script src=fsfs.js></script>"
            )
            specs = {name: {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
                     for name, data in payloads.items()}
            for name, data in payloads.items():
                (core / name).write_bytes(data)
            (core / "unrelated.bin").write_bytes(b"never copied")
            aux = parent / "fsfs.js"
            aux.write_bytes(b"synthetic auxiliary")
            aux_spec = MOD.digest(aux)
            root = parent / MOD.ROOT_NAME
            dll = b"synthetic Wine DLL"
            with zipfile.ZipFile(root, "w") as archive:
                archive.writestr(MOD.WINE_DLL, dll)
            root_spec = MOD.digest(root)
            dll_spec = {"entry": MOD.WINE_DLL, "bytes": len(dll),
                        "sha256": hashlib.sha256(dll).hexdigest()}
            out = parent / "recovered"
            # Only this synthetic fixture substitutes the exact byte spec;
            # production continues to validate the published identity.
            identity = {"id": MOD.CONTENT_ID, "runtime": specs}
            with patch.object(MOD, "validate_identity", return_value=identity) as validate, \
                    patch.object(MOD, "AUX", aux_spec), patch.object(MOD, "ROOT", root_spec), \
                    patch.object(MOD, "WINE_DLL_ID", dll_spec), \
                    patch.object(MOD, "verify_root", wraps=MOD.verify_root) as verify, patch.object(MOD, "receive") as get:
                MOD.acquire(out, root, local_fsfs=aux, local_core=core)
                get.assert_not_called()
                self.assertGreaterEqual(validate.call_count, 1)
                verify.assert_called_once()
                self.assertNotEqual(verify.call_args.args[0], root)
            runtime = out / "runtime"
            self.assertEqual({p.name for p in runtime.iterdir()},
                             set(MOD.CORE) | {"fsfs.js", MOD.ROOT_NAME})
            for name, data in payloads.items():
                self.assertEqual((runtime / name).read_bytes(), data)
                self.assertEqual((core / name).read_bytes(), data)
            self.assertEqual((runtime / "fsfs.js").read_bytes(), aux.read_bytes())
            self.assertEqual((runtime / MOD.ROOT_NAME).read_bytes(), root.read_bytes())

    def test_local_core_missing_mismatched_or_linked_member_fails_closed(self):
        for problem in ("missing", "wrong-size", "wrong-hash", "symlink", "directory"):
            with self.subTest(problem=problem), tempfile.TemporaryDirectory() as temp:
                parent = Path(temp)
                core = parent / "old-runtime"
                core.mkdir()
                payloads = {name: ("synthetic " + name).encode() for name in MOD.CORE}
                specs = {name: {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
                         for name, data in payloads.items()}
                for name, data in payloads.items():
                    (core / name).write_bytes(data)
                target = core / "boxedwine.wasm"
                original = target.read_bytes()
                target.unlink()
                if problem == "wrong-size":
                    target.write_bytes(original + b"x")
                elif problem == "wrong-hash":
                    target.write_bytes(b"x" * len(original))
                elif problem == "symlink":
                    external = parent / "outside.wasm"
                    external.write_bytes(original)
                    target.symlink_to(external)
                elif problem == "directory":
                    target.mkdir()
                out = parent / "new-runtime"
                with patch.object(MOD, "validate_identity", return_value={"runtime": specs}), \
                        patch.object(MOD, "receive") as get:
                    with self.assertRaises((ValueError, FileNotFoundError)):
                        MOD.acquire(out, None, local_core=core)
                get.assert_not_called()
                self.assertFalse(out.exists())
                self.assertFalse(list(parent.glob("ccg-boxedwine-*")))

    def test_local_core_still_requires_exact_production_identity_and_is_exclusive(self):
        with tempfile.TemporaryDirectory() as temp:
            parent = Path(temp)
            local = parent / "old-runtime"
            local.mkdir()
            for name in MOD.CORE:
                (local / name).write_bytes(b"not the pinned file")
            out = parent / "new-runtime"
            with patch.object(MOD, "receive") as get:
                with self.assertRaisesRegex(ValueError, "hash/size mismatch"):
                    MOD.acquire(out, None, local_core=local)
                with self.assertRaisesRegex(ValueError, "mutually exclusive"):
                    MOD.acquire(out, None, local_build=parent / "build.zip", local_core=local)
                get.assert_not_called()
            self.assertFalse(out.exists())

    def test_local_identity_is_bounded_regular_exclusive_snapshot(self):
        with tempfile.TemporaryDirectory() as temp:
            parent = Path(temp)
            source = parent / "identity.json"
            source.write_text(json.dumps(identity_fixture()))
            link = parent / "linked.json"
            link.symlink_to(source)
            target = parent / "staged.json"
            with patch.object(MOD, "receive") as get:
                with self.assertRaisesRegex(ValueError, "regular local"):
                    MOD.acquire_identity(target, local_identity=link)
                self.assertFalse(target.exists())
                target.write_bytes(b"prior receipt")
                with self.assertRaises(FileExistsError):
                    MOD.acquire_identity(target, local_identity=source)
                self.assertEqual(target.read_bytes(), b"prior receipt")
                target.unlink()
                self.assertEqual(MOD.acquire_identity(target, local_identity=source),
                                 MOD.validate_identity(identity_fixture()))
                get.assert_not_called()
            self.assertEqual(source.read_bytes(), target.read_bytes())

    def test_snapshot_rejects_growing_or_truncated_input_and_never_overwrites(self):
        for change in ("growth", "truncate"):
            with self.subTest(change=change), tempfile.TemporaryDirectory() as temp:
                parent = Path(temp)
                source = parent / "old"
                target = parent / "staged"
                source.write_bytes(b"initial")
                real_fstat = os.fstat

                def change_after_open(fd):
                    observed = real_fstat(fd)
                    if change == "growth":
                        with source.open("ab") as stream:
                            stream.write(b"more")
                    else:
                        source.write_bytes(b"x")
                    return observed

                with patch.object(MOD.os, "fstat", side_effect=change_after_open):
                    with self.assertRaisesRegex(ValueError, "size"):
                        MOD.stage_local_snapshot(source, target, limit=100)
                self.assertFalse(target.exists())
                target.write_bytes(b"prior verified file")
                with self.assertRaises(FileExistsError):
                    MOD.stage_local_snapshot(source, target, limit=100)
                self.assertEqual(target.read_bytes(), b"prior verified file")

    @unittest.skipUnless(hasattr(os, "mkfifo"), "requires POSIX FIFO")
    def test_snapshot_refuses_nonregular_local_file_without_opening_it(self):
        with tempfile.TemporaryDirectory() as temp:
            source = Path(temp) / "pipe"
            target = Path(temp) / "staged"
            os.mkfifo(source)
            with patch.object(MOD.os, "open") as opened:
                with self.assertRaisesRegex(ValueError, "regular local"):
                    MOD.stage_local_snapshot(source, target, limit=100)
                opened.assert_not_called()
            self.assertFalse(target.exists())

    def test_local_root_rejects_symlink_before_raw_zip_validation(self):
        with tempfile.TemporaryDirectory() as temp:
            parent = Path(temp)
            root = parent / MOD.ROOT_NAME
            root.write_bytes(b"synthetic root bytes")
            link = parent / "linked-root.zip"
            link.symlink_to(root)
            out = parent / "recovered"
            identity = {"id": MOD.CONTENT_ID, "runtime": {
                name: {"bytes": 0, "sha256": "0" * 64} for name in MOD.CORE}}
            def core(_stage, runtime, *_args):
                (runtime / "boxedwine.html").write_text(
                    "<script src=boxedwine.js></script><script src=boxedwine-shell.js></script>"
                    "<link rel=stylesheet href=boxedwine.css>")
            with patch.object(MOD, "ROOT", MOD.digest(root)), \
                    patch.object(MOD, "acquire_identity", return_value=identity), \
                    patch.object(MOD, "acquire_core", side_effect=core), \
                    patch.object(MOD, "verify_root") as verify, patch.object(MOD, "receive") as get:
                with self.assertRaisesRegex(ValueError, "regular local"):
                    MOD.acquire(out, link)
                verify.assert_not_called()
                get.assert_not_called()
            self.assertFalse(out.exists())
            self.assertEqual(root.read_bytes(), b"synthetic root bytes")

    def test_local_archive_is_exact_sized_regular_and_staged_before_zip_parsing(self):
        with tempfile.TemporaryDirectory() as temp:
            parent = Path(temp)
            runtime = parent / "runtime"
            runtime.mkdir()
            source = parent / "original.zip"
            payloads = {name: ("synthetic " + name).encode() for name in MOD.CORE}
            identity = {"runtime": {name: {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
                                    for name, data in payloads.items()}}
            with zipfile.ZipFile(source, "w") as archive:
                for name, data in payloads.items():
                    archive.writestr("Web/SingleThreaded/" + name, data)
            original = source.read_bytes()
            link = parent / "link.zip"
            link.symlink_to(source)
            with patch.object(MOD, "BUILD_BYTES", len(original)), patch.object(MOD, "receive") as get:
                with self.assertRaisesRegex(ValueError, "regular local"):
                    MOD.acquire_core(parent, runtime, identity, local_build=link)
                source.write_bytes(original + b"extra")
                with self.assertRaisesRegex(ValueError, "size"):
                    MOD.acquire_core(parent, runtime, identity, local_build=source)
                self.assertEqual(list(runtime.iterdir()), [])
                source.write_bytes(original)
                zip_open = zipfile.ZipFile
                with patch.object(MOD.zipfile, "ZipFile", wraps=zip_open) as opened:
                    MOD.acquire_core(parent, runtime, identity, local_build=source)
                    parsed = Path(opened.call_args.args[0])
                    self.assertNotEqual(parsed, source)
                    self.assertFalse(parsed.exists())
                get.assert_not_called()
            self.assertEqual(source.read_bytes(), original)
            self.assertEqual({p.name: p.read_bytes() for p in runtime.iterdir()}, payloads)

    def test_both_official_paths_missing_fails_closed_without_output(self):
        with tempfile.TemporaryDirectory() as temp:
            parent = Path(temp)
            out = parent / "new-runtime"
            def missing(url, *_args, **_kwargs):
                raise urllib.error.HTTPError(url, 404, "Not Found", {}, None)
            with patch.object(MOD, "receive", side_effect=missing) as get:
                with self.assertRaisesRegex(RuntimeError, "restore the previously acquired local --local-build"):
                    MOD.acquire(out, None)
            self.assertEqual([call.args[0] for call in get.call_args_list], [
                MOD.BASE + "graphics-builds.json", MOD.BASE + "st/boxedwine.html", MOD.BUILD_URL])
            self.assertFalse(out.exists())
            self.assertEqual(list(parent.iterdir()), [])

    def test_fallback_archive_must_match_recorded_size_before_extraction(self):
        with tempfile.TemporaryDirectory() as temp:
            stage = Path(temp)
            runtime = stage / "runtime"
            runtime.mkdir()
            identity = MOD.validate_identity(identity_fixture())
            def wrong_archive(url, dest, **_kwargs):
                if url == MOD.BUILD_URL:
                    dest.write_bytes(b"too short")
                else:
                    raise urllib.error.HTTPError(url, 404, "Not Found", {}, None)
            with patch.object(MOD, "receive", side_effect=wrong_archive), patch.object(MOD, "extract_verified") as extract:
                with self.assertRaisesRegex(ValueError, "archive size differs"):
                    MOD.acquire_core(stage, runtime, identity)
                extract.assert_not_called()
            self.assertFalse((stage / "build-164.zip").exists())
            self.assertEqual(list(runtime.iterdir()), [])

    def test_core_does_not_fallback_on_wrong_hash_or_nonmissing_http(self):
        for failure in (ValueError("hash/size mismatch"), urllib.error.HTTPError(MOD.BASE + "st/boxedwine.html", 403, "Forbidden", {}, None), MOD.InterruptedTransfer("TimeoutError")):
            with self.subTest(failure=failure), tempfile.TemporaryDirectory() as temp:
                stage = Path(temp)
                runtime = stage / "runtime"
                runtime.mkdir()
                identity = MOD.validate_identity(identity_fixture())
                with patch.object(MOD, "receive", side_effect=failure) as get:
                    with self.assertRaises(type(failure)):
                        MOD.acquire_core(stage, runtime, identity)
                    self.assertEqual(get.call_count, 1)
                self.assertFalse((stage / "build-164.zip").exists())

    def test_unquoted_script_and_stylesheet_dependencies(self):
        html = "<link href=boxedwine.css rel=stylesheet><script src=fsfs.js></script><script src='boxedwine-shell.js'></script><script src=boxedwine.js async></script>"
        self.assertIn("fsfs.js", MOD.runtime_dependencies(html))
        with self.assertRaisesRegex(ValueError, "Unexpected external"):
            MOD.runtime_dependencies(html + "<script src=https://other.invalid/foo.js></script>")

    def test_extract_is_exact_and_bounded(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)
            data = b"test"
            spec = {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
            with zipfile.ZipFile(path / "build.zip", "w") as archive:
                archive.writestr("Web/SingleThreaded/boxedwine.js", data)
                archive.writestr("../unrelated", b"never extracted")
            with zipfile.ZipFile(path / "build.zip") as archive:
                MOD.extract_verified(archive, path / "boxedwine.js", spec)
                self.assertEqual(data, (path / "boxedwine.js").read_bytes())
                self.assertFalse((path.parent / "unrelated").exists())
                with self.assertRaisesRegex(ValueError, "hash/size mismatch"):
                    MOD.extract_verified(archive, path / "boxedwine.js", {**spec, "sha256": "0"*64})

    def test_oversized_runtime_refused(self):
        fields = identity_fixture()["builds"]["st"][MOD.ROOT_NAME]
        fields.pop("id")
        fields["runtime"]["boxedwine.wasm"]["bytes"] = MOD.MAX_CORE + 1
        with self.assertRaisesRegex(ValueError, "Invalid pinned"):
            MOD.validate_identity(sign(fields))

    @staticmethod
    def response(url, data, status=200):
        response = io.BytesIO(data)
        response.status = status
        response.geturl = lambda: url
        return response

    def test_receive_restarts_after_connection_and_midstream_timeout(self):
        data = b"verified runtime bytes"
        spec = {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
        url = MOD.BASE + "st/boxedwine.js"
        failed = self.response(url, b"")
        failed.read = Mock(side_effect=[b"partial", TimeoutError("stalled read")])
        good = self.response(url, data)
        opener = Mock()
        opener.open.side_effect = [urllib.error.URLError(TimeoutError("connect timeout")), failed, good]
        with tempfile.TemporaryDirectory() as temp, patch.object(MOD.urllib.request, "build_opener", return_value=opener), patch("time.sleep") as sleep:
            target = Path(temp) / "runtime.js"
            self.assertEqual(MOD.receive(url, target, limit=len(data), expected=spec), spec)
            self.assertEqual(target.read_bytes(), data)
            self.assertEqual(opener.open.call_count, 3)
            self.assertEqual([call.args[0] for call in sleep.call_args_list], [2, 4])
            for call in opener.open.call_args_list:
                self.assertEqual(call.args[0].full_url, url)
                self.assertEqual(call.kwargs["timeout"], 25)
                self.assertIsNone(call.args[0].get_header("Range"))
            self.assertTrue(failed.closed)
            self.assertTrue(good.closed)

    def test_receive_exhaustion_never_leaves_partial_output(self):
        url = MOD.BASE + "graphics-builds.json"
        responses = [self.response(url, b"") for _ in range(3)]
        for response in responses:
            response.read = Mock(side_effect=[b"partial", TimeoutError("stalled")])
        opener = Mock()
        opener.open.side_effect = responses
        with tempfile.TemporaryDirectory() as temp, patch.object(MOD.urllib.request, "build_opener", return_value=opener), patch("time.sleep") as sleep:
            target = Path(temp) / "identity.json"
            with self.assertRaisesRegex(MOD.InterruptedTransfer, "TimeoutError") as interrupted:
                MOD.receive(url, target, limit=256)
            self.assertIsInstance(interrupted.exception.__cause__, TimeoutError)
            self.assertFalse(target.exists())
            self.assertEqual(opener.open.call_count, 3)
            self.assertEqual(sleep.call_count, 2)
            self.assertTrue(all(response.closed for response in responses))

    def test_receive_never_retries_integrity_tls_status_or_redirect_failures(self):
        url = MOD.BASE + "st/boxedwine.js"
        data = b"expected"
        spec = {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
        cases = [
            ("hash/size mismatch", self.response(url, b"wrongxxx")),
            ("hash/size mismatch", self.response(url, b"short")),
            ("bounded size", self.response(url, data + b"x")),
            ("Unexpected upstream HTTP response", self.response(url, data, status=206)),
            ("Unexpected upstream HTTP response", self.response(url + ".other", data)),
            ("certificate verify failed", urllib.error.URLError(ssl.SSLCertVerificationError("certificate verify failed"))),
            ("Unexpected redirect", ValueError("Unexpected redirect from pinned HTTPS source")),
            ("HTTP Error 404", urllib.error.HTTPError(url, 404, "Not Found", {}, None)),
        ]
        for message, result in cases:
            with self.subTest(message=message), tempfile.TemporaryDirectory() as temp, patch("time.sleep") as sleep:
                opener = Mock()
                if isinstance(result, Exception):
                    opener.open.side_effect = result
                else:
                    opener.open.return_value = result
                with patch.object(MOD.urllib.request, "build_opener", return_value=opener):
                    target = Path(temp) / "runtime.js"
                    with self.assertRaisesRegex((ValueError, urllib.error.URLError), message):
                        MOD.receive(url, target, limit=len(data), expected=spec)
                    self.assertFalse(target.exists())
                    self.assertEqual(opener.open.call_count, 1)
                    sleep.assert_not_called()

    def test_receive_preserves_existing_destination_without_network(self):
        url = MOD.BASE + "graphics-builds.json"
        with tempfile.TemporaryDirectory() as temp, patch.object(MOD.urllib.request, "build_opener") as build:
            target = Path(temp) / "identity.json"
            target.write_bytes(b"prior verified file")
            with self.assertRaises(FileExistsError):
                MOD.receive(url, target, limit=256)
            self.assertEqual(target.read_bytes(), b"prior verified file")
            build.return_value.open.assert_not_called()

    @unittest.skipUnless(os.getenv("COLDITZ_VERIFIED_WINE_ROOT"), "optional private filesystem test")
    def test_real_verified_root(self):
        MOD.verify_root(Path(os.environ["COLDITZ_VERIFIED_WINE_ROOT"]))


class PreflightBoundary(unittest.TestCase):
    # These are inert fixture bytes, not a runtime or original game.
    fixtures = {"boxedwine.html": b"<html>synthetic test</html>",
                "boxedwine.wasm": b"synthetic wasm sentinel",
                "boxedwine.css": b"/* synthetic */"}

    def specs(self):
        return {name: {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
                for name, data in self.fixtures.items()}

    def populate(self, folder):
        for name, data in self.fixtures.items():
            (folder / name).write_bytes(data)

    def test_preflight_reuses_complete_exact_official_pin(self):
        expected = MOD.validate_identity(identity_fixture())["runtime"]
        self.assertEqual(PREFLIGHT.runtime_file_specs(),
                         {**expected, "fsfs.js": MOD.AUX, MOD.ROOT_NAME: MOD.ROOT})

    def test_preflight_serves_only_verified_snapshot_and_immutable_launch(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source = root / "source"
            source.mkdir()
            staged = root / "stage"
            staged.mkdir()
            self.populate(source)
            (source / "not-runtime.sav").write_bytes(b"synthetic excluded file")
            with patch.object(PREFLIGHT, "runtime_file_specs", return_value=self.specs()):
                names = PREFLIGHT.stage_runtime(source, staged)
            self.assertEqual(names, frozenset(self.fixtures))
            self.assertEqual({p.name for p in staged.iterdir()}, set(self.fixtures))
            # A source mutation must not alter the verified served snapshot.
            (source / "boxedwine.wasm").write_bytes(b"changed source")
            # Even an unexpected local staging sibling must be unreachable.
            (staged / "not-runtime.sav").write_bytes(b"synthetic excluded file")
            launch = "/boxedwine.html?storage=memory&network=off"
            server = http.server.ThreadingHTTPServer(
                ("127.0.0.1", 0), functools.partial(PREFLIGHT.Handler, directory=str(staged),
                                                    allowed_names=names, launch_path=launch))
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            origin = f"http://127.0.0.1:{server.server_port}"
            try:
                opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
                for name, data in self.fixtures.items():
                    path = launch if name == "boxedwine.html" else "/" + name
                    with opener.open(origin + path, timeout=3) as response:
                        self.assertEqual(response.read(), data)
                        self.assertEqual(response.headers["Cache-Control"], "no-store")
                        self.assertEqual(response.headers["Content-Security-Policy"], PREFLIGHT.CSP)
                        if name.endswith(".wasm"):
                            self.assertEqual(response.headers["Content-Type"], "application/wasm")
                    with opener.open(urllib.request.Request(origin + path, method="HEAD"), timeout=3) as response:
                        self.assertEqual(response.read(), b"")
                        self.assertEqual(int(response.headers["Content-Length"]), len(data))
                for path, status in (
                    ("/", 404), ("/not-runtime.sav", 404), ("/%62oxedwine.wasm", 404),
                    ("/other/../boxedwine.wasm", 404), ("/boxedwine.html", 403),
                    ("/boxedwine.html?storage=persistent&network=on", 403)):
                    for method in ("GET", "HEAD"):
                        with self.subTest(path=path, method=method), self.assertRaises(urllib.error.HTTPError) as failure:
                            opener.open(urllib.request.Request(origin + path, method=method), timeout=3)
                        self.assertEqual(failure.exception.code, status)
                        failure.exception.close()
            finally:
                server.shutdown()
                server.server_close()
                thread.join()

    def test_preflight_rejects_missing_changed_or_linked_pin_before_listener(self):
        for invalid in ("missing", "altered", "symlink"):
            with self.subTest(invalid=invalid), tempfile.TemporaryDirectory() as temp:
                root = Path(temp)
                self.populate(root)
                target = root / "boxedwine.wasm"
                target.unlink()
                if invalid == "altered":
                    target.write_bytes(b"x" * len(self.fixtures[target.name]))
                elif invalid == "symlink":
                    other = root / "other"
                    other.write_bytes(self.fixtures[target.name])
                    target.symlink_to(other)
                with patch.object(PREFLIGHT, "runtime_file_specs", return_value=self.specs()), \
                        patch.object(PREFLIGHT, "run_verified_bootstrap") as boot:
                    with self.assertRaises((ValueError, FileNotFoundError)):
                        PREFLIGHT.main(root)
                    boot.assert_not_called()



class PrivateResumptionArchive(unittest.TestCase):
    """Synthetic ZIP members are not genuine Colditz saves or runtime bytes."""

    def test_renamed_checkpoint_found_only_by_exact_member_digest(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "private-backup.zip"
            save = b"s" * 100202
            pin = hashlib.sha256(save).hexdigest()
            symlink = zipfile.ZipInfo("private-link")
            symlink.create_system = 3
            symlink.external_attr = 0o120777 << 16
            with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
                archive.writestr("old/folder/renamed", save)
                archive.writestr("private-wrong-digest", b"x" * len(save))
                archive.writestr("private-unrelated", b"unused")
                archive.writestr(symlink, save)
                archive.writestr("another-renamed", save)
            before = path.read_bytes()
            with patch.object(MOD, "receive", side_effect=AssertionError("No network")):
                result = MOD.locate_resumption_archive(path, pin)
            self.assertEqual(result["status"], "inspected")
            self.assertFalse(result["allPinsLocated"])
            self.assertEqual(result["checkpoint"]["matches"], [1, 5])
            self.assertEqual(len(result["runtime"]), 7)
            self.assertTrue(all(not item["matches"] for item in result["runtime"]))
            self.assertEqual([x["status"] for x in result["candidates"]],
                             ["matched", "digest-mismatch", "unsafe", "matched"])
            self.assertEqual([x["member"] for x in result["candidates"]], [1, 2, 4, 5])
            self.assertNotIn("private-", json.dumps(result).replace("private-legacy", ""))
            self.assertNotIn(str(path), json.dumps(result))
            self.assertEqual(path.read_bytes(), before)
            self.assertEqual(list(Path(temp).iterdir()), [path])

    def test_reject_link_corrupt_zip_and_oversized_directory_before_member_scan(self):
        import struct
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            path = root / "source.zip"
            save = b"s" * 100202
            pin = hashlib.sha256(save).hexdigest()
            with zipfile.ZipFile(path, "w") as archive:
                archive.writestr("private-checkpoint", save)
            alias = root / "alias.zip"
            alias.symlink_to(path)
            self.assertEqual(MOD.locate_resumption_archive(alias, pin)["status"], "unavailable")
            raw = bytearray(path.read_bytes())
            raw[raw.index(save)] ^= 1  # CRC is now wrong even when member size matches.
            path.write_bytes(raw)
            result = MOD.locate_resumption_archive(path, pin)
            self.assertEqual(result["status"], "inspected")
            self.assertEqual(result["candidates"], [{"member": 1, "status": "unverified"}])
            self.assertEqual(result["checkpoint"]["matches"], [])
            # Declared central directory exceeds explicit parser bound; ZIP parser
            # must not be invoked with a user-controlled unbounded allocation.
            struct.pack_into("<I", raw, len(raw) - 22 + 12, 5 * 1024 * 1024)
            path.write_bytes(raw)
            with patch.object(MOD.zipfile, "ZipFile", side_effect=AssertionError("unbounded parser")):
                self.assertEqual(MOD.locate_resumption_archive(path, pin)["status"], "unavailable")
            with self.assertRaises(ValueError):
                MOD.locate_resumption_archive(path, "not-a-digest")

    def test_archive_path_replacement_invalidates_matches_and_budget_is_bounded(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            path = root / "original.zip"
            save = b"s" * 100202
            pin = hashlib.sha256(save).hexdigest()
            with zipfile.ZipFile(path, "w") as archive:
                archive.writestr("a", save)
                archive.writestr("b", save)
            with patch.object(MOD, "RESUMPTION_INSPECTION_BUDGET", len(save)):
                receipt = MOD.locate_resumption_archive(path, pin)
            self.assertEqual(receipt["checkpoint"]["matches"], [1])
            self.assertEqual(receipt["candidates"][-1], {"member": 2, "status": "budget-limit"})
            replacement = root / "replacement.zip"
            replacement.write_bytes(path.read_bytes())
            original_read = MOD.hash_resumption_member
            def replaced(*args):
                result = original_read(*args)
                if replacement.exists():
                    os.replace(replacement, path)
                return result
            with patch.object(MOD, "hash_resumption_member", side_effect=replaced):
                receipt = MOD.locate_resumption_archive(path, pin)
            self.assertEqual(receipt["status"], "unavailable")
            self.assertEqual(receipt["checkpoint"]["matches"], [])
            self.assertEqual(receipt["candidates"], [])

    def test_parser_view_never_reads_beyond_snapshot_or_declared_cap(self):
        source = io.BytesIO(b"abcdefghij")
        view = MOD.BoundedResumptionArchive(source, 8)
        self.assertEqual(view.seek(-2, os.SEEK_END), 6)
        self.assertEqual(view.read(), b"gh")
        self.assertEqual(view.read(1), b"")
        with self.assertRaises(ValueError):
            view.seek(9)
        with self.assertRaises(ValueError):
            view.seek(-1)
        with self.assertRaises(ValueError):
            view.read(MOD.RESUMPTION_DIRECTORY_LIMIT + 1)
        self.assertEqual(view.seek(0), 0)
        with patch.object(MOD, "RESUMPTION_DIRECTORY_LIMIT", 4):
            with self.assertRaises(ValueError):
                view.read()
            self.assertEqual(view.read(4), b"abcd")

    def test_cli_incomplete_is_nonzero_and_sanitized_without_acquisition(self):
        import subprocess
        import sys
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "private-archive.zip"
            with zipfile.ZipFile(path, "w") as archive:
                archive.writestr("irrelevant", b"fixture")
            result = subprocess.run([sys.executable, str(SCRIPT),
                "--locate-recorded-resumption-archive", str(path), "0" * 64],
                text=True, capture_output=True, timeout=10)
            self.assertEqual(result.returncode, 1)
            self.assertEqual(json.loads(result.stdout)["status"], "inspected")
            self.assertEqual(result.stderr, "")
            self.assertNotIn(str(path), result.stdout)


class PrivateResumptionBackup(unittest.TestCase):
    """Synthetic pins are isolated to these tests; no private file is published."""

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.runtime = self.root / "runtime"
        self.runtime.mkdir(mode=0o700)
        self.checkpoint = self.root / "original.sav"
        self.checkpoint.write_bytes(b"s" * 100202)
        self.pin = hashlib.sha256(self.checkpoint.read_bytes()).hexdigest()
        self.destination = self.root / "my-backup.zip"
        self.recorded = {"variant": "synthetic-only", "files": []}
        for index, name in enumerate((*MOD.CORE, "fsfs.js", MOD.ROOT_NAME), 1):
            data = bytes([index]) * (100 + index)
            (self.runtime / name).write_bytes(data)
            self.recorded["files"].append({"path": name, "size": len(data),
                                           "sha256": hashlib.sha256(data).hexdigest()})
        self.mock = patch.object(MOD, "recorded_resumption_manifest", return_value=self.recorded,
                                 create=True)
        self.mock.start()
        self.addCleanup(self.mock.stop)

    def backup(self):
        with patch.object(MOD, "receive", side_effect=AssertionError("No network")):
            return MOD.backup_recorded_resumption(self.runtime, self.checkpoint,
                                                 self.pin, self.destination)

    def test_private_complete_zip_roundtrip_and_no_unrelated_files(self):
        (self.runtime / "unrelated-private-file").write_bytes(b"do not include")
        before = self.checkpoint.read_bytes()
        receipt = self.backup()
        self.assertTrue(receipt["allPinsLocated"])
        self.assertEqual(self.destination.stat().st_mode & 0o777, 0o600)
        self.assertEqual(len(receipt["runtime"]), 7)
        self.assertEqual(self.checkpoint.read_bytes(), before)
        with zipfile.ZipFile(self.destination) as archive:
            self.assertEqual(set(archive.namelist()),
                             {"runtime/" + p["path"] for p in self.recorded["files"]}
                             | {"checkpoint.sav"})
            self.assertEqual(archive.read("checkpoint.sav"), before)
            for pin in self.recorded["files"]:
                self.assertEqual(archive.read("runtime/" + pin["path"]),
                                 (self.runtime / pin["path"]).read_bytes())
        self.assertTrue(MOD.locate_resumption_archive(self.destination, self.pin)["allPinsLocated"])
        self.assertNotIn(str(self.root), json.dumps(receipt))
        self.assertFalse(list(self.root.glob(".colditz-resumption-*")))

    def test_wrong_missing_or_aliased_inputs_leave_no_backup(self):
        item = self.runtime / MOD.CORE[0]
        good = item.read_bytes()
        item.write_bytes(b"x" * len(good))
        with self.assertRaises(ValueError):
            self.backup()
        self.assertFalse(self.destination.exists())
        item.unlink()
        with self.assertRaises((OSError, ValueError)):
            self.backup()
        item.symlink_to(self.runtime / MOD.CORE[1])
        with self.assertRaises(ValueError):
            self.backup()
        item.unlink()
        item.write_bytes(good)
        self.checkpoint.write_bytes(b"x" * 100202)
        with self.assertRaises(ValueError):
            self.backup()
        self.assertFalse(self.destination.exists())
        self.assertFalse(list(self.root.glob(".colditz-resumption-*")))

    def test_existing_target_and_public_or_aliased_parent_rejected(self):
        self.destination.write_bytes(b"untouched")
        with self.assertRaises((OSError, ValueError)):
            self.backup()
        self.assertEqual(self.destination.read_bytes(), b"untouched")
        self.destination.unlink()
        self.destination.symlink_to(self.root / "nonexistent")
        with self.assertRaises((OSError, ValueError)):
            self.backup()
        self.assertTrue(self.destination.is_symlink())
        self.destination.unlink()
        alias = self.root / "folder-alias"
        alias.symlink_to(self.root, target_is_directory=True)
        with self.assertRaises(ValueError):
            MOD.backup_recorded_resumption(self.runtime, self.checkpoint,
                                           self.pin, alias / "backup.zip")
        self.root.chmod(0o755)
        with self.assertRaises(ValueError):
            self.backup()
        self.root.chmod(0o700)
        self.assertFalse(self.destination.exists())

    def test_stage_readback_failure_and_racing_target_never_replace(self):
        with patch.object(MOD, "locate_resumption_archive", return_value={"allPinsLocated": False}):
            with self.assertRaises(ValueError):
                self.backup()
        self.assertFalse(self.destination.exists())
        original = MOD.locate_resumption_archive
        def competing(path, pin):
            result = original(path, pin)
            if not self.destination.exists():
                self.destination.write_bytes(b"another backup")
            return result
        with patch.object(MOD, "locate_resumption_archive", side_effect=competing):
            with self.assertRaises((OSError, ValueError)):
                self.backup()
        self.assertEqual(self.destination.read_bytes(), b"another backup")
        self.assertFalse(list(self.root.glob(".colditz-resumption-*")))

    def test_source_replacement_during_read_leaves_no_verified_archive(self):
        item = self.runtime / MOD.CORE[0]
        replacement = self.root / "replacement"
        replacement.write_bytes(item.read_bytes())
        original = MOD.hashlib.sha256
        def replace_on_digest(*args, **kwargs):
            h = original(*args, **kwargs)
            if replacement.exists():
                os.replace(replacement, item)
            return h
        with patch.object(MOD.hashlib, "sha256", side_effect=replace_on_digest):
            with self.assertRaises(ValueError):
                self.backup()
        self.assertFalse(self.destination.exists())
        self.assertFalse(list(self.root.glob(".colditz-resumption-*")))

    def test_final_readback_failure_retains_private_file_without_success_receipt(self):
        original = MOD.locate_resumption_archive
        def fail_final(path, pin):
            if path == self.destination:
                return {"allPinsLocated": False}
            return original(path, pin)
        with patch.object(MOD, "locate_resumption_archive", side_effect=fail_final):
            with self.assertRaises(ValueError):
                self.backup()
        self.assertTrue(self.destination.is_file())
        self.assertEqual(self.destination.stat().st_mode & 0o777, 0o600)
        # Explicit independent recheck, never an automatic overwrite on retry.
        self.assertTrue(original(self.destination, self.pin)["allPinsLocated"])
        with self.assertRaises(FileExistsError):
            self.backup()

    def test_confirm_existing_backup_after_interrupted_directory_sync(self):
        original_sync = MOD.os.fsync
        def fail_directory(fd):
            if MOD.stat.S_ISDIR(os.fstat(fd).st_mode):
                raise OSError("synthetic directory sync interruption")
            return original_sync(fd)
        with patch.object(MOD.os, "fsync", side_effect=fail_directory):
            with self.assertRaises(OSError):
                self.backup()
        self.assertTrue(self.destination.is_file())
        before = self.destination.read_bytes()
        with self.assertRaises(FileExistsError):
            self.backup()
        synced = []
        def sync(fd):
            synced.append(MOD.stat.S_IFMT(os.fstat(fd).st_mode))
            return original_sync(fd)
        with patch.object(MOD.os, "fsync", side_effect=sync), \
                patch.object(MOD, "receive", side_effect=AssertionError("No network")), \
                patch.object(MOD.os, "link", side_effect=AssertionError("No new link")):
            receipt = MOD.confirm_recorded_resumption_backup(self.destination, self.pin)
        self.assertTrue(receipt["backupConfirmed"])
        self.assertTrue(receipt["allPinsLocated"])
        self.assertEqual(synced, [MOD.stat.S_IFREG, MOD.stat.S_IFDIR])
        self.assertEqual(self.destination.read_bytes(), before)
        self.assertNotIn(str(self.root), json.dumps(receipt))
        self.assertTrue(self.restore()["allPinsRestored"])

    def test_confirm_refuses_unsafe_or_unverified_existing_backup(self):
        self.backup()
        original = self.destination.read_bytes()
        alias = self.root / "staging-alias.zip"
        os.link(self.destination, alias)
        with self.assertRaises(ValueError):
            MOD.confirm_recorded_resumption_backup(self.destination, self.pin)
        self.assertEqual(alias.read_bytes(), original)
        alias.unlink()
        alias.symlink_to(self.destination)
        with self.assertRaises(ValueError):
            MOD.confirm_recorded_resumption_backup(alias, self.pin)
        self.destination.chmod(0o644)
        with self.assertRaises(ValueError):
            MOD.confirm_recorded_resumption_backup(self.destination, self.pin)
        self.destination.chmod(0o600)
        with self.assertRaises(ValueError):
            MOD.confirm_recorded_resumption_backup(self.destination, "0" * 64)
        self.assertEqual(self.destination.read_bytes(), original)

    def test_confirmation_refuses_replaced_named_backup_or_failed_sync(self):
        self.backup()
        original = self.destination.read_bytes()
        replacement = self.root / "replacement.zip"
        replacement.write_bytes(original)
        replacement.chmod(0o600)
        locate = MOD.locate_resumption_archive
        def replace_after_readback(path, sha):
            receipt = locate(path, sha)
            os.replace(replacement, self.destination)
            return receipt
        with patch.object(MOD, "locate_resumption_archive", side_effect=replace_after_readback):
            with self.assertRaises(ValueError):
                MOD.confirm_recorded_resumption_backup(self.destination, self.pin)
        with patch.object(MOD.os, "fsync", side_effect=OSError("synthetic failed sync")):
            with self.assertRaises(OSError):
                MOD.confirm_recorded_resumption_backup(self.destination, self.pin)
        self.assertEqual(self.destination.read_bytes(), original)

    def test_confirm_rejects_locatable_noncanonical_archive_and_public_parent(self):
        self.backup()
        with zipfile.ZipFile(self.destination, "a") as archive:
            archive.writestr("unrelated", b"do not certify as portable writer output")
        self.assertTrue(MOD.locate_resumption_archive(self.destination, self.pin)["allPinsLocated"])
        with self.assertRaisesRegex(ValueError, "layout"):
            MOD.confirm_recorded_resumption_backup(self.destination, self.pin)
        self.destination.unlink()
        self.backup()
        self.root.chmod(0o755)
        try:
            with self.assertRaises(ValueError):
                MOD.confirm_recorded_resumption_backup(self.destination, self.pin)
        finally:
            self.root.chmod(0o700)

    def test_confirm_command_rejects_incomplete_without_private_path_or_receipt(self):
        import subprocess
        import sys
        self.destination.write_bytes(b"not a ZIP")
        self.destination.chmod(0o600)
        result = subprocess.run([sys.executable, str(SCRIPT),
            "--confirm-recorded-resumption-backup", str(self.destination), self.pin],
            text=True, capture_output=True, timeout=10)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Private backup confirmation not verified", result.stderr)
        self.assertNotIn(str(self.root), result.stderr)
        self.assertEqual(result.stdout, "")

    def restore(self, source=None, target=None, pin=None):
        with patch.object(MOD, "receive", side_effect=AssertionError("No network")):
            return MOD.restore_recorded_resumption(
                source or self.destination, pin or self.pin,
                target or self.root / "restored")

    def test_restore_exact_backup_with_fixed_names_and_private_modes(self):
        self.backup()
        before = self.destination.read_bytes()
        receipt = self.restore()
        target = self.root / "restored"
        self.assertTrue(receipt["allPinsRestored"])
        self.assertEqual(set(x.name for x in target.iterdir()), {"runtime", "checkpoint.sav"})
        self.assertEqual((target / "checkpoint.sav").read_bytes(), self.checkpoint.read_bytes())
        for pin in self.recorded["files"]:
            restored = target / "runtime" / pin["path"]
            self.assertEqual(restored.read_bytes(), (self.runtime / pin["path"]).read_bytes())
            self.assertEqual(restored.stat().st_mode & 0o777, 0o600)
        self.assertEqual((target / "checkpoint.sav").stat().st_mode & 0o777, 0o600)
        self.assertEqual(target.stat().st_mode & 0o777, 0o700)
        self.assertEqual((target / "runtime").stat().st_mode & 0o777, 0o700)
        self.assertEqual(self.destination.read_bytes(), before)
        self.assertNotIn(str(self.root), json.dumps(receipt))
        with self.assertRaises(FileExistsError):
            self.restore()

    def test_restore_only_canonical_names_from_renamed_archive(self):
        with zipfile.ZipFile(self.destination, "w", compression=zipfile.ZIP_DEFLATED) as backup:
            for i, pin in enumerate(self.recorded["files"]):
                backup.writestr("../arbitrary-private-" + str(i), (self.runtime / pin["path"]).read_bytes())
            backup.writestr("/absolute-private-save", self.checkpoint.read_bytes())
            backup.writestr("../not-restored", b"unrelated")
        receipt = self.restore()
        self.assertTrue(receipt["allPinsRestored"])
        self.assertFalse((self.root / "not-restored").exists())
        self.assertEqual(set(x.name for x in (self.root / "restored/runtime").iterdir()), set(MOD.CORE) | {"fsfs.js", MOD.ROOT_NAME})
        self.assertNotIn("arbitrary-private", json.dumps(receipt))

    def test_restore_rejects_missing_or_wrong_pin_before_destination(self):
        self.backup()
        target = self.root / "restored"
        with self.assertRaises(ValueError):
            self.restore(pin="0" * 64)
        self.assertFalse(target.exists())
        alias = self.root / "alias.zip"
        alias.symlink_to(self.destination)
        with self.assertRaises(ValueError):
            self.restore(source=alias)
        self.assertFalse(target.exists())
        self.root.chmod(0o755)
        try:
            with self.assertRaises(ValueError):
                self.restore()
            self.assertFalse(target.exists())
        finally:
            self.root.chmod(0o700)

    def test_restore_source_replacement_after_locator_refuses_original(self):
        self.backup()
        replacement = self.root / "replacement.zip"
        replacement.write_bytes(self.destination.read_bytes())
        original = MOD.locate_resumption_archive
        def replaced(path, sha):
            result = original(path, sha)
            os.replace(replacement, path)
            return result
        with patch.object(MOD, "locate_resumption_archive", side_effect=replaced):
            with self.assertRaises(ValueError):
                self.restore()
        self.assertFalse((self.root / "restored").exists())

    def test_restore_exclusive_destination_race_preserves_competitor(self):
        self.backup()
        target = self.root / "restored"
        original = MOD.locate_resumption_archive
        def competing(path, sha):
            report = original(path, sha)
            target.mkdir()
            (target / "existing").write_bytes(b"untouched")
            return report
        with patch.object(MOD, "locate_resumption_archive", side_effect=competing):
            with self.assertRaises(FileExistsError):
                self.restore()
        self.assertEqual(list(target.iterdir()), [target / "existing"])
        self.assertEqual((target / "existing").read_bytes(), b"untouched")

    def test_restore_incomplete_write_never_returns_success_or_overwrites(self):
        self.backup()
        target = self.root / "restored"
        original_open = MOD.zipfile.ZipFile.open
        def interrupt(archive, entry, *args, **kwargs):
            if target.exists():
                raise OSError("synthetic read interruption")
            return original_open(archive, entry, *args, **kwargs)
        with patch.object(MOD.zipfile.ZipFile, "open", interrupt):
            with self.assertRaises(OSError):
                self.restore()
        self.assertTrue(target.is_dir())
        with self.assertRaises(FileExistsError):
            self.restore()
        self.assertTrue(MOD.locate_resumption_archive(self.destination, self.pin)["allPinsLocated"])

    def test_restore_final_readback_refuses_replaced_even_identical_output(self):
        self.backup()
        target = self.root / "restored"
        original = MOD.os.open
        replaced = False
        def replace_on_read(name, flags, *args, **kwargs):
            nonlocal replaced
            if name == MOD.CORE[0] and not flags & os.O_CREAT and not replaced:
                replaced = True
                output = target / "runtime" / name
                replacement = self.root / "same-bytes"
                replacement.write_bytes(output.read_bytes())
                replacement.chmod(0o600)
                os.replace(replacement, output)
            return original(name, flags, *args, **kwargs)
        with patch.object(MOD.os, "open", side_effect=replace_on_read):
            with self.assertRaisesRegex(ValueError, "identity changed"):
                self.restore()
        self.assertTrue(replaced)
        self.assertTrue(target.is_dir())
        self.assertTrue(MOD.locate_resumption_archive(self.destination, self.pin)["allPinsLocated"])

    def test_restore_command_incomplete_has_no_output_or_private_name_in_receipt(self):
        import subprocess
        import sys
        with zipfile.ZipFile(self.destination, "w") as archive:
            archive.writestr("irrelevant", b"fixture")
        target = self.root / "private-new-target"
        result = subprocess.run([sys.executable, str(SCRIPT),
            "--restore-recorded-resumption", str(self.destination), self.pin, str(target)],
            text=True, capture_output=True, timeout=10)
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(target.exists())
        self.assertNotIn(str(self.root), result.stderr)
        self.assertEqual(result.stdout, "")

if __name__ == "__main__":
    unittest.main()
