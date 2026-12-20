import copy
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import measure_game_thumbnail_colour_managed as pilot

class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.root=Path(self.enterContext(tempfile.TemporaryDirectory()))
        (self.root/'source').mkdir()
        (self.root/'candidate').mkdir()
        self.rows=[]; self.results=[]; self.pins={}
        for name in ('game.png',pilot.LOGO):
            source=(name.encode()*500)
            candidate=source[:200]
            (self.root/'source'/name).write_bytes(source)
            (self.root/'candidate'/(name+'.webp')).write_bytes(candidate)
            self.pins[name]=pilot.digest(source)
            self.rows.append(dict(name=name,source_sha256=pilot.digest(source),candidate_sha256=pilot.digest(candidate),original=len(source),candidate=len(candidate),saved=len(source)-len(candidate)))
            for d,style,bg in sorted(pilot.expected_browser_keys(name)):
                self.results.append(dict(name=name,dpr=d,style=style,background=bg,exact=True))
        self.enterContext(patch.object(pilot,'PINS',self.pins))
    def test_logo_never_qualifies_even_if_exact(self):
        report=pilot.qualify_results(self.root,self.rows,self.results)
        self.assertEqual(report['candidateNotApproved'],['game.png'])
        self.assertEqual(report['excluded'],[pilot.LOGO])
        self.assertFalse(report['productionApproved'])
    def test_single_pixel_failure_excludes_thumbnail(self):
        self.results[0]['exact']=False
        self.assertEqual(pilot.qualify_results(self.root,self.rows,self.results)['candidateNotApproved'],[])
    def test_missing_duplicate_or_unknown_cases_fail_closed(self):
        for bad in (self.results[:-1],self.results+[self.results[0]],self.results+[dict(self.results[0],name='foreign.png')]):
            with self.assertRaises(ValueError):pilot.qualify_results(self.root,self.rows,bad)
    def test_malformed_result_hash_or_size_rejected(self):
        bad=copy.deepcopy(self.results);bad[0]['exact']='true'
        with self.assertRaises(ValueError):pilot.qualify_results(self.root,self.rows,bad)
        bad_rows=copy.deepcopy(self.rows);bad_rows[0]['saved']+=1
        with self.assertRaises(ValueError):pilot.qualify_results(self.root,bad_rows,self.results)
        (self.root/'candidate/game.png.webp').write_bytes(b'changed')
        with self.assertRaises(ValueError):pilot.qualify_results(self.root,self.rows,self.results)

if __name__=='__main__':unittest.main()
