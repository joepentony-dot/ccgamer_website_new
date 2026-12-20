import importlib.util
from pathlib import Path
import unittest
spec = importlib.util.spec_from_file_location("diag", Path(__file__).parent / "browser/colditz_audio_diagnostics.py")
diag = importlib.util.module_from_spec(spec)
spec.loader.exec_module(diag)


def snapshot(rendered=44100, starved=0, episodes=0, id=1):
    return {"backend":"audio-worklet", "state":"running", "failed":False, "sampleRate":44100,
            "devices":[{"id":id, "inputRate":11025, "renderedFrames":rendered, "starvedFrames":starved,
                        "starvationEpisodes":episodes, "nonzeroSamples":400, "queueFailures":0}]}


class AudioDiagnosticTests(unittest.TestCase):
    def test_output_clock_not_input_clock(self):
        summary = diag.summarise(snapshot(rendered=26040576, starved=3396, episodes=7))
        d = summary["devices"][0]
        self.assertEqual(d["starvedOutputMs"], 77.007)
        self.assertAlmostEqual(d["renderedSeconds"], 590.489, places=2)

    def test_delta_and_reset_reported_not_hidden(self):
        a = snapshot()
        b = snapshot(rendered=88200,starved=441,episodes=1)
        self.assertEqual(diag.compare_samples(a,b)["starvedOutputMs"], 10)
        self.assertTrue(diag.compare_samples(b,a)["deviceReset"])
        self.assertTrue(diag.compare_samples(a,snapshot(id=2))["deviceReset"])

    def test_reject_invalid_or_fallback(self):
        for candidate in (None, dict(snapshot(), backend="fallback"), dict(snapshot(), failed=True),
                          snapshot(rendered=1,starved=20), dict(snapshot(), devices=[])):
            with self.assertRaises(ValueError):
                diag.summarise(candidate)
