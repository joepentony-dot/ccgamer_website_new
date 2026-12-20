#!/usr/bin/env python3
"""Preload approved artwork only; no runtime, scoring, activation or deployment."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
PLAN="docs/desktop-immersive-preloads/plan.json"
LEDGER="docs/desktop-immersive-compact-review-ledger.json"
ASSETS="resources/images/emulator-cabinets"
NO_ACTIVATION="emulator/c64/desktop-cabinets.json"
SAFE=re.compile(r"^[a-z0-9][a-z0-9-]{0,100}$")
EXCLUDED={"face-off","crossfire","dropzone","aztec-challenge","paradroid"}
LIMIT=12*1024*1024
STEPS=(
    "Stage public website only",
    "Build and validate canonical game, retro, genre and sitemap SEO",
    "Canonicalize first-paint public header shell",
    "Fail closed on C64 emulator links and game-page SEO parity",
    "Verify staged public features",
    "Guarantee GoatCounter on every staged HTML page",
    "Check published-site size",
)
SHARED={
    PLAN,LEDGER,
    "scripts/verify-desktop-immersive-preload.py",
    ".github/workflows/desktop-immersive-artwork-preload.yml",
}

def require(condition,message):
    if not condition: raise ValueError(message)

def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()

def read(file):
    return json.loads(file.read_text())

def verify(root, base=None):
    root=root.resolve()
    require(not (root/NO_ACTIVATION).exists(),"preload-only qualification must not contain a serving manifest")
    plan=read(root/PLAN)
    require(plan["purpose"]=="sequential-inert-desktop-cabinet-preloads" and plan["activationPR"]==3338 and plan["activationAllowed"] is False and plan["ownerApprovedCompactArtwork"] is True,"invalid preload scope")
    require(plan["maxChangedImageBytes"]==LIMIT,"existing 12 MiB budget changed")
    require(plan["sourceHead"]=="39f3ca1ffffaaef738c0c027af9e721d0b5b67b7","approved source head changed")
    require(plan["sourceReviewLedgerSHA256"]==digest(root/LEDGER),"approved review ledger changed")
    ledger=read(root/LEDGER)
    require(ledger["productionApproved"] is False and ledger["compactVisualApproval"] is False,"historic source must remain review-only")
    approved={r["slug"]:r for r in ledger["manifest"]["entries"]}
    require(len(approved)==448 and not set(approved)&EXCLUDED,"approved scope changed")
    require(all(r["approved"] is False for r in approved.values()),"review status changed")
    require(len(plan["batches"])==3,"expected three sequential batches")
    all_slugs=[]
    loaded={}
    loaded_batches=[]
    receipts=set()
    for i,batch in enumerate(plan["batches"],1):
        num=f"{i:02d}"
        slugs=batch["slugs"]
        require(batch["batch"]==num and slugs==sorted(slugs),"batch order changed")
        require(slugs and batch["count"]==len(slugs) and batch["first"]==slugs[0] and batch["last"]==slugs[-1],"batch scope differs")
        expect=[dict(slug=s,sha256=approved[s]["artworkSHA256"],bytes=approved[s]["artworkBytes"]) for s in slugs]
        total=sum(r["bytes"] for r in expect)
        require(0<total==batch["bytes"]<LIMIT,"batch exceeds existing image limit")
        all_slugs+=slugs
        relative=f"docs/desktop-immersive-preloads/batch-{num}.json"
        receipt=root/relative
        if not receipt.exists():continue
        require(digest(receipt)==batch["receiptSHA256"],"batch receipt changed")
        require(read(receipt)==dict(version=1,batch=num,activationAllowed=False,entries=expect),"receipt differs from approved artwork")
        receipts.add(relative)
        loaded_batches.append(num)
        for r in expect:
            require(SAFE.fullmatch(r["slug"]) and r["slug"] not in loaded,"duplicate or unsafe artwork slug")
            loaded[r["slug"]]=r
    require(sorted(all_slugs)==sorted(approved) and len(all_slugs)==448,"batch partition not exact")
    require(sum(b["bytes"] for b in plan["batches"])==plan["totalBytes"]==ledger["compactBytes"]==29_497_668,"total approved bytes changed")
    require(loaded,"no batch receipts present")
    assets=root/ASSETS
    require(assets.resolve()==assets,"invalid artwork root")
    actual={str(p.relative_to(assets)) for p in assets.rglob("*") if p.is_file() or p.is_symlink()}
    require(actual=={f"{s}/overlay.webp" for s in loaded},"missing or unexpected preloaded assets")
    for slug,r in loaded.items():
        file=assets/slug/"overlay.webp"
        require(file.resolve()==file and file.is_file() and file.stat().st_size==r["bytes"] and digest(file)==r["sha256"],f"{slug}: serving bytes differ")
        with Image.open(file) as image:
            require(image.format=="WEBP" and image.size==(1600,900) and getattr(image,"n_frames",1)==1,f"{slug}: wrong image geometry")
            require(image.convert("RGBA").crop((384,138,1216,762)).getextrema()==((0,0),(0,0),(0,0),(255,255)),f"{slug}: opaque aperture changed")
    if base:
        # Fresh-main alignment is mandatory; never infer changes from a stale merge base.
        subprocess.run(["git","merge-base","--is-ancestor",base,"HEAD"],cwd=root,check=True)
        changes=subprocess.check_output(["git","diff","--name-status","--no-renames",base,"HEAD"],cwd=root,text=True).splitlines()
        parsed=[line.split("\t") for line in changes]
        require(all(len(pair)==2 and pair[0]=="A" for pair in parsed),"preload PR must only add new files")
        paths={pair[1] for pair in parsed}
        new_receipts=receipts&paths
        require(len(new_receipts)==1,"exactly one independently qualified artwork receipt per PR")
        batch=read(root/next(iter(new_receipts)))
        number=int(batch["batch"])
        require(loaded_batches==[f"{i:02d}" for i in range(1,number+1)],"previous artwork batches must be merged before qualification")
        for prior in range(1,number):
            prior_receipt=f"docs/desktop-immersive-preloads/batch-{prior:02d}.json"
            subprocess.run(["git","cat-file","-e",f"{base}:{prior_receipt}"],cwd=root,check=True)
        expected_assets={f"{ASSETS}/{r['slug']}/overlay.webp" for r in batch["entries"]}
        require(expected_assets<=paths and paths<=expected_assets|new_receipts|SHARED,"unexpected PR changes outside current preload")
        require(sum(r["bytes"] for r in batch["entries"])<LIMIT,"changed raster budget exceeded")
        print(f"PR adds only batch {batch['batch']}: {len(expected_assets)} artwork files; no activation or runtime changes.")
    print(f"Verified {len(loaded)} exact inert images across receipts {','.join(loaded_batches)}; no serving manifest.")
    return loaded

def stage(root,loaded):
    # Reuse the real production staging commands, excluding actions and
    # deployment, in a disposable runner with read-only repository permission.
    import yaml
    require(os.environ.get("GITHUB_ACTIONS")=="true" and Path(os.environ.get("GITHUB_WORKSPACE","/")).resolve()==root,"disposable GitHub checkout required")
    staged=root/"_site"
    require(not staged.exists() and not staged.is_symlink(),"existing disposable staging path")
    workflow=yaml.safe_load((root/".github/workflows/deploy-github-pages-omega-stable.yml").read_text())
    candidates=[j["steps"] for j in workflow["jobs"].values() if "steps" in j and any(s.get("name")==STEPS[0] for s in j["steps"])]
    require(len(candidates)==1,"production staging job changed")
    steps=candidates[0]
    begin=next(i for i,s in enumerate(steps) if s.get("name")==STEPS[0])
    end=next(i for i,s in enumerate(steps) if s.get("name")==STEPS[-1])
    selected=steps[begin:end+1]
    require(tuple(s.get("name") for s in selected)==STEPS,"production staging sequence changed")
    for step in selected:
        require("run" in step and not set(step)-{"name","run","shell"} and step.get("shell","bash")=="bash","unexpected staging step configuration")
    try:
        for step in selected:
            print(f"Rehearsing: {step['name']}",flush=True)
            subprocess.run(["bash","-euo","pipefail","-c",step["run"]],cwd=root,check=True)
        require(not (staged/NO_ACTIVATION).exists(),"staged files would activate artwork")
        for slug,row in loaded.items():
            require(digest(staged/ASSETS/slug/"overlay.webp")==row["sha256"],f"{slug}: staged bytes differ")
        total=int(subprocess.check_output(["du","-sb",str(staged)],text=True).split()[0])
        require(total<1_000_000_000,"existing Pages size limit exceeded")
        print(f"Actual staged public website: {total:,} bytes. All {len(loaded)} preloaded images exact. No activation/deployment.")
    finally:
        if staged.exists():shutil.rmtree(staged)
    subprocess.run(["git","diff","--exit-code"],cwd=root,check=True)

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--root",type=Path,default=ROOT)
    p.add_argument("--base")
    p.add_argument("--stage",action="store_true")
    a=p.parse_args()
    root=a.root.resolve()
    loaded=verify(root,a.base)
    if a.stage:
        require(a.base,"base required for staging")
        stage(root,loaded)
