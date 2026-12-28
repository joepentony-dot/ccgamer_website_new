#!/usr/bin/env python3
"""Build a FaceOff! art-only preview. Never emits a runtime candidate."""
import argparse
import importlib.util
import json
from pathlib import Path

spec=importlib.util.spec_from_file_location("batch",Path(__file__).with_name("build-desktop-immersive-batch.py"))
batch=importlib.util.module_from_spec(spec)
spec.loader.exec_module(batch)
PIN=Path(__file__).resolve().parents[1]/"docs/desktop-immersive-face-off-artwork-hold.json"
SLUG="face-off"
WRONG_MEDIA="a54a6afa12e97b409d144b7b7818336b22ba82debfb2fb7d170bf5686fabc834"

def load_pin():
    p=json.loads(PIN.read_text())
    if (p["slug"],p["databaseId"],p["recordTitle"],p["platform"],p["livePageURL"],p["recordPurpose"]) != (
            SLUG,"150120","FaceOff!","Commodore 64","https://gamesdb.launchbox-app.com/games/images/100120-faceoff","artwork-review-only"):
        raise ValueError("wrong FaceOff! source record")
    if p["desktopOnly"] is not True or any(p[k] is not False for k in ("productionApproved","ownerVisualApproval","mediaBindingApproved")):
        raise ValueError("FaceOff! artwork must stay unbound")
    if p["expectedWrongMediaSHA256"]!=WRONG_MEDIA or p["blockedEntryId"]!="archive-02972":
        raise ValueError("wrong blocked media identity")
    if len(p["assets"])!=2 or {a["role"] for a in p["assets"]}!={"art","logo"}:
        raise ValueError("wrong FaceOff! artwork roles")
    batch.validate_recovered(dict(slug=SLUG,databaseId=p["databaseId"],recordTitle=p["recordTitle"],sourceAssets=p["assets"]),p,p["archivedAssets"])
    if any(a["crc32"]!=a["archiveCRC32"] for a in p["assets"]):
        raise ValueError("review-only FaceOff! assets must match the archived CRCs")
    return p

def verify_unbound(root):
    matches=batch.current_identities(root)
    row=matches.get(SLUG)
    if not row or row["mediaSHA256"]!=WRONG_MEDIA or row["entryId"]!="archive-02972" or row["mediaFormat"]!="prg":
        raise ValueError("FaceOff! media changed; requalify separately before runtime binding")

def stage(p,source):
    # Only two exact published LaunchBox paths, no game media or other sources.
    source.mkdir()
    folder=source/SLUG
    folder.mkdir()
    for a in p["assets"]:
        f=batch.asset_path(source,SLUG,a)
        with f.open("xb") as stream:
            stream.write(batch.identity.fetch_launchbox_image("https://images.launchbox-app.com/"+a["filename"]))
        batch.verify_asset(f,a)

def build(root,source,out):
    p=load_pin()
    verify_unbound(root)
    paths={a["role"]:batch.verify_asset(batch.asset_path(source,SLUG,a),a) for a in p["assets"]}
    art=next(a for a in p["assets"] if a["role"]=="art")
    batch.validate_composition(p["composition"],art)
    out.mkdir()
    target=out/"review"/SLUG/"cabinet-preview.webp"
    batch.pilot.cabinet(dict(art1=paths["art"],logo=paths["logo"]),p["composition"],target)
    from PIL import Image
    with Image.open(target) as image:
        if image.size!=(1600,900) or image.convert("RGB").crop(batch.pilot.APERTURE).getextrema()!=((0,0),(0,0),(0,0)):
            raise ValueError("invalid preview dimensions or non-black aperture")
    # Deliberately not candidate-report.json, images/slug/overlay.webp,
    # status=candidate-not-approved, or a mediaSHA256 binding.
    report=dict(version=1,slug=SLUG,desktopOnly=True,productionApproved=False,mediaBindingApproved=False,
                status="artwork-review-only-unbound",sourceRecord=p["sourceRecord"],sourceAssets=p["assets"],
                preview=target.relative_to(out).as_posix(),previewSHA256=batch.identity.digest(target),bytes=target.stat().st_size,
                size=[1600,900],aperture=list(batch.pilot.APERTURE),blockedEntryId=p["blockedEntryId"],
                wrongMediaSHA256=WRONG_MEDIA)
    (out/"artwork-hold-report.json").write_text(json.dumps(report,indent=2)+"\n")
    print("FaceOff! unbound artwork preview rendered:",report["previewSHA256"])
    return report

def main():
    a=argparse.ArgumentParser()
    a.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    a.add_argument("--source",type=Path,required=True)
    a.add_argument("--output",type=Path,required=True)
    a.add_argument("--fetch",action="store_true")
    args=a.parse_args()
    root,source,out=(x.resolve() for x in (args.root,args.source,args.output))
    if root==out or root in out.parents or out.exists() or root==source or root in source.parents or out==source or source in out.parents or out in source.parents:
        a.error("new independent off-checkout output and staging required")
    if args.fetch:
        stage(load_pin(),source)
    build(root,source,out)
if __name__=="__main__":
    main()
