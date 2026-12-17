#!/usr/bin/env python3
"""Offline candidate builder; never writes production assets or changes game pages."""
import argparse
import hashlib
import json
import re
from collections import Counter
from html import unescape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageFilter

ARENA = {"aztec-challenge", "crossfire", "dropzone", "paradroid"}
W, H = 1600, 900
# Exact 4:3 aperture, no pixels of decoration inside it.
APERTURE = (384, 138, 1216, 762)
SAFE = re.compile(r"^[a-z0-9][a-z0-9-]{0,100}$")

def parse_target(target):
    if not isinstance(target, str) or not target or any(ord(c) < 32 for c in target):
        return None
    try:
        u = urlsplit(unescape(target))
        q = parse_qs(u.query, keep_blank_values=True, strict_parsing=True)
    except ValueError:
        return None
    if (u.scheme or u.netloc or u.fragment or u.path != "/emulator/c64/"
            or set(q) != {"autoplay", "game"} or q["autoplay"] != ["1"]
            or len(q["game"]) != 1 or not SAFE.fullmatch(q["game"][0])):
        return None
    return q["game"][0]

def index_routes(manifest):
    routes = manifest.get("routes")
    if not isinstance(routes, list):
        raise ValueError("missing generated play-link routes")
    indexed = {}
    for row in routes:
        if not isinstance(row, dict) or not isinstance(row.get("slug"), str) or not SAFE.fullmatch(row["slug"]):
            raise ValueError("invalid generated play-link slug")
        slug = row["slug"]
        if slug in indexed:
            raise ValueError("duplicate generated play-link slug: " + slug)
        indexed[slug] = row
    return indexed

def verified_route_id(route, slug, video_id, page_id):
    if (not route or route.get("status") != "play" or route.get("videoId") != video_id
            or route.get("fallback") != "/games/" + slug + "/"):
        return None
    target = parse_target(route.get("target"))
    return target if target and target == page_id else None

class PlayLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag != "a" or a.get("data-ccg-play-in-emulator") != "true":
            return
        self.ids.append(parse_target(a.get("href", "")))

def game_id(page):
    p = PlayLinks()
    p.feed(page.read_text(encoding="utf-8"))
    return p.ids[0] if len(p.ids) == 1 else None

def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

MEDIA_SHA = re.compile(r"^[a-fA-F0-9]{64}$")
MEDIA_FORMATS = {"prg", "d64", "d71", "d81", "g64", "crt", "tap", "t64"}

def index_media(root):
    """Bind candidates to declared runtime media identity, not a guessed title.
    This does not verify the underlying ROM bytes or approve the artwork.
    """
    media = {}
    blocked = set()
    def add(source, entry_id, sha, fmt):
        if not isinstance(entry_id, str) or not SAFE.fullmatch(entry_id):
            raise ValueError("invalid media ID in " + source)
        if not isinstance(sha, str) or not MEDIA_SHA.fullmatch(sha) or fmt not in MEDIA_FORMATS:
            blocked.add(entry_id)
            return
        identity = (sha.lower(), fmt)
        if entry_id in media and media[entry_id] != identity:
            blocked.add(entry_id)
        else:
            media[entry_id] = identity

    def unique(source, rows):
        seen = set()
        for entry_id, sha, fmt in rows:
            if entry_id in seen:
                blocked.add(entry_id)
            seen.add(entry_id)
            add(source, entry_id, sha, fmt)

    def read(rel):
        return json.loads((root / rel).read_text(encoding="utf-8"))

    lib = read("emulator/c64/library.json")
    if lib.get("version") != 1 or not isinstance(lib.get("entries"), list):
        raise ValueError("invalid direct media library")
    unique("library", ((row["id"], row.get("sha256"), row.get("format"))
                       for row in lib["entries"] if row.get("approved") is True))
    for pack in ("blast", "prg-archive"):
        relative = "emulator/c64/media/" + pack + "/catalog.json"
        catalog = read(relative)
        rows = catalog.get("games")
        if catalog.get("version") != 2 or not isinstance(rows, list) or catalog.get("recordCount") != len(rows):
            raise ValueError("invalid packed catalogue: " + pack)
        if pack == "prg-archive":
            ready = read("emulator/c64/media/prg-archive/ready.json")
            if (ready.get("version") != 1 or ready.get("recordCount") != len(rows)
                    or ready.get("packCount") != len(catalog["packs"])
                    or ready.get("catalogSHA256") != digest(root / relative)):
                raise ValueError("archive catalogue readiness mismatch")
        if any(not isinstance(row, list) or len(row) != 7 for row in rows):
            raise ValueError("invalid packed media row")
        unique(pack, ((row[0], row[6], row[2]) for row in rows))
    active = read("emulator/c64/media/cartridge-replacements/active.json")
    rows = active.get("games")
    if (active.get("version") != 1 or active.get("ownerRedistributionAttested") is not True
            or active.get("originalFormatsPreserved") is not True or not isinstance(rows, list)
            or active.get("recordCount") != len(rows)):
        raise ValueError("invalid active cartridge catalogue")
    if any(not isinstance(row, list) or len(row) != 5 or not isinstance(row[1], str)
           or not re.fullmatch(r"[a-z0-9-]+\.crt", row[1]) for row in rows):
        raise ValueError("invalid active cartridge row")
    unique("active", (("owner-crt-more-" + row[1][:-4], row[3], "crt") for row in rows))
    return {entry_id: identity for entry_id, identity in media.items() if entry_id not in blocked}

