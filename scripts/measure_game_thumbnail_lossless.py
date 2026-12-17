#!/usr/bin/env python3
"""Offline game-thumbnail lossless pilot; preserves original files and decoded pixels."""
import argparse
import hashlib
import io
import json
import struct
import zlib
from pathlib import Path
from PIL import Image


def sha(data):
    return hashlib.sha256(data).hexdigest()


PNG_SIGNATURE = b'\x89PNG\r\n\x1a\n'
MAX_SCANLINE_BYTES = 32 * 1024 * 1024


def png_chunks(data):
    if not data.startswith(PNG_SIGNATURE):
        raise ValueError('invalid PNG signature')
    pos, chunks = len(PNG_SIGNATURE), []
    while pos < len(data):
        if len(data) - pos < 12:
            raise ValueError('truncated PNG chunk')
        length = struct.unpack_from('>I', data, pos)[0]
        end = pos + length + 12
        if end > len(data):
            raise ValueError('truncated PNG payload')
        kind, payload = data[pos+4:pos+8], data[pos+8:end-4]
        crc = struct.unpack_from('>I', data, end-4)[0]
        if zlib.crc32(kind + payload) & 0xffffffff != crc:
            raise ValueError('PNG CRC mismatch')
        chunks.append((kind, payload, data[pos:end]))
        pos = end
        if kind == b'IEND':
            if pos != len(data) or payload:
                raise ValueError('invalid PNG termination')
            break
    if not chunks or chunks[0][0] != b'IHDR' or chunks[-1][0] != b'IEND':
        raise ValueError('missing PNG boundary chunks')
    return chunks


def png_chunk(kind, payload):
    return (struct.pack('>I', len(payload)) + kind + payload
            + struct.pack('>I', zlib.crc32(kind + payload) & 0xffffffff))


def recompress_png(data):
    chunks = png_chunks(data)
    if any(k in {b'acTL', b'fcTL', b'fdAT', b'dSIG'} for k, _, _ in chunks):
        raise ValueError('animated or signed PNG requires separate review')
    ids = [i for i, (k, _, _) in enumerate(chunks) if k == b'IDAT']
    if not ids or ids != list(range(ids[0], ids[-1]+1)):
        raise ValueError('missing or non-contiguous PNG image data')
    compressed = b''.join(chunks[i][1] for i in ids)
    inflater = zlib.decompressobj()
    try:
        raw = inflater.decompress(compressed, MAX_SCANLINE_BYTES + 1)
    except zlib.error as error:
        raise ValueError('invalid PNG image stream') from error
    if len(raw) > MAX_SCANLINE_BYTES or not inflater.eof or inflater.unused_data or inflater.unconsumed_tail:
        raise ValueError('invalid or oversized PNG image stream')
    options = []
    for strategy in (zlib.Z_DEFAULT_STRATEGY, zlib.Z_FILTERED, zlib.Z_RLE, zlib.Z_HUFFMAN_ONLY):
        compressor = zlib.compressobj(9, zlib.DEFLATED, 15, 9, strategy)
        options.append(compressor.compress(raw) + compressor.flush())
    packed = min(options, key=len)
    if zlib.decompress(packed) != raw:
        raise ValueError('PNG scanlines changed')
    result = (PNG_SIGNATURE + b''.join(c[2] for c in chunks[:ids[0]])
              + png_chunk(b'IDAT', packed) + b''.join(c[2] for c in chunks[ids[-1]+1:]))
    if [c[2] for c in png_chunks(result) if c[0] != b'IDAT'] != [c[2] for c in chunks if c[0] != b'IDAT']:
        raise ValueError('PNG non-image chunks changed')
    return result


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
        if image.format == 'PNG':
            result = recompress_png(original)
            with Image.open(io.BytesIO(result)) as check:
                check.load()
                if check.size != image.size or check.convert('RGBA').tobytes() != pixels.tobytes() or check.info != image.info:
                    raise ValueError('PNG decoded pixels or metadata changed')
            return original, result, pixels.size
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
                target = output / (name + ('.lossless.png' if after.startswith(PNG_SIGNATURE) else '.lossless.webp'))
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
