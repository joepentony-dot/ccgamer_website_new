#!/usr/bin/env python3
"""Rehearse the exact reviewed renders; never emit an approved runtime manifest."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

from PIL import Image

HERE=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("batch",HERE/"scripts/build-desktop-immersive-batch.py")
batch=importlib.util.module_from_spec(spec)
spec.loader.exec_module(batch)
PILOTS=set(batch.pilot.PILOTS)
EXCLUDED={"face-off","crossfire","dropzone","aztec-challenge","paradroid"}
MAX_BYTES=1024*1024

def read(path):
    return json.loads(path.read_text())

def verify_art(directory,row,expected):
    slug=row["slug"]
    if not batch.SAFE.fullmatch(slug) or slug in EXCLUDED or row.get("status")!="candidate-not-approved":
        raise ValueError("wrong candidate status or excluded slug")
    rel=f"images/{slug}/overlay.webp"
    if row.get("candidate")!=rel or (row["candidateSHA256"],row["bytes"])!=expected:
        raise ValueError(f"{slug}: reviewed output pin changed")
    if type(row["bytes"]) is not int or not 0<row["bytes"]<=MAX_BYTES:
        raise ValueError("invalid artwork size")
    path=directory/rel
    if path.resolve()!=path or not path.is_file() or path.is_symlink():
        raise ValueError("candidate path escaped or missing")
    if path.stat().st_size!=row["bytes"] or batch.identity.digest(path)!=row["candidateSHA256"]:
        raise ValueError(f"{slug}: candidate bytes changed")
    with Image.open(path) as img:
        if img.format!="WEBP" or img.size!=(1600,900) or getattr(img,"n_frames",1)!=1:
            raise ValueError(f"{slug}: incorrect artwork format")
        if img.convert("RGBA").crop(batch.pilot.APERTURE).getextrema()!=((0,0),(0,0),(0,0),(255,255)):
            raise ValueError(f"{slug}: incorrect aperture")

def verify_source_group(report,expected_slugs):
    if report.get("productionApproved") is not False or report.get("desktopOnly") is not True or report.get("design")!=batch.DESIGN or report.get("size")!=[1600,900] or report.get("aperture")!=list(batch.pilot.APERTURE) or report.get("failures",[]):
        raise ValueError("invalid reviewed report")
    rows=report["entries"]
    if len(rows)!=len(expected_slugs) or {r["slug"] for r in rows}!=expected_slugs:
        raise ValueError("candidate group scope changed")

def build(root,batch_dir,pilot_dir,android_dir,out):
    # Exact owner-review render ledger, not a newly regenerated codec output:
    # different bytes require a new review checkpoint; no automatic promotion.
    evidence=read(HERE/"docs/desktop-immersive-batch-evidence.json")
    digests={r[0]:(r[1],r[2]) for r in evidence["localRenderDigests"]}
    if len(digests)!=448 or len(evidence["localRenderDigests"])!=448 or evidence["productionApproved"] is not False:
        raise ValueError("review ledger changed")
    manifest=read(root/"emulator/c64/desktop-cabinets.json")
    if manifest!={"version":1,"entries":[]}:
        raise ValueError("production cabinet manifest already populated")
    identities=batch.current_identities(root)
    if len(identities)!=449 or set(identities)-set(digests)!={"face-off"}:
        raise ValueError("current media scope not reconciled")
    if identities["face-off"]["entryId"]!="archive-02972" or identities["face-off"]["mediaSHA256"]!="a54a6afa12e97b409d144b7b7818336b22ba82debfb2fb7d170bf5686fabc834":
        raise ValueError("FaceOff! media changed; separately requalify")
    registry=batch.load_registry(HERE/"docs/desktop-immersive-source-pins")
    pins={r["slug"]:r for r in batch.validate_registry(root,registry)}
    if len(pins)!=444:
        raise ValueError("pinned scope changed")
    registry_sha=hashlib.sha256(json.dumps(registry,sort_keys=True).encode()).hexdigest()
    result=[]
    seen=set()
    for label,directory,slugs in (
            ("batch",batch_dir,set(pins)),("pilots",pilot_dir,PILOTS),("android-exception",android_dir,{"android-nim"})):
        directory=directory.resolve()
        if directory==root or root in directory.parents:
            raise ValueError("review artefacts must be outside checkout")
        report=read(directory/"candidate-report.json")
        verify_source_group(report,slugs)
        if label=="batch" and report.get("registrySHA256")!=registry_sha:
            raise ValueError("source registry digest changed")
        files=set(directory.glob("images/*/overlay.webp"))
        if files!={directory/f"images/{slug}/overlay.webp" for slug in slugs}:
            raise ValueError("unexpected render files")
        for row in report["entries"]:
            slug=row["slug"]
            ident=identities[slug]
            if any(row.get(k)!=ident[k] for k in ("entryId","mediaSHA256","mediaFormat","compilationSlot")):
                raise ValueError(f"{slug}: current identity changed")
            if slug in pins and any(row.get(k)!=v for k,v in pins[slug].items()):
                raise ValueError(f"{slug}: exact source pin or review requirement changed")
            if label=="android-exception" and row!=evidence["androidException"]["source"]:
                raise ValueError("Android exception source changed")
            if label=="pilots":
                pilot=batch.pilot.PILOTS[slug]
                actual={a["role"]:(a["url"],a["sha256"],a["dimensions"]) for a in row["sourceAssets"]}
                expected={role:("https://images.launchbox-app.com/"+item[0],item[1],list(item[2])) for role,item in pilot["sources"].items()}
                if actual!=expected or row.get("sourceOrigin")!="launchbox" or row["launchboxDatabaseId"]!=pilot["databaseId"]:
                    raise ValueError(f"{slug}: pilot source changed")
            if row.get("sourceOrigin") not in ("launchbox","ccg-existing-artwork-owner-authorised-exception"):
                raise ValueError("unexpected source")
            if row.get("ownerVisualApproval",False) is not False or row.get("runtimeApproved",False) is not False:
                raise ValueError("candidate is already approved")
            verify_art(directory,row,digests[slug])
            identity=(ident["entryId"],ident["compilationSlot"])
            if identity in seen:
                raise ValueError("duplicate media identity")
            seen.add(identity)
            result.append(dict(slug=slug,entryId=ident["entryId"],sha256=ident["mediaSHA256"],
                               mediaFormat=ident["mediaFormat"],artworkSHA256=row["candidateSHA256"],
                               artworkBytes=row["bytes"],compilationSlot=ident["compilationSlot"],
                               catalogueTitle=ident["title"],approved=False,runtimeApproved=False,
                               requiresEditionReview=row.get("requiresEditionReview",False),
                               requiresIllustrationReview=row.get("requiresIllustrationReview",False),
                               sourceGroup=label))
    if len(result)!=448 or {r["slug"] for r in result}!=set(digests):
        raise ValueError("rehearsal scope changed")
    out.mkdir()
    data=dict(version=1,purpose="unapproved-desktop-runtime-rehearsal",desktopOnly=True,
              productionApproved=False,entryCount=len(result),sourceRegistrySHA256=registry_sha,
              blockedSlugs=sorted(EXCLUDED),entries=sorted(result,key=lambda r:r["slug"]))
    # Deliberately not a serving path or an importable approved manifest.
    (out/"runtime-rehearsal-report.json").write_text(json.dumps(data,indent=2)+"\n")
    print(f"Verified exact reviewed artwork, route identity, and safe staging: {len(result)} cabinets")

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--root",type=Path,default=HERE)
    for k in ("batch","pilots","android","output"):
        p.add_argument("--"+k,type=Path,required=True)
    a=p.parse_args()
    root,out=a.root.resolve(),a.output.resolve()
    if root==out or root in out.parents or out.exists() or any(out==x.resolve() or x.resolve() in out.parents or out in x.resolve().parents for x in (a.batch,a.pilots,a.android)):
        p.error("new independent off-checkout output required")
    build(root,a.batch,a.pilots,a.android,out)

if __name__=="__main__":
    main()
