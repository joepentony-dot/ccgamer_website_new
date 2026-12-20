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

    def test_duplicate_missing_ids_and_invalid_counters_rejected(self):
        original = snapshot()
        device = original["devices"][0]
        for bad in (dict(original, devices=[device,device]),
                    dict(original, devices=[dict(device,id=None)]),
                    dict(original, devices=[dict(device,renderedFrames=True)]),
                    dict(original, devices=[None]),
                    dict(original, devices=None)):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                diag.summarise(bad)

    def test_rate_change_and_impossible_delta_require_discontinuous_report(self):
        prior = snapshot(rendered=44100)
        changed = snapshot(rendered=88200)
        changed["devices"][0]["inputRate"] = 22050
        self.assertTrue(diag.compare_samples(prior,changed)["deviceReset"])
        self.assertTrue(diag.compare_samples(prior,snapshot(rendered=44101,starved=2))["deviceReset"])

    def test_interval_reports_per_device_output_and_no_progress(self):
        end = snapshot(rendered=88200,starved=441)
        report = diag.report_interval(snapshot(),end)
        self.assertTrue(report["available"])
        self.assertTrue(report["allDevicesAdvanced"])
        self.assertEqual(report["devices"][1]["renderedSeconds"],1)
        self.assertEqual(report["devices"][1]["starvedOutputMs"],10)
        self.assertFalse(diag.report_interval(end,end)["allDevicesAdvanced"])
        self.assertFalse(diag.report_interval(end,None)["available"])
        self.assertFalse(diag.report_interval(end,dict(end,state="suspended"))["available"])
