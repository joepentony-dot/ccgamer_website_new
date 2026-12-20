#!/usr/bin/env python3
"""Render review-only full-bleed C64 arcade bezels, not catalogue cards.

Source selection and composition are explicitly reviewed per title. No
production image, manifest, runtime flag or Arena cabinet is written.
"""
import argparse
import importlib.util
import json
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps

spec = importlib.util.spec_from_file_location("catalogue_identity", Path(__file__).with_name("build-desktop-game-overlays.py"))
identity = importlib.util.module_from_spec(spec)
spec.loader.exec_module(identity)

W, H = 1600, 900
APERTURE = (384, 138, 1216, 762)
DESIGN = "immersive-arcade-bezel-v1"
# The website record identifier and official metadata DatabaseID are distinct.
# Assets were checked against both the C64 page and Metadata.xml GameImage rows.
PILOTS = {
    "1942": {
        "record": "6144-1942", "databaseId": 6434,
        "sources": {
            "art1": ("0476e45e-c443-49d6-8799-393bb2fef9b3.jpg", "52f27a00b2db00e7ae53db1bd84012f3e597ac0a152ba5d1c69466e4d286239d", (1920,1080)),
            "art2": ("1db043b2-fa41-47a1-872a-cca372ac0c8b.jpg", "50ee9d2bd0935dc4fe616ac97508cd5cef17fad31472b1a6b70cc5fe83133c17", (1920,1080)),
            "logo": ("5bbdd452-fd88-4988-a977-98dfd45efbfc.png", "cd790951a307990dcdeb9473e0a5d30b65361549f71373a5d92edd37fab340f9", (1600,740)),
        },
        # Distinct aircraft in the left and right panes, no flipped artwork.
        "left": ("art1",(360,0,1130,1080)), "right": ("art2",(1110,0,1920,1080)),
        "accent": (246,184,86), "metal": (31,51,69),
    },
    "turrican": {
        "record": "6136-turrican", "databaseId": 6423,
        "sources": {
            "art1": ("2f20c896-781a-4b1d-bfee-6acbae8ad934.jpg", "b6d1d3a2c39b1fb23b18008a5982f34e693d3e32472bf69240f6495696898b57", (1920,1080)),
            "art2": ("5b74dc72-2fbc-461d-a461-497e5ed79337.jpg", "45ba3ab2d2c4a36d57d4c0d4a4c7c985ef84b061b70d7ca5cdadcf899ac8ef51", (1920,1080)),
            "logo": ("db02c094-a7f4-4009-abf9-c1f2d68bb224.png", "eba5c8d11810ac39d2e398652d57b4f0fba40a22686e6088551802dd11b857cf", (1599,370)),
        },
        "left": ("art2",(420,0,1130,1080)), "right": ("art1",(765,0,1535,1080)),
        "accent": (87,204,255), "metal": (29,38,70),
    },
    "turrican-2-the-final-fight": {
        "record": "6260-turrican-ii-the-final-fight", "databaseId": 6552,
        "sources": {
            "art1": ("405e71b9-35cf-4432-9a60-941b26da228b.jpg", "2bd4231e851d3c8f96fc9b6a3e605aa7921a9d60866317689787d304ba6a3136", (1920,1080)),
            "logo": ("baa110d6-eeb1-45e5-9433-fabffd62854b.png", "33f2c1b99895001ab21be0a3d6376742b14d6725891551af5086a3a28ab6e39e", (1200,356)),
        },
        "left": ("art1",(460,0,1210,1080)), "right": ("art1",(1220,0,1920,1080)),
        "accent": (255,133,58), "metal": (38,31,68),
    },
}

def source_path(directory, slug, role, spec):
    name, sha, size = spec
    path = directory / slug / (role+Path(name).suffix)
    if path.resolve()!=path or directory not in path.parents:
        raise ValueError("source path escaped intake")
    url = "https://images.launchbox-app.com/"+name
    fmt = "PNG" if name.endswith(".png") else "JPEG"
    identity.verify_launchbox_image(path,(url,fmt,size),sha)
    return path

def stage(directory):
    directory.mkdir()
    for slug, row in PILOTS.items():
        target = directory / slug
        target.mkdir()
        for role, spec in row["sources"].items():
            name = spec[0]
            with (target / (role+Path(name).suffix)).open("xb") as f:
                f.write(identity.fetch_launchbox_image("https://images.launchbox-app.com/"+name))
            source_path(directory,slug,role,spec)

