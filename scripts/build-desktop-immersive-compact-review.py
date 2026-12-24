#!/usr/bin/env python3
"""Build a size-budgeted, review-only derivative of approved cabinet designs.

No repository asset, serving manifest, or deployment is modified. Recompression
changes artwork bytes and must be visually requalified before real activation.
"""
import argparse
import hashlib
import importlib.util
import io
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageChops, ImageStat

HERE=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("rehearsal",HERE/"scripts/build-desktop-immersive-release-rehearsal.py")
rehearsal=importlib.util.module_from_spec(spec)
spec.loader.exec_module(rehearsal)
SIZE=(1600,900)
DESIGN_SAMPLE=(800,450)
BASE_ART_LIMIT=64*1024
PER_ART_LIMIT=128*1024
BATCH_LIMIT=29_500_000

def encode_variant(sample,colors,method):
    reduced=sample.quantize(colors=colors,method=method,dither=Image.Dither.NONE).convert("RGB")
    rendered=reduced.resize(SIZE,Image.Resampling.NEAREST)
    rendered.paste((0,0,0),rehearsal.batch.pilot.APERTURE)
    buf=io.BytesIO()
    rendered.save(buf,"WEBP",lossless=True,method=6)
    delta=ImageStat.Stat(ImageChops.difference(sample,reduced))
    return buf.getvalue(),colors,round(sum(delta.mean)/3,3),method.name

def encode_compact(original):
    # 2x integer upsample keeps exact serving geometry. Sampling and palette
    # change visual fidelity; no derivative is automatically approved.
    sample=original.resize(DESIGN_SAMPLE,Image.Resampling.LANCZOS)
    for colors in (128,96,64,48,32):
        baseline=encode_variant(sample,colors,Image.Quantize.FASTOCTREE)
        if len(baseline[0])<=BASE_ART_LIMIT:
            return baseline
    raise ValueError("no geometry-preserving compact derivative within budget")

def upgrade(original,baseline):
    # Prefer the high-detail candidates where recompression had greatest
    # measurable effect. The batch allocator, not a uniform low per-game cap,
    # decides whether to spend its remaining bytes on a better palette.
    sample=original.resize(DESIGN_SAMPLE,Image.Resampling.LANCZOS)
    candidates=[encode_variant(sample,128,Image.Quantize.MEDIANCUT)]
    if baseline["colors"]<128:
        candidates.append(encode_variant(sample,128,Image.Quantize.FASTOCTREE))
    candidates=[x for x in candidates if len(x[0])<=PER_ART_LIMIT and x[2]<baseline["sampleMeanAbsoluteColorError"]]
    if not candidates:
        return None
    return min(candidates,key=lambda x:(x[2],len(x[0])))

