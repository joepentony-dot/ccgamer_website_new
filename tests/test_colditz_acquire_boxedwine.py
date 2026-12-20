"""No network calls or game assets in acquisition contract unit tests."""
import copy
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import unittest

SCRIPT = Path(__file__).resolve().parents[1] / "scripts/colditz-acquire-boxedwine.py"
SPEC = importlib.util.spec_from_file_location("colditz_acquire", SCRIPT)
MOD = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MOD)


def identity_fixture():
    fields = {"schema_version": 1, "mode": "single-threaded-non-jit",
              "source": {"commit": MOD.COMMIT, "dirty": None},
              "runtime": {name: {"bytes": 10, "sha256": "1" * 64} for name in MOD.CORE},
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

    def test_oversized_runtime_refused(self):
        fields = identity_fixture()["builds"]["st"][MOD.ROOT_NAME]
        fields.pop("id")
        fields["runtime"]["boxedwine.wasm"]["bytes"] = MOD.MAX_CORE + 1
        with self.assertRaisesRegex(ValueError, "Invalid pinned"):
            MOD.validate_identity(sign(fields))

    @unittest.skipUnless(os.getenv("COLDITZ_VERIFIED_WINE_ROOT"), "optional private filesystem test")
    def test_real_verified_root(self):
        MOD.verify_root(Path(os.environ["COLDITZ_VERIFIED_WINE_ROOT"]))


if __name__ == "__main__":
    unittest.main()
