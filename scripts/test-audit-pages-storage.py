import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("audit", Path(__file__).with_name("audit-pages-storage.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class StorageAuditTests(unittest.TestCase):
    def test_duplicates_and_totals(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "a").mkdir()
            (root / "b").mkdir()
            (root / "a" / "one.webp").write_bytes(b"abc")
            (root / "b" / "two.webp").write_bytes(b"abc")
            (root / "b" / "other.webp").write_bytes(b"xyz")
            (root / "empty").touch()
            (root / "link").symlink_to(root / "a" / "one.webp")
            result = module.audit(root)
            self.assertEqual(result["file_bytes"], 9)
            self.assertEqual(result["file_count"], 4)
            self.assertEqual(result["theoretical_duplicate_bytes"], 3)
            self.assertEqual(len(result["duplicate_groups"]), 1)
            self.assertEqual(result["duplicate_groups"][0]["paths"], ["a/one.webp", "b/two.webp"])
            self.assertEqual(dict(result["extensions"])[".webp"], 9)

    def test_empty_directory(self):
        with tempfile.TemporaryDirectory() as directory:
            result = module.audit(Path(directory))
            self.assertEqual(result["file_bytes"], 0)
            self.assertEqual(result["duplicate_groups"], [])

if __name__ == "__main__":
    unittest.main()
