#!/usr/bin/env python3
"""One owner-authorised non-LaunchBox review candidate; never activate it.

The exact CCG catalogue artwork, corroborated with the running C64 game, is
used only for Android Nim. No other title can enter this exception path.
"""
import argparse
import importlib.util
import json
import tempfile
from pathlib import Path
from PIL import Image,ImageEnhance

spec=importlib.util.spec_from_file_location("batch",Path(__file__).with_name("build-desktop-immersive-batch.py"))
batch=importlib.util.module_from_spec(spec);spec.loader.exec_module(batch)
SLUG="android-nim"
SOURCE="resources/images/thumbnails/all/android_nim_new.png"
SHA="390abc8c85e17b5b9cc2606f4baf6af476d4dc83ee7a07d23247280caa9571e3"
MEDIA="ac5f5936c94e5584ad735bfa91fc7bacdbd5abb54c87ff3c4475a33a6dedff22"
TITLE_CROPS=((56,42,352,115),(146,114,275,184))
DESIGN={"left":("art1",(0,0,65,215)),"right":("art1",(360,0,422,215)),
        "accent":(231,241,143),"metal":(43,60,27),"batch":True}
def build(root,out):
    matches=batch.current_identities(root)
    row=matches.get(SLUG)
    if len(matches)!=449 or not row or row["mediaSHA256"]!=MEDIA:raise ValueError("Android Nim media changed")
    source=root/SOURCE
    if source.resolve()!=source or source.is_symlink() or not source.is_file() or batch.identity.digest(source)!=SHA:raise ValueError("Android Nim exact CCG artwork changed")
    with Image.open(source) as image:
        if image.size!=(460,215) or image.format!="PNG":raise ValueError("wrong artwork dimensions")
        image.verify()
    out.mkdir()
    target=out/"images"/SLUG/"overlay.webp"
    # Rearrange the two already-existing title words into a horizontal
    # marquee. No invented logo, nameplate or alternate game's cover.
    with tempfile.TemporaryDirectory(prefix="ccg-android-title-") as tmp:
        with Image.open(source) as original:
            words=[original.convert("RGB").crop(box) for box in TITLE_CROPS]
        title=Image.new("RGB",(sum(w.width for w in words)+9,max(w.height for w in words)),(170,176,84))
        title.paste(words[0],(0,0));title.paste(words[1],(words[0].width+9,0))
        title=ImageEnhance.Contrast(title).enhance(1.2)
        logo=Path(tmp)/"title.png";title.save(logo)
        batch.pilot.cabinet({"art1":source,"logo":logo},dict(DESIGN,logoCrop=(0,0,title.width,title.height)),target)
    record=dict(row,status="candidate-not-approved",sourceOrigin="ccg-existing-artwork-owner-authorised-exception",
                sourcePermission="Owner expressly authorised a verified non-LaunchBox source for Android Nim only on 2026-12-20.",
                sourceRecord="https://www.lemon64.com/game/android-nim-argus",
                sourceAssets=[{"role":"art-and-title","path":SOURCE,"sha256":SHA,"dimensions":[460,215],"type":"existing CCG catalogue artwork; native C64 robot imagery corroborated"}],
                composition=dict(DESIGN,titleCrops=TITLE_CROPS),ownerVisualApproval=False,requiresIllustrationReview=True,
                candidate=target.relative_to(out).as_posix(),candidateSHA256=batch.identity.digest(target),bytes=target.stat().st_size)
    report={"version":1,"design":batch.DESIGN,"desktopOnly":True,"productionApproved":False,"auditOnly":False,
            "size":[1600,900],"aperture":list(batch.pilot.APERTURE),"scopeCount":449,"entries":[record],"failures":[]}
    (out/"candidate-report.json").write_text(json.dumps(report,indent=2)+"\n")
    print("Android Nim owner-authorised exception rendered")
def main():
    p=argparse.ArgumentParser();p.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument("--output",type=Path,required=True);a=p.parse_args()
    root,out=a.root.resolve(),a.output.resolve()
    if root==out or root in out.parents or out.exists():p.error("new off-checkout output required")
    build(root,out)
if __name__=="__main__":main()
