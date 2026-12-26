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

    def test_legacy_pair_inventory(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            legacy = root / "arcade/lost-sizzler"
            canonical = root / "arcade/c64-dungeon-carnage"
            legacy.mkdir(parents=True)
            canonical.mkdir(parents=True)
            (legacy / "music.mp3").write_bytes(b"same")
            (canonical / "music.mp3").write_bytes(b"same")
            (legacy / "index.html").write_bytes(b"redirect")
            (canonical / "index.html").write_bytes(b"game")
            (legacy / "old.txt").write_bytes(b"legacy")
            result = module.legacy_pair_inventory(root)
            self.assertEqual(result["identical_bytes"], 4)
            self.assertEqual(result["identical_files"], 1)
            self.assertEqual(result["different"], ["index.html"])
            self.assertEqual(result["legacy_only"], ["old.txt"])
            self.assertEqual(result["by_extension"], {".mp3": 4})

    def test_development_guard_accepts_retained_runtime_files(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "games").mkdir()
            (root / "games/games.json").write_text("[]")
            (root / "index.html").write_text('<script src="/games/games.json"></script>')
            self.assertTrue(module.verify_development_exclusions(root))
            self.assertTrue((root / "games/games.json").is_file())

    def test_development_guard_rejects_artifact_or_retained_literal_reference(self):
        for rel in module.DEVELOPMENT_EXCLUSIONS:
            with self.subTest(rel=rel), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                artifact = root / rel
                artifact.parent.mkdir(parents=True, exist_ok=True)
                artifact.write_text("fixture")
                with self.assertRaisesRegex(ValueError, "still staged"):
                    module.verify_development_exclusions(root)
                artifact.unlink()
                (root / "runtime.js").write_text('fetch("/' + rel.upper() + '")')
                with self.assertRaisesRegex(ValueError, "runtime.js"):
                    module.verify_development_exclusions(root)

    def test_empty_directory(self):
        with tempfile.TemporaryDirectory() as directory:
            result = module.audit(Path(directory))
            self.assertEqual(result["file_bytes"], 0)
            self.assertEqual(result["duplicate_groups"], [])

if __name__ == "__main__":
    unittest.main()
