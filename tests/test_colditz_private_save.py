import hashlib
import importlib.util
import pathlib
import tempfile
import unittest

SPEC = importlib.util.spec_from_file_location(
    "save_transfer", pathlib.Path(__file__).resolve().parent / "browser/colditz-private-save-transfer.py")
MOD = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MOD)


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


if __name__ == "__main__":
    unittest.main()
