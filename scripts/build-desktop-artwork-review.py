#!/usr/bin/env python3
"""Prepare candidate-only visual review sheets and a hash-bound review queue.

No manifest promotion, no source downloads, no writes to deployed directories.
"""
import argparse
import hashlib
import json
import re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

ARENA = {'crossfire', 'dropzone', 'aztec-challenge', 'paradroid'}
SAFE = re.compile(r'^[a-z0-9][a-z0-9-]{0,100}$')
SHA = re.compile(r'^[a-f0-9]{64}$')
COLS, ROWS, TILE_W, TILE_H = 5, 4, 320, 335


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def review(batch, out, font_path, repo):
    batch, out, repo = map(Path.resolve, (batch, out, repo))
    require(out != repo and repo not in out.parents, 'review output must be outside repository')
    require(out != batch and batch not in out.parents and out not in batch.parents,
            'review output must be separate from input batch')
    require(not out.exists(), 'review output must not exist')
    raw = (batch / 'candidate-report.json').read_bytes()
    report = json.loads(raw)
    require(report.get('version') == 1 and report.get('desktopOnly') is True and
            report.get('productionApproved') is False and report.get('auditOnly') is False and
            report.get('size') == [1600, 900] and report.get('aperture') == [384, 138, 1216, 762],
            'invalid candidate-only report')
    entries = report['entries']
    rows = sorted((row for row in entries if row['status'] == 'candidate-not-approved'), key=lambda r:r['slug'])
    require(len(rows) == 449, 'exact linked-title baseline must be reconciled')
    require(len({r['slug'] for r in entries}) == len(entries), 'duplicate inventory slug')
    require(len({r['candidateSHA256'] for r in rows}) == len(rows), 'duplicate candidate bytes')
    require(len({r['sourceSHA256'] for r in rows}) == len(rows), 'duplicate source bytes require review')
    queue=[]
    for row in rows:
        slug=row['slug']
        require(SAFE.fullmatch(slug) and slug not in ARENA, f'unsafe/protected slug {slug}')
        require(row['candidate'] == f'images/{slug}/overlay.webp', f'bad path {slug}')
        path=batch/row['candidate']
        require(path.resolve() == path and path.is_file(), f'candidate symlink or missing: {slug}')
        for key in ('candidateSHA256','sourceSHA256','mediaSHA256'):
            require(SHA.fullmatch(row[key]), f'invalid {key}: {slug}')
        require(type(row['bytes']) is int and 0<row['bytes']<=1024*1024, f'bad byte count: {slug}')
        data=path.read_bytes()
        require(len(data)==row['bytes'] and digest(data)==row['candidateSHA256'], f'changed candidate: {slug}')
        with Image.open(path) as image:
            require(image.format=='WEBP' and image.size==(1600,900), f'bad decode: {slug}')
            require(image.convert('RGBA').crop((384,138,1216,762)).getextrema()==((0,0),(0,0),(0,0),(255,255)), f'aperture changed: {slug}')
        reason=[]
        if row.get('sourceOrigin')=='ccg-catalogue-preview': reason.append('substitute-not-original-artwork')
        if row.get('artworkMatch')=='launchbox-candidate': reason.append('launchbox-edition-review')
        if row.get('artworkEdition'): reason.append(row['artworkEdition'])
        if row.get('artworkMatch')=='exact-slug': reason.append('existing-catalogue-cover-provenance-and-edition-review')
        if row.get('artworkMatch')=='reviewed-alias': reason.append('existing-catalogue-alias-edition-review')
        if row.get('runtimeSelectionRequired'): reason.append('shared-compilation-runtime-review')
        queue.append({k:row[k] for k in ('slug','entryId','mediaFormat','mediaSHA256','sourceSHA256','candidateSHA256','bytes','artworkMatch')}
                     | {'source':row['source'],'reviewStatus':'pending','reviewReasons':reason,
                        **{k:row[k] for k in ('compilationSlot','sourceRecord','sourceURL','artworkEdition','editionNote','previewSHA256','logoSHA256','replacedCatalogueSHA256') if k in row}})
    # No output is written until all candidate rows and hashes are validated.
    out.mkdir(parents=True)
    title=ImageFont.truetype(str(font_path),23)
    label=ImageFont.truetype(str(font_path),14)
    small=ImageFont.truetype(str(font_path),11)
    pages=[]
    for start in range(0,len(rows),COLS*ROWS):
        page_no=start//(COLS*ROWS)+1
        name=f'review-{page_no:02d}.jpg'
        group=rows[start:start+COLS*ROWS]
        sheet=Image.new('RGB',(COLS*TILE_W,70+((len(group)+COLS-1)//COLS)*TILE_H),'#101827')
        d=ImageDraw.Draw(sheet)
        d.text((20,15),f'CCG DESKTOP ARTWORK — VISUAL REVIEW {page_no:02d} / {(len(rows)+COLS*ROWS-1)//(COLS*ROWS):02d}',font=title,fill='white')
        d.text((20,45),'UNAPPROVED — inspect each full-size candidate before title, platform and edition acceptance',font=label,fill='#c0ccdc')
        for i,row in enumerate(group):
            x=(i%COLS)*TILE_W; y=70+(i//COLS)*TILE_H
            d.rectangle((x+4,y+4,x+TILE_W-4,y+TILE_H-4),fill='#172234',outline='#324254')
            # Wrap slugs without losing any characters, including long unspaced words.
            slug=row['slug']; chunks=[]
            while slug:
                n=len(slug)
                while n>1 and d.textlength(slug[:n],font=label)>TILE_W-22:n-=1
                chunks.append(slug[:n]);slug=slug[n:]
            for j,line in enumerate(chunks):d.text((x+11,y+10+j*16),line,font=label,fill='white')
            with Image.open(batch/row['candidate']) as image:
                cover=image.convert('RGB').crop((34,138,365,762))
                right=image.convert('RGB').crop((1235,138,1566,762))
                for left,panel in ((x+10,cover),(x+165,right)):
                    thumb=ImageOps.contain(panel,(145,243),Image.Resampling.LANCZOS)
                    sheet.paste(thumb,(left+(145-thumb.width)//2,y+64+(243-thumb.height)//2))
            d.text((x+10,y+312),row['artworkMatch'],font=small,fill='#b5d6f8')
            d.text((x+170,y+312),row['candidateSHA256'][:12],font=small,fill='#c0ccdc')
            queue[start+i]['sheet']=name
            queue[start+i]['position']=i+1
        target=out/name
        sheet.save(target,quality=88,optimize=True)
        pages.append({'file':name,'sha256':digest(target.read_bytes()),'entries':len(group)})
    (out/'review-queue.json').write_text(json.dumps({'version':1,'desktopOnly':True,'productionApproved':False,
        'candidateReportSHA256':digest(raw),'entries':queue,'sheets':pages},indent=2)+'\n',encoding='utf-8')
    print(f'Prepared {len(queue)} pending review rows and {len(pages)} sheets. No approvals written.')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--batch',type=Path,required=True)
    p.add_argument('--output',type=Path,required=True)
    p.add_argument('--font',type=Path,required=True)
    args=p.parse_args()
    review(args.batch,args.output,args.font,Path(__file__).resolve().parents[1])


if __name__=='__main__':main()
