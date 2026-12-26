#!/usr/bin/env python3
"""Qualify the exact owner-approved serving bytes, not regenerated artwork.

Release permission is deliberately distinct from owner visual acceptance. This
does not publish anything. A fresh-main size check, hosted browser coverage,
independent review and normal production gates remain required.
"""
import argparse
import hashlib
import json
import re
import shutil
from pathlib import Path
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
SAFE=re.compile(r"^[a-z0-9][a-z0-9-]{0,100}$")
SHA=re.compile(r"^[0-9a-f]{64}$")
EXCLUDED={"face-off","crossfire","dropzone","aztec-challenge","paradroid"}

def require(value,message):
    if not value: raise ValueError(message)

def load(path):
    return json.loads(path.read_text())

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def verify(root=ROOT, browser_output=None):
    root=root.resolve()
    ledger_path=root/"docs/desktop-immersive-compact-review-ledger.json"
    ledger=load(ledger_path)
    approval=load(root/"docs/desktop-immersive-serving-approval.json")
    manifest_path=root/"emulator/c64/desktop-cabinets.json"
    manifest=load(manifest_path)
    require(approval["ownerApprovedCompactCopies"] is True and approval["desktopOnly"] is True,"owner approval missing")
    require(approval["productionMergeApproved"] is False and approval["productionDeployed"] is False,"qualification is not merge/deployment")
    require(approval["reviewLedgerSHA256"]==digest(ledger_path),"review ledger changed")
    require(approval["servingManifestSHA256"]==digest(manifest_path),"serving manifest changed")
    require(ledger["productionApproved"] is False and ledger["compactVisualApproval"] is False,"historical ledger must remain review-only")
    original=ledger["manifest"]["entries"]
    require(len(original)==448 and approval["scope"]==448,"reviewed scope changed")
    expected=[]
    for row in original:
        require(row["approved"] is False,"historical manifest changed")
        copy=dict(row,approved=True)
        if "compilationSlot" in row:
            require(row["runtimeApproved"] is False,"original slot approved prematurely")
            copy["runtimeApproved"]=True
        expected.append(copy)
    require(manifest==dict(version=1,entries=expected),"manifest differs from exact approved compact rows")
    slugs={r["slug"] for r in expected}
    require(len(slugs)==448 and not slugs&EXCLUDED,"excluded/duplicate slug")
    require(len({(r["entryId"],r.get("compilationSlot")) for r in expected})==448,"duplicate runtime identity")
    assets=root/"resources/images/emulator-cabinets"
    require(assets.resolve()==assets,"asset root is a symlink")
    present={str(p.relative_to(assets)) for p in assets.rglob("*") if p.is_file() or p.is_symlink()}
    require(present=={f"{slug}/overlay.webp" for slug in slugs},"unexpected/missing serving file")
    rows=[]
    for row in expected:
        slug=row["slug"]
        require(SAFE.fullmatch(slug) and SAFE.fullmatch(row["entryId"]) and SHA.fullmatch(row["sha256"]) and SHA.fullmatch(row["artworkSHA256"]),"invalid serving identity")
        p=assets/slug/"overlay.webp"
        require(p.resolve()==p and p.is_file(),"invalid serving path")
        size=p.stat().st_size
        require(0<size<=128*1024 and size==row["artworkBytes"] and digest(p)==row["artworkSHA256"],f"{slug}: exact serving bytes changed")
        with Image.open(p) as im:
            require(im.format=="WEBP" and im.size==(1600,900) and getattr(im,"n_frames",1)==1,f"{slug}: image format changed")
            require(im.convert("RGBA").crop((384,138,1216,762)).getextrema()==((0,0),(0,0),(0,0),(255,255)),f"{slug}: opening changed")
        rows.append(dict(slug=slug,status="candidate-not-approved",candidate=f"images/{slug}/overlay.webp",
                         candidateSHA256=row["artworkSHA256"],bytes=size,approved=False,runtimeApproved=False))
    total=sum(r["bytes"] for r in rows)
    require(total==ledger["compactBytes"]==approval["compactBytes"]==29_497_668 and total<=29_500_000,"compact budget changed")
    # Prepare a temporary, unapproved browser qualification report only. All
    # bytes come from their real checked-in serving paths, not a re-render.
    if browser_output:
        out=browser_output.resolve()
        require(out!=root and root not in out.parents and not out.exists(),"new off-checkout browser report required")
        out.mkdir()
        for r in rows:
            target=out/r["candidate"]
            target.parent.mkdir(parents=True)
            shutil.copyfile(assets/r["slug"]/"overlay.webp",target)
        report=dict(version=1,purpose="compact-serving-copy-review-only",desktopOnly=True,auditOnly=False,
                    productionApproved=False,ownerVisualApproval=False,sourceDesignsApproved=True,
                    design="immersive-arcade-bezel-v1",scopeCount=449,entryCount=448,size=[1600,900],
                    aperture=[384,138,1216,762],excluded=["face-off"],compactBytes=total,
                    perArtworkLimit=128*1024,failures=[],entries=rows)
        (out/"candidate-report.json").write_text(json.dumps(report,indent=2)+"\n")
    print(f"Verified all {len(rows)} exact owner-approved serving images, manifest, opaque 4:3 apertures: {total:,} bytes")

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--root",type=Path,default=ROOT)
    parser.add_argument("--browser-output",type=Path)
    args=parser.parse_args()
    verify(args.root,args.browser_output)
