#!/usr/bin/env python3
"""Offline game-thumbnail WebP pilot; preserves original files and decoded pixels."""
import argparse
import hashlib
import io
import json
from pathlib import Path
from PIL import Image


def sha(data):
    return hashlib.sha256(data).hexdigest()


def candidate(source):
    original = source.read_bytes()
    with Image.open(io.BytesIO(original)) as image:
        image.load()
        if image.format not in {'PNG', 'JPEG', 'WEBP'} or getattr(image, 'n_frames', 1) != 1:
            raise ValueError('unsupported image format or animation')
        if image.mode not in {'RGB', 'RGBA', 'L', 'LA', 'P'} or image.getexif().get(274, 1) != 1:
            raise ValueError('unsupported colour mode or orientation')
        pixels = image.convert('RGBA')
        profile = image.info.get('icc_profile')
        if image.info.get('gamma') is not None or image.info.get('chromaticity') is not None or image.info.get('srgb') is not None:
            raise ValueError('explicit PNG colour metadata requires separate visual qualification')
    encoded = io.BytesIO()
    kwargs = {'icc_profile': profile} if profile else {}
    pixels.save(encoded, 'WEBP', lossless=True, quality=100, method=6, exact=True, **kwargs)
    result = encoded.getvalue()
    with Image.open(io.BytesIO(result)) as check:
        check.load()
        if check.size != pixels.size or check.convert('RGBA').tobytes() != pixels.tobytes() or check.info.get('icc_profile') != profile:
            raise ValueError('decoded pixels or colour profile changed')
    return original, result, pixels.size


def run(root, output, names):
    root, output = root.resolve(), output.resolve()
    if output == root or root in output.parents or output.exists():
        raise ValueError('output must be a new directory outside the source checkout')
    source_dir = root / 'resources/images/thumbnails/all'
    if source_dir.resolve() != source_dir:
        raise ValueError('source directory must not be a symlink')
    if not names or len(names) != len(set(names)):
        raise ValueError('provide unique source filenames')
    for name in names:
        if not name or Path(name).name != name or '\\' in name or Path(name).suffix.lower() not in {'.png', '.jpg', '.jpeg', '.webp'}:
            raise ValueError('invalid source filename')
    output.mkdir(parents=True)
    rows = []
    for name in names:
        source = source_dir / name
        if not source.is_file() or source.is_symlink():
            rows.append({'source': name, 'status': 'missing-or-unsafe'})
            continue
        try:
            before, after, size = candidate(source)
            saving = len(before) - len(after)
            row = {'source': name, 'sourceSHA256': sha(before), 'sourceBytes': len(before), 'size': list(size), 'candidateBytes': len(after), 'bytesSaved': saving, 'candidateSHA256': sha(after), 'status': 'no-material-saving'}
            if saving >= max(1024, len(before) * .1):
                target = output / (name + '.lossless.webp')
                with target.open('xb') as handle:
                    handle.write(after)
                row.update(status='candidate-not-approved', candidate=target.name)
            if sha(source.read_bytes()) != row['sourceSHA256']:
                raise RuntimeError('source changed during pilot')
            rows.append(row)
        except (OSError, ValueError) as error:
            rows.append({'source': name, 'status': 'not-qualified', 'reason': str(error)})
    report = {'version': 1, 'productionApproved': False, 'entries': rows}
    (output / 'report.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('names', nargs='+')
    args = parser.parse_args()
    print(json.dumps(run(args.root, args.output, args.names), indent=2))