def cabinet(sources, design, destination):
    art = {}
    for role,path in sources.items():
        with Image.open(path) as source:
            art[role] = source.convert("RGBA" if role=="logo" else "RGB")
    accent, metal = tuple(design["accent"]), tuple(design["metal"])
    # Full scene under the frame. Game artwork is composited into the bezel,
    # not printed onto a rectangular card. Crop coordinates are title-specific.
    bg = ImageOps.fit(art["art1"],(W,H))
    bg = ImageEnhance.Brightness(bg).enhance(.38)
    for role, box, x in [( *design["left"], 0),(*design["right"],1216)]:
        region=art[role].crop(box)
        pane = ImageOps.fit(region,(384,790),centering=(.5,.5))
        if design.get("fitPrimary") and x==0:
            # Fit an intact central subject (e.g. a character on a black
            # background) into the left bezel instead of hiding it behind
            # the live picture. Extend the source's own edge colour.
            backdrop=tuple(design["backgroundColor"])
            pane=ImageEnhance.Brightness(ImageOps.fit(region,(384,790)).filter(ImageFilter.GaussianBlur(22))).enhance(.58) if design.get("fitBackdrop")=="source-blur" else Image.new("RGB",(384,790),backdrop)
            feature=ImageOps.contain(region,(374,740),Image.Resampling.LANCZOS)
            px,py=(384-feature.width)//2,(790-feature.height)//2
            soft=Image.new("L",feature.size,255)
            # Feather only a narrow boundary; preserve the central subject.
            edge=ImageDraw.Draw(soft)
            for i in range(8):
                edge.rectangle((i,i,feature.width-1-i,feature.height-1-i),outline=32+i*27)
            pane.paste(feature,(px,py),soft)
        pane = ImageEnhance.Contrast(pane).enhance(1.06)
        mask = Image.new("L",pane.size)
        # Feather only the horizontal joins with the encompassing scene.
        mask.putdata([min(255, y*9, (789-y)*9) for y in range(790) for _ in range(384)])
        bg.paste(pane,(x,55),mask)
    shell = Image.new("RGB",(W,H),(4,5,10))
    silhouette = [(14,214),(67,149),(67,96),(162,96),(210,51),(390,51),(447,14),
                  (1153,14),(1210,51),(1390,51),(1438,96),(1533,96),(1533,149),
                  (1586,214),(1586,765),(1524,860),(1400,886),(200,886),(76,860),(14,765)]
    mask = Image.new("L",(W,H)); ImageDraw.Draw(mask).polygon(silhouette,fill=255)
    shell.paste(bg,(0,0),mask)
    d = ImageDraw.Draw(shell)
    # Original custom chassis: dark steel edge, bright bevel and recessed accent.
    d.line(silhouette+[silhouette[0]],fill=(8,11,18),width=19,joint="curve")
    d.line(silhouette+[silhouette[0]],fill=(89,112,135),width=7,joint="curve")
    d.line(silhouette+[silhouette[0]],fill=(189,196,206),width=2,joint="curve")
    # Sculpted marquee takes its colour from the title, no decorative copy.
    marquee=[(182,114),(232,67),(401,67),(459,27),(1141,27),(1199,67),(1368,67),(1418,114),
             (1229,132),(371,132)]
    d.polygon(marquee,fill=metal)
    d.line(marquee+[marquee[0]],fill=(6,10,17),width=10,joint="curve")
    d.line(marquee+[marquee[0]],fill=(156,171,185),width=4,joint="curve")
    d.line([(240,75),(408,75),(465,36),(1135,36),(1192,75),(1360,75)],fill=accent,width=3)
    logo=art["logo"]
    if "logoCrop" in design:
        logo=logo.crop(tuple(design["logoCrop"]))
        if design.get("logoRotate"):logo=logo.rotate(design["logoRotate"],expand=True)
        # Keep actual original letterforms: only feather the outside edge of
        # the precisely recorded packaging title crop.
        alpha=Image.new("L",logo.size,255); edge=ImageDraw.Draw(alpha)
        for i in range(min(7,max(1,min(logo.size)//8))):
            edge.rectangle((i,i,logo.width-1-i,logo.height-1-i),outline=min(255,35+i*32))
        logo.putalpha(alpha)
    bbox=logo.getchannel("A").getbbox()
    if not bbox:
        raise ValueError("empty clear logo")
    logo=logo.crop(bbox)
    # Small authentic logos may be enlarged, while keeping the marquee
    # clear of the native display. A narrow contrasting glow aids dark logos.
    scale=min(680/logo.width,100/logo.height,3.0)
    logo=logo.resize((max(1,round(logo.width*scale)),max(1,round(logo.height*scale))),Image.Resampling.LANCZOS)
    shadow = Image.new("RGBA",shell.size)
    logo_pos=((W-logo.width)//2, (154-logo.height)//2)
    shadow.paste((0,0,0,220),(logo_pos[0]+2,logo_pos[1]+5,logo_pos[0]+2+logo.width,logo_pos[1]+5+logo.height),logo.getchannel("A"))
    shell=Image.alpha_composite(shell.convert("RGBA"),shadow.filter(ImageFilter.GaussianBlur(5)))
    light=Image.new("RGBA",shell.size)
    light.paste((*accent,140),(logo_pos[0],logo_pos[1],logo_pos[0]+logo.width,logo_pos[1]+logo.height),logo.getchannel("A"))
    shell=Image.alpha_composite(shell,light.filter(ImageFilter.GaussianBlur(3)))
    shell.alpha_composite(logo,logo_pos)
    d=ImageDraw.Draw(shell)
    # Main display bezel: exact four-by-three safe rectangle.
    for n,col,wd in [(25,(7,10,17),7),(19,(43,57,75),8),(14,(122,139,156),5),
                     (9,(196,206,218),3),(6,accent,3),(3,(20,26,35),3)]:
        d.rounded_rectangle((384-n,138-n,1215+n,761+n),radius=max(3,n),outline=col,width=wd)
    # Top/bottom corner lights, steel details and a restrained lower sill.
    for x in (75,1416):
        for y in (101,828):
            for off in (0,12,24):
                d.line([(x,y+off),(x+109,y+off)],fill=(12,19,28),width=9)
                d.line([(x+3,y+off),(x+106,y+off)],fill=accent,width=3)
    sill=[(218,839),(380,796),(1220,796),(1382,839),(1347,872),(253,872)]
    d.polygon(sill,fill=metal)
    d.line(sill+[sill[0]],fill=(137,157,174),width=4,joint="curve")
    for x in range(400,1201,40):
        d.line([(x,813),(x-13,853)],fill=(11,21,32),width=5)
    d.line([(388,807),(1212,807)],fill=accent,width=2)
    for x,y in [(240,87),(1360,87),(205,840),(1395,840),(382,789),(1218,789),(445,41),(1155,41)]:
        d.ellipse((x-6,y-6,x+6,y+6),fill=(11,17,26),outline=(190,200,211),width=2)
        d.line([(x-3,y),(x+3,y)],fill=(100,121,138),width=1)
    d.rectangle((384,138,1215,761),fill=(0,0,0))
    destination.parent.mkdir(parents=True)
    # The batch path uses a faster lossless encoder. If a highly detailed
    # illustration exceeds the runtime budget, reduce colour precision without
    # altering the native aperture or falling back to another game's art.
    result=shell.convert("RGB")
    method=3 if design.get("batch") else 6
    result.save(destination,"WEBP",lossless=True,method=method)
    if design.get("batch") and destination.stat().st_size>1024*1024:
        for step in (4,8,16):
            table=[min(255,((v+step//2)//step)*step) for v in range(256)]
            result.point(table*3).save(destination,"WEBP",lossless=True,method=4)
            if destination.stat().st_size<=1024*1024:
                break
    with Image.open(destination) as im:
        if im.size!=(W,H) or im.convert("RGB").crop(APERTURE).getextrema()!=((0,0),(0,0),(0,0)):
            raise ValueError("unsafe aperture")
    if destination.stat().st_size>1024*1024:
        raise ValueError("candidate exceeds existing runtime artwork size budget")

def build(root, source, output):
    with tempfile.TemporaryDirectory(prefix="ccg-immersive-identity-") as scratch:
        identity.build(root,Path(scratch),None,set(PILOTS),audit_only=True)
        eligible=json.loads((Path(scratch)/"candidate-report.json").read_text())["entries"]
    path=output/"candidate-report.json"
    if {r["slug"] for r in eligible}!=set(PILOTS) or any(r["status"]!="candidate-ready" for r in eligible):
        raise ValueError("current emulator identity unresolved")
    rows=[]
    for legacy in eligible:
        slug=legacy["slug"]
        if slug in identity.ARENA:
            raise ValueError("protected Arena title")
        design=PILOTS[slug]
        sources={role:source_path(source,slug,role,spec) for role,spec in design["sources"].items()}
        destination=output/"images"/slug/"overlay.webp"
        cabinet(sources,design,destination)
        row={k:v for k,v in legacy.items() if k not in ("source","sourceSHA256","artworkMatch","previewSource","previewSHA256","status")}
        row.update(status="candidate-not-approved",design=DESIGN,
                   sourceOrigin="launchbox",artworkMatch="verified-c64-record",
                   sourceRecord="https://gamesdb.launchbox-app.com/games/images/"+design["record"],
                   launchboxDatabaseId=design["databaseId"],sourcePermission=identity.OWNER_PERMISSION,
                   sourceAssets=[{"role":role,"type":"Clear Logo" if role=="logo" else "Fanart - Background",
                                  "url":"https://images.launchbox-app.com/"+spec[0],
                                  "sha256":spec[1],"dimensions":list(spec[2])}
                                 for role,spec in design["sources"].items()],
                   candidate=destination.relative_to(output).as_posix(),
                   candidateSHA256=identity.digest(destination),bytes=destination.stat().st_size)
        rows.append(row)
    path.write_text(json.dumps({"version":1,"design":DESIGN,"desktopOnly":True,"size":[W,H],
                      "aperture":list(APERTURE),"productionApproved":False,"entries":rows},indent=2)+"\n")
    print("Immersive candidate renders:",len(rows))

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    p.add_argument("--source",type=Path,required=True)
    p.add_argument("--output",type=Path,required=True)
    p.add_argument("--fetch",action="store_true")
    a=p.parse_args()
    root,source,output=(q.resolve() for q in (a.root,a.source,a.output))
    for q in (source,output):
        if q==root or root in q.parents:
            p.error("candidate assets must remain outside the checkout")
    if source==output or source in output.parents or output in source.parents:
        p.error("source and output must be separate")
    if output.exists():
        p.error("candidate output must be new")
    if a.fetch:
        stage(source)
    output.mkdir()
    build(root,source,output)

if __name__=="__main__":
    main()
