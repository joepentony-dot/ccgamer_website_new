import importlib.util
import tempfile
import unittest
from pathlib import Path
from PIL import Image, PngImagePlugin
import struct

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

    def test_png_preserves_every_non_idat_chunk_and_colour_metadata(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp) / 'colour.png'
            metadata = PngImagePlugin.PngInfo()
            metadata.add(b'gAMA', struct.pack('>I', 45455))
            metadata.add(b'sRGB', b'\x00')
            metadata.add_text('Comment', 'Original artwork')
            Image.new('RGBA', (460,215), (12,34,56,120)).save(source, pnginfo=metadata, compress_level=0)
            before, after, size = pilot.candidate(source)
            self.assertEqual(size,(460,215))
            self.assertLess(len(after),len(before))
            self.assertEqual([c[2] for c in pilot.png_chunks(before) if c[0]!=b'IDAT'],
                             [c[2] for c in pilot.png_chunks(after) if c[0]!=b'IDAT'])
            self.assertEqual(source.read_bytes(),before)

    def test_png_rejects_corrupt_and_signed_chunks(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp) / 'test.png'
            Image.new('RGB',(20,20),'red').save(source)
            data=source.read_bytes()
            corrupt=bytearray(data)
            corrupt[29]^=1
            with self.assertRaisesRegex(ValueError,'CRC'):
                pilot.recompress_png(bytes(corrupt))
            signed=data[:-12]+pilot.png_chunk(b'dSIG',b'placeholder')+data[-12:]
            with self.assertRaisesRegex(ValueError,'signed'):
                pilot.recompress_png(signed)

if __name__ == '__main__':
    unittest.main()
