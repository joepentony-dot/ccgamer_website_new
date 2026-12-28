import importlib.util
import tempfile
import unittest
from pathlib import Path
from PIL import Image,ImageDraw

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("batch",ROOT/"scripts/build-desktop-immersive-batch.py")
batch=importlib.util.module_from_spec(spec);spec.loader.exec_module(batch)

class ImmersiveBatchTests(unittest.TestCase):
    def test_focal_subject_in_side_not_behind_live_display(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"source.png"
            im=Image.new("RGB",(1600,900),"black")
            ImageDraw.Draw(im).ellipse((620,130,980,770),fill=(255,80,50))
            im.save(p)
            art={"type":"Fanart - Background","dimensions":[1600,900]}
            style=batch.design_for_art(p,art)
            batch.validate_composition(style,art)
            self.assertTrue(style["fitPrimary"])
            self.assertLess(style["left"][1][0],620)
            self.assertGreater(style["left"][1][2],980)
    def test_valid_crop_and_palette_guard(self):
        art={"type":"Box - Front","dimensions":[500,700]}
        style={"left":["art1",[20,200,250,600]],"right":["art1",[250,200,480,600]],
               "accent":[100,150,200],"metal":[20,30,40],"backgroundColor":[10,20,30],
               "batch":True,"fitPrimary":False,"coverCrop":True}
        batch.validate_composition(style,art)
        style["left"][1][2]=501
        with self.assertRaises(ValueError):batch.validate_composition(style,art)
    def test_reject_Arena_and_pilot_source_paths(self):
        for slug in ("crossfire","dropzone","aztec-challenge","paradroid","1942","turrican"):
            with self.assertRaises(ValueError):
                batch.asset_path(Path("/tmp"),slug,{"role":"art","filename":"not-used.png"})
    def test_recovered_crc_remains_strict_and_explicit(self):
        import copy,json
        data=json.loads((ROOT/"docs/desktop-immersive-live-recovery.json").read_text())
        row=next(r for r in data["records"] if any(a["crc32"]!=a["archiveCRC32"] for a in r["assets"]))
        pin={"slug":row["slug"],"databaseId":row["databaseId"],"recordTitle":row["recordTitle"],"sourceAssets":row["assets"]}
        batch.validate_recovered(pin,row,row["archivedAssets"])
        bad=copy.deepcopy(row)
        target=next(a for a in bad["assets"] if a["crc32"]!=a["archiveCRC32"])
        target["repeatDownloadVerified"]=False
        with self.assertRaises(ValueError):
            batch.validate_recovered(dict(pin,sourceAssets=bad["assets"]),bad,row["archivedAssets"])
        with self.assertRaises(ValueError):
            batch.validate_recovered(dict(pin,sourceAssets=bad["assets"]),row,row["archivedAssets"])

    def test_title_crop_needs_explicit_valid_bounds(self):
        import hashlib,zlib
        with tempfile.TemporaryDirectory() as temp:
            f=Path(temp)/"title.png"
            Image.new("RGB",(400,300),"navy").save(f)
            data=f.read_bytes()
            a={"filename":"12345678-1234-1234-1234-123456789012.png","sha256":hashlib.sha256(data).hexdigest(),"crc32":str(zlib.crc32(data)),"role":"logo","type":"Box - Front","dimensions":[400,300],"format":"PNG"}
            with self.assertRaises(ValueError):batch.verify_asset(f,a)
            a.update(logoMode="cover-title-crop",logoCrop=[10,20,390,120])
            batch.verify_asset(f,a)
            a["logoCrop"][2]=401
            with self.assertRaises(ValueError):batch.verify_asset(f,a)

    def test_manual_records_are_unapproved_and_specific(self):
        import json
        checked=json.loads((ROOT/"docs/desktop-immersive-source-audit.json").read_text())
        records=batch.manual_records(checked)
        self.assertEqual(records["the-last-ninja"]["record"]["databaseId"],"6401")
        self.assertEqual(records["donkey-kong"]["record"]["databaseId"],"137143")
        self.assertNotIn("face-off",records)
        self.assertFalse(set(records)&batch.PROTECTED)

if __name__=="__main__":unittest.main()
