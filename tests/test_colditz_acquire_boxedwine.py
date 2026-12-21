"""No network calls or game assets in acquisition contract unit tests."""
import copy
import hashlib
import importlib.util
import io
import ssl
import urllib.error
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


if __name__ == "__main__":
    unittest.main()
