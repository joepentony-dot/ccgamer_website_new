"""Offline tests for strict artwork-to-emulator link identity."""
import importlib.util
import pathlib
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("builder", pathlib.Path(__file__).resolve().parents[1] / "scripts/build-desktop-game-overlays.py")
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)

class RouteIdentityTests(unittest.TestCase):
    def test_canonical_target(self):
        self.assertEqual(builder.parse_target("/emulator/c64/?game=blast-0003&amp;autoplay=1"), "blast-0003")

    def test_reject_ambiguous_or_external_targets(self):
        base = "/emulator/c64/?game=blast-0003&autoplay=1"
        for target in [base + "&game=blast-0004", base + "&autoplay=1", base + "&unknown=1", base + "#fragment",
                       "https://example.com" + base, "//example.com" + base, base.replace("blast-0003", "../unsafe"),
                       base.replace("autoplay=1", "autoplay=0"), base + "&", None]:
            with self.subTest(target=target):
                self.assertIsNone(builder.parse_target(target))

    def test_duplicate_or_invalid_manifest_slugs_fail_closed(self):
        for rows in [[{"slug": "1942"}, {"slug": "1942"}], [{"slug": "../bad"}], [None]]:
            with self.assertRaises(ValueError):
                builder.index_routes({"routes": rows})

    def test_video_manifest_and_html_must_agree(self):
        row = {"status":"play", "videoId":"video-1", "fallback":"/games/1942/",
               "target":"/emulator/c64/?game=blast-0003&amp;autoplay=1"}
        self.assertEqual(builder.verified_route_id(row,"1942","video-1","blast-0003"),"blast-0003")
        self.assertIsNone(builder.verified_route_id(row,"1942","other","blast-0003"))
        self.assertIsNone(builder.verified_route_id(row,"1942","video-1","blast-0004"))
        self.assertIsNone(builder.verified_route_id(dict(row,status="fallback"),"1942","video-1","blast-0003"))
        self.assertIsNone(builder.verified_route_id(dict(row,fallback="/games/other/"),"1942","video-1","blast-0003"))

    def test_duplicate_or_invalid_marked_html_links_fail_closed(self):
        with tempfile.TemporaryDirectory() as tmp:
            page = pathlib.Path(tmp) / "index.html"
            valid = '<a data-ccg-play-in-emulator="true" href="/emulator/c64/?game=blast-0003&amp;autoplay=1">Play</a>'
            invalid = '<a data-ccg-play-in-emulator="true" href="/bad">Play</a>'
            page.write_text(valid, encoding="utf-8")
            self.assertEqual(builder.game_id(page), "blast-0003")
            for html in [valid+valid,valid+invalid,invalid]:
                page.write_text(html, encoding="utf-8")
                self.assertIsNone(builder.game_id(page))

if __name__ == "__main__":
    unittest.main()
