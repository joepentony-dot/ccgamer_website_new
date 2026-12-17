import importlib.util
import tempfile
import unittest
from pathlib import Path
from PIL import Image

path = Path(__file__).with_name('measure_game_thumbnail_lossless.py')
if not path.exists():
    path = Path(__file__).resolve().parents[1] / 'scripts/measure_game_thumbnail_lossless.py'
spec = importlib.util.spec_from_file_location('pilot', path)
pilot = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pilot)


class LosslessPilotTests(unittest.TestCase):
    def test_pixels_source_and_output_preserved(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            root = base / 'repo'
            images = root / 'resources/images/thumbnails/all'
            images.mkdir(parents=True)
            source = images / 'test.png'
            Image.new('RGB', (460, 215), (18, 95, 220)).save(source, compress_level=0)
            before = source.read_bytes()
            out = base / 'out'
            row = pilot.run(root, out, ['test.png'])['entries'][0]
            self.assertEqual(row['status'], 'candidate-not-approved')
            self.assertEqual(source.read_bytes(), before)
            self.assertGreater(row['bytesSaved'], 1024)
            with Image.open(out / row['candidate']) as im:
                self.assertEqual(im.convert('RGB').getpixel((0, 0)), (18, 95, 220))
            with self.assertRaises(ValueError):
                pilot.run(root, out, ['test.png'])

    def test_reject_inside_checkout_and_traversal(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / 'repo'
            root.mkdir()
            with self.assertRaises(ValueError):
                pilot.run(root, root / 'out', ['test.png'])
            with self.assertRaises(ValueError):
                pilot.run(root, Path(tmp) / 'outside', ['../test.png'])

    def test_missing_and_animated_sources_are_not_qualified(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / 'repo'
            images = root / 'resources/images/thumbnails/all'
            images.mkdir(parents=True)
            first = Image.new('RGB', (20, 20), 'red')
            first.save(images / 'animation.webp', save_all=True, append_images=[Image.new('RGB', (20,20), 'blue')], duration=100)
            rows = pilot.run(root, Path(tmp) / 'out', ['missing.png', 'animation.webp'])['entries']
            self.assertEqual([row['status'] for row in rows], ['missing-or-unsafe', 'not-qualified'])

if __name__ == '__main__':
    unittest.main()
