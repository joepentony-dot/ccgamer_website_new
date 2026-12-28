import importlib.util
import tempfile
import unittest
from pathlib import Path
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("rehearsal",ROOT/"scripts/build-desktop-immersive-release-rehearsal.py")
rehearsal=importlib.util.module_from_spec(spec)
spec.loader.exec_module(rehearsal)

class RehearsalTests(unittest.TestCase):
    def test_artwork_integrity_and_aperture(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory=Path(tmp)
            rel="images/example/overlay.webp"
            file=directory/rel
            file.parent.mkdir(parents=True)
            img=Image.new("RGB",(1600,900),(90,40,20))
            img.paste((0,0,0),rehearsal.batch.pilot.APERTURE)
            img.save(file,lossless=True)
            digest=rehearsal.batch.identity.digest(file)
            size=file.stat().st_size
            row=dict(slug="example",status="candidate-not-approved",candidate=rel,candidateSHA256=digest,bytes=size)
            rehearsal.verify_art(directory,row,(digest,size))
            for changed in (dict(status="approved"),dict(slug="face-off"),dict(candidate="../overlay.webp"),dict(bytes=size+1)):
                with self.assertRaises(ValueError):
                    rehearsal.verify_art(directory,dict(row,**changed),(digest,size))
            img.paste((20,20,20),rehearsal.batch.pilot.APERTURE)
            img.save(file,lossless=True)
            with self.assertRaises(ValueError):
                rehearsal.verify_art(directory,row,(digest,size))
            digest2=rehearsal.batch.identity.digest(file)
            size2=file.stat().st_size
            with self.assertRaises(ValueError):
                rehearsal.verify_art(directory,dict(row,candidateSHA256=digest2,bytes=size2),(digest2,size2))

    def test_source_report_must_stay_review_only(self):
        report=dict(productionApproved=False,desktopOnly=True,design=rehearsal.batch.DESIGN,size=[1600,900],
                    aperture=list(rehearsal.batch.pilot.APERTURE),failures=[],entries=[dict(slug="example")])
        rehearsal.verify_source_group(report,{"example"})
        for change in (dict(productionApproved=True),dict(desktopOnly=False),dict(failures=["x"]),dict(entries=[])):
            with self.assertRaises(ValueError):
                rehearsal.verify_source_group(dict(report,**change),{"example"})

if __name__=="__main__":
    unittest.main()
