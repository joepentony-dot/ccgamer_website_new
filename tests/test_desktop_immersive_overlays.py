import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from PIL import Image
import zipfile

ROOT=Path(__file__).resolve().parents[1]

def load(name):
    spec=importlib.util.spec_from_file_location(name,ROOT/"scripts"/(name+".py"))
    mod=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

build=load("build-desktop-immersive-overlays")
audit=load("audit-desktop-launchbox-immersive")

class ImmersiveTests(unittest.TestCase):
    def test_exact_unapproved_design_and_arena_exclusions(self):
        self.assertEqual(set(build.PILOTS),{"1942","turrican","turrican-2-the-final-fight"})
        self.assertFalse(set(build.PILOTS)&build.identity.ARENA)
        self.assertEqual(build.APERTURE,(384,138,1216,762))
        for row in build.PILOTS.values():
            self.assertIn("logo",row["sources"])
            self.assertNotEqual(row["databaseId"],int(row["record"].split("-")[0]))
    def test_render_aperture_and_logo(self):
        with tempfile.TemporaryDirectory() as tmp:
            base=Path(tmp)
            art=base/"art.jpg"; logo=base/"logo.png"
            Image.new("RGB",(1920,1080),(80,100,160)).save(art)
            Image.new("RGBA",(300,100),(220,80,20,255)).save(logo)
            out=base/"output"/"overlay.webp"
            build.cabinet({"art1":art,"art2":art,"logo":logo},build.PILOTS["1942"],out)
            with Image.open(out) as im:
                self.assertEqual(im.size,(1600,900))
                self.assertEqual(im.crop(build.APERTURE).getextrema(),((0,0),(0,0),(0,0)))
                self.assertGreater(im.crop((50,170,345,740)).getextrema()[2][1],80)
                self.assertEqual(im.getpixel((800,77)),(220,80,20))
    def test_corrupt_or_unpinned_source_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/"1942";p.mkdir()
            Image.new("RGB",(1920,1080)).save(p/"art1.jpg")
            with self.assertRaises(ValueError):
                build.source_path(Path(tmp),"1942","art1",build.PILOTS["1942"]["sources"]["art1"])
    def test_metadata_only_c64_and_exact_asset_records(self):
        with tempfile.TemporaryDirectory() as tmp:
            archive=Path(tmp)/"Metadata.zip"
            rows=["<LaunchBox>"]
            rows += [f"<Game><DatabaseID>{i}</DatabaseID><Platform>Commodore 64</Platform><Name>Title {i}</Name></Game>" for i in range(1001)]
            rows += ["<Game><DatabaseID>9999</DatabaseID><Platform>Arcade</Platform><Name>Title 0</Name></Game>",
                     "<GameAlternateName><DatabaseID>0</DatabaseID><AlternateName>Alternate!</AlternateName></GameAlternateName>",
                     "<GameImage><DatabaseID>0</DatabaseID><FileName>0476e45e-c443-49d6-8799-393bb2fef9b3.jpg</FileName><Type>Fanart - Background</Type></GameImage>",
                     "<GameImage><DatabaseID>9999</DatabaseID><FileName>0476e45e-c443-49d6-8799-393bb2fef9b3.jpg</FileName><Type>Fanart - Background</Type></GameImage>","</LaunchBox>"]
            with zipfile.ZipFile(archive,"w") as z: z.writestr("Metadata.xml","".join(rows))
            games,aliases,art=audit.metadata(archive)
            self.assertEqual(len(games),1001)
            self.assertNotIn("9999",games)
            self.assertNotIn("9999",art)
            self.assertEqual(aliases["alternate"],{"0"})
            self.assertEqual(len(art["0"]),1)
    def test_scope_change_is_not_silent(self):
        with self.assertRaises(ValueError):
            audit.audit([],{"productionApproved":False,"desktopOnly":True,"entries":[]},Path("nonexistent.zip"))

if __name__=="__main__": unittest.main()