def font(size, font_path):
    return ImageFont.truetype(str(font_path), size)

def fit_text(draw, text, max_width, size, font_path):
    while size > 16:
        f = font(size, font_path)
        if draw.textlength(text, font=f) <= max_width:
            return f
        size -= 2
    return font(16, font_path)

def render(source, title, publisher, year, destination, font_path):
    with Image.open(source) as opened:
        opened.load()
        cover = ImageOps.exif_transpose(opened).convert("RGBA")
    if min(cover.size) < 100:
        raise ValueError("source resolution below 100 pixels")
    background = Image.new("RGB", (W, H), "#080b11")
    rgb = Image.new("RGB", cover.size, "#111722")
    rgb.paste(cover, mask=cover.getchannel("A"))
    # Use the artwork's own palette, rather than assigning unrelated colours.
    colour = rgb.resize((48, 48)).quantize(8).convert("RGB").getcolors(2304)
    accent = max(colour, key=lambda x: x[0])[1]
    accent = tuple(max(55, min(200, v + 36)) for v in accent)
    wash = ImageOps.fit(rgb, (W, H)).filter(ImageFilter.GaussianBlur(20))
    background = Image.blend(background, wash, .24)
    d = ImageDraw.Draw(background)
    for i, shade in enumerate(("#121b24", "#5a6470", "#151b24", accent, "#06080c")):
        d.rounded_rectangle((18+i*4, 18+i*4, W-19-i*4, H-19-i*4), radius=24, outline=shade, width=3)
    # The main illustration is contained intact on the left; the right
    # panel uses a separate crop of the same release artwork. No invented logo.
    left = ImageOps.contain(cover, (310, 548), Image.Resampling.LANCZOS)
    background.paste(left, (44+(310-left.width)//2, 165+(548-left.height)//2), left)
    right = ImageOps.fit(rgb, (310, 438), Image.Resampling.LANCZOS)
    background.paste(right, (1246, 182))
    d = ImageDraw.Draw(background)
    d.rectangle((1245,181,1556,620), outline=accent, width=2)
    d.rounded_rectangle((368,122,1232,778), radius=17, fill="#10151d", outline=accent, width=3)
    d.rectangle((378,132,1222,768), outline="#626f7b", width=2)
    # Pillow rectangles include their endpoint; the exact opening excludes it.
    x0,y0,x1,y1 = APERTURE
    d.rectangle((x0,y0,x1-1,y1-1), fill="#000000")
    d.rounded_rectangle((160,40,1440,116), radius=13, fill="#070a10", outline=accent, width=2)
    f=fit_text(d,title.upper(),1220,54,font_path)
    d.text((800,78),title.upper(),anchor="mm",font=f,fill="#f5f5f5")
    if publisher:
        f=fit_text(d,publisher,296,25,font_path)
        d.text((1401,670),publisher,anchor="mm",font=f,fill="#f4f4f4")
    if year:
        d.text((1401,709),str(year),anchor="mm",font=font(24,font_path),fill=accent)
    d.text((800,822),"CHEEKY COMMODORE GAMER",anchor="mm",font=font(31,font_path),fill="#e7edf3")
    d.text((800,861),"COMMODORE 64  /  DESKTOP CABINET",anchor="mm",font=font(18,font_path),fill=accent)
    destination.parent.mkdir(parents=True, exist_ok=True)
    # Lossless WebP protects the aperture and the historic art from extra loss.
    # A later reviewed production encoding can apply a bounded byte budget.
    background.save(destination, "WEBP", lossless=True, method=4)
    with Image.open(destination) as check:
        assert check.size == (W,H)
        assert check.crop(APERTURE).getextrema() == ((0,0),(0,0),(0,0))

def build(root, output, font_path, only):
    games=json.loads((root/"games/games.json").read_text(encoding="utf-8"))
    pending={e["slug"] for e in json.loads((root/"data/c64-emulator-links-pending.json").read_text(encoding="utf-8"))["entries"]}
    routes=index_routes(json.loads((root/"play-links.json").read_text(encoding="utf-8")))
    media=index_media(root)
    boxes=root/"resources/images/games/boxes-3d"
    index={}
    for p in boxes.iterdir():
        if p.is_file() and p.suffix.lower()==".webp":
            index.setdefault(p.name.casefold(), []).append(p)
    candidates=[]
    report=[]
    linked_ids=[]
    for g in games:
        slug=g.get("slug","")
        if g.get("system")!="C64" or not g.get("videoid") or slug in ARENA or not SAFE.fullmatch(slug):
            continue
        selected=not only or slug in only
        if slug in pending:
            if not selected: continue
            report.append({"slug":slug,"status":"emulator-match-pending"})
            continue
        page=root/"games"/slug/"index.html"
        page_id=game_id(page) if page.is_file() else None
        entry=verified_route_id(routes.get(slug),slug,g["videoid"],page_id)
        if not entry:
            if not selected: continue
            report.append({"slug":slug,"status":"verified-link-missing-or-inconsistent"})
            continue
        linked_ids.append(entry)
        if not selected: continue
        art=index.get(slug.casefold()+".webp",[])
        if len(art)!=1:
            report.append({"slug":slug,"status":"artwork-match-unresolved"})
            continue
        candidates.append((g,entry,art[0]))
    # Compilation IDs can represent multiple releases; never guess the art.
    counts=Counter(linked_ids)
    for g,entry,art in candidates:
        slug=g["slug"]
        if counts[entry]!=1:
            report.append({"slug":slug,"entryId":entry,"status":"shared-emulator-id"})
            continue
        if entry not in media:
            report.append({"slug":slug,"entryId":entry,"status":"media-identity-unresolved"})
            continue
        media_sha, media_format = media[entry]
        target=output/"images"/slug/"overlay.webp"
        if target.exists():
            raise FileExistsError(f"Refusing to overwrite candidate {target}")
        try:
            pubs=g.get("credits",{}).get("publisher",[])
            publisher=" / ".join(pubs) if isinstance(pubs,list) else str(pubs or "")
            render(art,g["title"],publisher,g.get("year"),target,font_path)
            report.append({"slug":slug,"entryId":entry,"status":"candidate-not-approved","mediaSHA256":media_sha,"mediaFormat":media_format,"source":art.relative_to(root).as_posix(),"sourceSHA256":digest(art),"candidate":target.relative_to(output).as_posix(),"candidateSHA256":digest(target),"bytes":target.stat().st_size})
        except (OSError, ValueError) as e:
            report.append({"slug":slug,"status":"render-failed","reason":str(e)})
    result={"version":1,"desktopOnly":True,"size":[W,H],"aperture":list(APERTURE),"productionApproved":False,"entries":sorted(report,key=lambda r:r["slug"])}
    (output/"candidate-report.json").write_text(json.dumps(result,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(Counter(r["status"] for r in report),indent=2))

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    p.add_argument("--output",type=Path,required=True)
    p.add_argument("--font",type=Path,required=True,help="Path to an installed, licensed bold font")
    p.add_argument("--only",nargs="*",default=[])
    a=p.parse_args()
    root=a.root.resolve()
    out=a.output.resolve()
    if out==root or root in out.parents:
        p.error("Use a candidate output directory outside the repository")
    if out.exists():
        p.error("Use a new empty output directory; do not overwrite candidates")
    if not a.font.is_file():
        p.error("Font is missing")
    out.mkdir(parents=True)
    build(root,out,a.font,set(a.only))
