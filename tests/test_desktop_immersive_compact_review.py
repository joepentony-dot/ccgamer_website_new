import importlib.util
import io
import unittest
from pathlib import Path
from PIL import Image,ImageDraw

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("compact",ROOT/"scripts/build-desktop-immersive-compact-review.py")
compact=importlib.util.module_from_spec(spec)
spec.loader.exec_module(compact)

class CompactTests(unittest.TestCase):
    def test_exact_opaque_aperture_and_budget(self):
        original=Image.new("RGB",compact.SIZE,(12,26,49))
        d=ImageDraw.Draw(original)
        for x in range(0,1600,16):
            d.rectangle((x,0,x+10,899),fill=(x%256,(x*3)%256,(x*7)%256))
        original.paste((0,0,0),compact.rehearsal.batch.pilot.APERTURE)
        data,colors,error,method=compact.encode_compact(original)
        self.assertIn(colors,(128,96,64,48,32))
        self.assertLessEqual(len(data),compact.BASE_ART_LIMIT)
        self.assertGreaterEqual(error,0)
        with Image.open(io.BytesIO(data)) as im:
            self.assertEqual(im.format,"WEBP")
            self.assertEqual(im.size,compact.SIZE)
            self.assertEqual(im.convert("RGBA").crop(compact.rehearsal.batch.pilot.APERTURE).getextrema(),
                             ((0,0),(0,0),(0,0),(255,255)))
        variant=compact.upgrade(original,dict(colors=32,sampleMeanAbsoluteColorError=100))
        self.assertIsNotNone(variant)
        self.assertLessEqual(len(variant[0]),compact.PER_ART_LIMIT)

    def test_exact_black_even_at_opening_edges(self):
        original=Image.new("RGB",compact.SIZE,(255,10,200))
        original.paste((0,0,0),compact.rehearsal.batch.pilot.APERTURE)
        data,*_=compact.encode_compact(original)
        with Image.open(io.BytesIO(data)) as im:
            self.assertEqual(im.convert("RGBA").crop(compact.rehearsal.batch.pilot.APERTURE).getextrema(),
                             ((0,0),(0,0),(0,0),(255,255)))

if __name__=="__main__":
    unittest.main()
