#!/usr/bin/env python3
"""Offline screen-only derivative experiment; never publish or rewrite source assets."""
import argparse
import hashlib
import io
import json
from pathlib import Path

from PIL import Image
from measure_game_thumbnail_lossless import png_chunks

PINS = {
    '20_tons_new.png': '021d10b7da94c014c0274d3a675bd66b18bb05aade64324d1413367fa3687eb3',
    'POSTER_PASTER.png': '443a807462555a798edcbf133c1c4137d1b2c35c60c753009e44aa801684d0b1',
    'ccgamer-logo.png': '5afa9d004c559ad374a4d93753a227597f3caaeb4b279926051360db7acc8148',
    'civilization.png': '9a66a817f9dcea3807a21dc95dbb830e560f36319032380c048fb39ebf25af2b',
    'darkseed.png': '6aa2eaa39a5d2b990eb4d65532ffc6c9034eda8c890a6fbdc7a14d3261003208',
    'schizofrenia_new.png': '39a035c64be07adbc677dab1e94a2202bee981b15ee2ed11b008699ca8561f31',
    'the_immortal_new.png': 'a102ca08225c9523dc8d63b3a94749b8f9e3882b574fe0e7ffaeb37ca7ffe6e8',
    'the_settlers_new.png': 'b78732ede219acd971d969cb5a6a0dd8e14b917907570aad96eea28ab37dbe57',
    'three_stooges.png': 'b2c6a32d3f458abc1a672736d8d64ed570b3fdf02996437db975b17ca76b8486',
    'zeewolf.jpg': '2a04494eb0b8bd80cc83f4f87e929d5fe7bef8fc1b27408386ed7e2319b13143',
}
LOGO = 'ccgamer-logo.png'

def digest(data):
    return hashlib.sha256(data).hexdigest()

def source_path(root, name):
    folder = root / 'resources/images'
    return folder / name if name == LOGO else folder / 'thumbnails/all' / name

def prepare(root, output):
    root, output = root.resolve(), output.resolve()
    if output.exists() or output == root or root in output.parents:
        raise ValueError('output must be new and outside the repository')
    sources = {}
    for name, pin in PINS.items():
        source = source_path(root, name)
        if not source.is_file() or source.resolve() != source:
            raise ValueError('missing or symlinked source: '+name)
        data = source.read_bytes()
        if digest(data) != pin:
            raise ValueError('source pin changed: '+name)
        chunks = png_chunks(data)
        kinds = [kind for kind, _, _ in chunks]
        if set(kinds) - {b'IHDR', b'pHYs', b'iCCP', b'cHRM', b'PLTE', b'IDAT', b'IEND'} or any(kinds.count(k) != 1 for k in (b'IHDR', b'pHYs', b'iCCP', b'cHRM', b'IEND')):
            raise ValueError('unqualified colour/metadata structure: '+name)
        sources[name] = data
    output.mkdir(parents=True)
    (output/'source').mkdir()
    (output/'candidate').mkdir()
    rows=[]
    for name, original in sorted(sources.items()):
        with Image.open(io.BytesIO(original)) as image:
            image.load()
            if image.format != 'PNG' or image.mode not in {'RGB','RGBA','P'} or image.n_frames != 1 or image.width*image.height > 2_000_000:
                raise ValueError('unqualified source image: '+name)
            profile=image.info.get('icc_profile')
            if not profile or set(image.info) != {'chromaticity','dpi','icc_profile'}:
                raise ValueError('missing ICC or unexpected metadata: '+name)
            pixels=image.convert('RGBA')
            encoded=io.BytesIO()
            pixels.save(encoded,'WEBP',lossless=True,quality=100,method=6,exact=True,icc_profile=profile)
            result=encoded.getvalue()
            with Image.open(io.BytesIO(result)) as check:
                check.load()
                if check.format != 'WEBP' or check.size != image.size or check.convert('RGBA').tobytes() != pixels.tobytes() or check.info.get('icc_profile') != profile:
                    raise ValueError('decoded pixel or ICC mismatch: '+name)
            saving=len(original)-len(result)
            if saving < max(1024, len(original)*.1):
                raise ValueError('no material saving: '+name)
            (output/'source'/name).write_bytes(original)
            (output/'candidate'/(name+'.webp')).write_bytes(result)
            rows.append(dict(name=name,format=image.format,size=image.size,metadata=sorted(image.info),icc_bytes=len(profile),original=len(original),candidate=len(result),saved=saving,saving_pct=round(100*saving/len(original),2),source_sha256=digest(original),candidate_sha256=digest(result)))
    if any(digest(source_path(root,n).read_bytes()) != pin for n,pin in PINS.items()):
        raise RuntimeError('source changed during qualification')
    (output/'preliminary.json').write_text(json.dumps(rows,indent=2)+'\n')
    return rows

def expected_browser_keys(name):
    keys={(d,'native-canvas',None) for d in (1,2,3)}
    styles=('header-logo',) if name==LOGO else ('mobile-thumb','mobile-hero','desktop-thumb')
    backgrounds=('#12121a','#f5f0ea') if name==LOGO else ('#12121a',)
    return keys | {(d,style,bg) for d in (1,2,3) for style in styles for bg in backgrounds}

def qualify_results(root, rows, results):
    """Fail closed on changed bytes, incomplete/duplicate cases or non-boolean evidence."""
    if {r['name'] for r in rows} != set(PINS) or len(rows)!=len(PINS):
        raise ValueError('incomplete or duplicate pinned assets')
    if any(x.get('name') not in PINS for x in results):
        raise ValueError('unexpected browser asset')
    qualified=[]
    for r in rows:
        name=r['name']
        source=(root/'source'/name).read_bytes()
        candidate=(root/'candidate'/(name+'.webp')).read_bytes()
        if (r['source_sha256'] != PINS[name] or digest(source) != PINS[name]
                or digest(candidate) != r['candidate_sha256']
                or r['original'] != len(source) or r['candidate'] != len(candidate)
                or r['saved'] != len(source)-len(candidate)
                or r['saved'] < max(1024, len(source)*.1)):
            raise ValueError('artifact hash or size mismatch: '+name)
        subset=[x for x in results if x['name']==name]
        expected=expected_browser_keys(name)
        observed={(x['dpr'],x['style'],x.get('background')) for x in subset}
        if observed!=expected or len(subset)!=len(expected) or any(type(x['exact']) is not bool for x in subset):
            raise ValueError('invalid, missing or duplicate browser evidence: '+name)
        if name!=LOGO and all(x['exact'] for x in subset):
            qualified.append(name)
    return {'productionApproved':False,'browser':'Chromium screen parity only','candidateNotApproved':qualified,
            'excluded':[n for n in PINS if n not in qualified],'sourceAndCandidateHashesVerified':True,
            'potentialBytesSaved':sum(r['saved'] for r in rows if r['name'] in qualified),
            'browserCases':len(results),'exactCases':sum(x['exact'] for x in results)}


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1])
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args()
    print(json.dumps(prepare(args.root,args.output),indent=2))