def build(report_path,sources,output,workers):
    report=rehearsal.read(report_path)
    expected=rehearsal.read(HERE/"docs/desktop-immersive-batch-evidence.json")
    digest={r[0]:(r[1],r[2]) for r in expected["localRenderDigests"]}
    assert len(digest)==448 and report["purpose"]=="unapproved-desktop-runtime-rehearsal"
    assert report["productionApproved"] is False and report["desktopOnly"] is True
    assert len(report["entries"])==448 and set(r["slug"] for r in report["entries"])==set(digest)
    rec=rehearsal.read(HERE/"docs/desktop-immersive-runtime-selection-reconciliation.json")
    pins={r["slug"]:r for r in rec["entries"]}
    assert rec["productionApproved"] is False and len(pins)==3
    checkpoint=rehearsal.read(HERE/"docs/desktop-immersive-release-checkpoint.json")
    assert checkpoint["ownerVisualApproval"] is True and checkpoint["productionApproved"] is False
    assert checkpoint["releaseRehearsal"]["selectedLookup"]==448 and not checkpoint["releaseRehearsal"]["blocked"]
    output.mkdir()
    def one(row):
        slug=row["slug"]
        assert row["approved"] is False and row["runtimeApproved"] is False
        assert (row["artworkSHA256"],row["artworkBytes"])==digest[slug]
        directory=sources[row["sourceGroup"]]
        rel=f"images/{slug}/overlay.webp"
        source_row=dict(slug=slug,status="candidate-not-approved",candidate=rel,candidateSHA256=row["artworkSHA256"],bytes=row["artworkBytes"])
        rehearsal.verify_art(directory,source_row,digest[slug])
        with Image.open(directory/rel) as source:
            encoded,colors,mae,method=encode_compact(source.convert("RGB"))
        sha=hashlib.sha256(encoded).hexdigest()
        target=output/rel
        target.parent.mkdir(parents=True)
        target.write_bytes(encoded)
        compact=dict(slug=slug,status="candidate-not-approved",candidate=rel,candidateSHA256=sha,bytes=len(encoded))
        rehearsal.verify_art(output,compact,(sha,len(encoded)))
        identity=dict(entryId=row["entryId"],sha256=row["sha256"],mediaFormat=row["mediaFormat"])
        if slug in pins:
            pin=pins[slug]
            assert pin["declared"]==identity and pin["productionApproved"] is False and pin["runtimeApproved"] is False
            identity={key:pin["selected"][key] for key in identity}
        return dict(compact,**identity,compilationSlot=row["compilationSlot"],originalSHA256=row["artworkSHA256"],
                    originalBytes=row["artworkBytes"],colors=colors,paletteMethod=method,sampleMeanAbsoluteColorError=mae,approved=False,runtimeApproved=False)
    with ThreadPoolExecutor(max_workers=workers) as pool:
        rows=list(pool.map(one,report["entries"]))
    total=sum(r["bytes"] for r in rows)
    # Upgrade the weakest copies first, then choose remaining improvements
    # by error saved per extra byte. Preserve the entire batch budget.
    by_slug={r["slug"]:r for r in report["entries"]}
    def maybe_upgrade(r):
        source=by_slug[r["slug"]]
        with Image.open(sources[source["sourceGroup"]]/r["candidate"]) as original:
            return upgrade(original.convert("RGB"),r)
    with ThreadPoolExecutor(max_workers=workers) as pool:
        improvements=list(pool.map(maybe_upgrade,rows))
    candidates=[(i,r,x) for i,(r,x) in enumerate(zip(rows,improvements)) if x is not None]
    candidates.sort(key=lambda t:(t[1]["sampleMeanAbsoluteColorError"]>=6,(t[1]["sampleMeanAbsoluteColorError"]-t[2][2])/max(1,len(t[2][0])-t[1]["bytes"])),reverse=True)
    applied=0
    for i,r,variant in candidates:
        data,colors,mae,method=variant
        extra=len(data)-r["bytes"]
        if total+extra>BATCH_LIMIT:
            continue
        sha=hashlib.sha256(data).hexdigest()
        target=output/r["candidate"]
        target.write_bytes(data)
        rows[i]=dict(r,candidateSHA256=sha,bytes=len(data),colors=colors,paletteMethod=method,sampleMeanAbsoluteColorError=mae)
        rehearsal.verify_art(output,rows[i],(sha,len(data)))
        total+=extra
        applied+=1
    if total>BATCH_LIMIT:
        raise ValueError("batch exceeds compact budget")
    result=dict(version=1,purpose="compact-serving-copy-review-only",design=rehearsal.batch.DESIGN,
                desktopOnly=True,auditOnly=False,productionApproved=False,ownerVisualApproval=False,sourceDesignsApproved=True,
                scopeCount=449,entryCount=448,size=list(SIZE),aperture=list(rehearsal.batch.pilot.APERTURE),
                sampleSize=list(DESIGN_SAMPLE),originalBytes=sum(r["originalBytes"] for r in rows),
                compactBytes=total,perArtworkLimit=PER_ART_LIMIT,batchLimit=BATCH_LIMIT,qualityUpgrades=applied,
                excluded=["face-off"],entries=rows,failures=[])
    (output/"candidate-report.json").write_text(json.dumps(result,indent=2)+"\n")
    # The exact serving-format rows are staged in a non-public, review-only
    # file; every row fails the production lookup's approval gate.
    manifest=[]
    for r in rows:
        item=dict(slug=r["slug"],entryId=r["entryId"],sha256=r["sha256"],mediaFormat=r["mediaFormat"],
                  artworkSHA256=r["candidateSHA256"],artworkBytes=r["bytes"],approved=False)
        if r["compilationSlot"] is not None:
            item.update(compilationSlot=r["compilationSlot"],runtimeApproved=False)
        manifest.append(item)
    (output/"serving-manifest-review.json").write_text(json.dumps(dict(version=1,entries=manifest),indent=2)+"\n")
    print(f"448 compact candidates: {total:,} bytes; source {result['originalBytes']:,}; release remains blocked")

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--report",type=Path,required=True)
    for key in ("batch","pilots","android","output"):
        p.add_argument("--"+key,type=Path,required=True)
    p.add_argument("--workers",type=int,default=6)
    a=p.parse_args()
    sources={"batch":a.batch.resolve(),"pilots":a.pilots.resolve(),"android-exception":a.android.resolve()}
    output=a.output.resolve()
    if output.exists() or HERE==output or HERE in output.parents or any(output==d or output in d.parents or d in output.parents for d in sources.values()):
        p.error("new independent off-checkout output is required")
    if not 1<=a.workers<=8:
        p.error("workers must be between 1 and 8")
    build(a.report.resolve(),sources,output,a.workers)

if __name__=="__main__":
    main()
