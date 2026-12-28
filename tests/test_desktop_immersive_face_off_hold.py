import importlib.util
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("face_off_hold",ROOT/"scripts/build-desktop-immersive-face-off-hold.py")
hold=importlib.util.module_from_spec(spec)
spec.loader.exec_module(hold)

class FaceOffHoldTests(unittest.TestCase):
    def test_exact_pin_and_unbound_status(self):
        p=hold.load_pin()
        self.assertFalse(p["mediaBindingApproved"])
        self.assertFalse(p["productionApproved"])
        self.assertFalse(p["ownerVisualApproval"])
        self.assertEqual(p["databaseId"],"150120")
        self.assertEqual(p["blockedEntryId"],"archive-02972")
        self.assertEqual({a["role"] for a in p["assets"]},{"art","logo"})
        self.assertTrue(all(a["crc32"]==a["archiveCRC32"] for a in p["assets"]))
    def test_pin_cannot_approve_media_or_production(self):
        for key in ("productionApproved","mediaBindingApproved","ownerVisualApproval"):
            data=hold.load_pin()
            data[key]=True
            with tempfile.TemporaryDirectory() as tmp:
                p=Path(tmp)/"pin.json"
                p.write_text(json.dumps(data))
                with patch.object(hold,"PIN",p),self.assertRaises(ValueError):
                    hold.load_pin()
    def test_only_known_mismatch_permits_art_hold(self):
        row={"entryId":"archive-02972","mediaSHA256":hold.WRONG_MEDIA,"mediaFormat":"prg"}
        with patch.object(hold.batch,"current_identities",return_value={"face-off":row}):
            hold.verify_unbound(ROOT)
        for update in ({"mediaSHA256":"0"*64},{"entryId":"archive-12345"},{"mediaFormat":"d64"}):
            with patch.object(hold.batch,"current_identities",return_value={"face-off":dict(row,**update)}),self.assertRaises(ValueError):
                hold.verify_unbound(ROOT)
        with patch.object(hold.batch,"current_identities",return_value={}),self.assertRaises(ValueError):
            hold.verify_unbound(ROOT)
    def test_no_face_off_in_render_registry_or_runtime_manifest(self):
        index=json.loads((ROOT/"docs/desktop-immersive-source-pins/index.json").read_text())
        for path in (ROOT/"docs/desktop-immersive-source-pins").glob("part-*.json"):
            data=json.loads(path.read_text())
            self.assertNotIn("face-off", [r["slug"] for r in data])
        rows=json.loads((ROOT/"emulator/c64/desktop-cabinets.json").read_text())["entries"]
        self.assertNotIn("face-off",[row["slug"] for row in rows])
        self.assertNotIn("archive-02972",[row["entryId"] for row in rows])
        self.assertEqual(index["entryCount"],444)

if __name__=="__main__":
    unittest.main()
