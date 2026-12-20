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

# Individually inspected existing catalogue assets; not fuzzy matches or artwork approval.
# Pin title, system, year, exact filename and file bytes. Changed identity fails closed.
REVIEWED_BOX_ALIASES = {
    "mule": ("M.U.L.E.", "C64", 1983, "m-u-l-e.webp", "21ea45871bf8a96103e4054ee3c977200613c340344f2f1450e83dffad996157"),
    "night-driver": ("Night Driver", "C64", 1982, "night-driver+.webp", "68439b077f7acdfa293a8b3cbd0716863541350988640f42b7ebc31cdce3a2b3"),
    "sid-meiers-pirates": ("Sid Meier's Pirates!", "C64", 1987, "sid-meier-s-pirates.webp", "7be720da0225e6cd110c482300b1722199b158eecce75e84a07fd1c34a1b7c14"),
}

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

def thumbnail_source(root, raw):
    # Use only the exact game record's existing local thumbnail.
    if not isinstance(raw, str) or not raw.startswith("resources/images/thumbnails/all/"):
        return None
    name = raw.removeprefix("resources/images/thumbnails/all/")
    if not name or Path(name).name != name or "\\" in name or Path(name).suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
        return None
    path = root / raw
    if not path.is_file() or path.is_symlink() or path.resolve() != path:
        return None
    return path


def bounded_text(draw, text, box, size, font_path, fill):
    if not text:
        return
    x0,y0,x1,y1 = box
    for n in range(size, 15, -1):
        f = font(n, font_path)
        bounds = draw.textbbox((0,0), text, font=f)
        if bounds[2]-bounds[0] <= x1-x0 and bounds[3]-bounds[1] <= y1-y0:
            x=(x0+x1-bounds[2]-bounds[0])/2
            y=(y0+y1-bounds[3]-bounds[1])/2
            draw.text((x,y), text, font=f, fill=fill)
            return
    raise ValueError("text exceeds safe panel bounds")


def render(source, title, publisher, year, destination, font_path, preview=None, musician=""):
    with Image.open(source) as opened:
        cover = ImageOps.exif_transpose(opened).convert("RGBA")
    if min(cover.size) < 100:
        raise ValueError("source resolution below 100 pixels")
    background = Image.new("RGB", (W, H), "#080b11")
    rgb = Image.new("RGB", cover.size, "#111722")
    rgb.paste(cover, mask=cover.getchannel("A"))
    colour = rgb.resize((48, 48)).quantize(8).convert("RGB").getcolors(2304)
    accent = max(colour, key=lambda x: x[0])[1]
    accent = tuple(max(105, min(220, v + 70)) for v in accent)
    wash = ImageOps.fit(rgb, (W, H)).filter(ImageFilter.GaussianBlur(25))
    background = Image.blend(background, wash, .18)
    d = ImageDraw.Draw(background)
    for i, shade in enumerate(("#121b24", "#5a6470", "#151b24", accent, "#06080c")):
        d.rounded_rectangle((18+i*4, 18+i*4, W-19-i*4, H-19-i*4), radius=24, outline=shade, width=3)
    # One intact original box, never a duplicated/cropped box on the right.
    d.rounded_rectangle((42,145,350,754), radius=12, fill="#111923", outline=accent, width=2)
    left = ImageOps.contain(cover, (284, 510), Image.Resampling.LANCZOS)
    background.paste(left, (196-left.width//2, 438-left.height//2), left)
    d = ImageDraw.Draw(background)
    bounded_text(d,"ORIGINAL RELEASE", (55,161,337,192), 21,font_path,"#f4f6fa")
    d.rounded_rectangle((1250,145,1558,754), radius=12, fill="#101720", outline=accent, width=2)
    bounded_text(d,"GAME PREVIEW" if preview else "GAME DETAILS",(1264,160,1544,192),21,font_path,"#f4f6fa")
    if preview:
        with Image.open(preview) as opened:
            image=ImageOps.exif_transpose(opened).convert("RGBA")
        if min(image.size)<100:
            raise ValueError("preview resolution below 100 pixels")
        image=ImageOps.contain(image,(278,180),Image.Resampling.LANCZOS)
        background.paste(image,(1404-image.width//2,286-image.height//2),image)
    d=ImageDraw.Draw(background)
    for y in (400,514,628):
        d.line((1274,y,1534,y),fill=accent,width=1)
    for y,label,value in ((417,"PUBLISHER",publisher),(531,"RELEASE YEAR",str(year or "")),(645,"MUSIC",musician)):
        bounded_text(d,label,(1264,y,1544,y+25),18,font_path,"#c5d0df")
        bounded_text(d,value or "Not listed",(1264,y+32,1544,y+79),27,font_path,"#ffffff")
    d.rounded_rectangle((368,122,1232,778), radius=17, fill="#10151d", outline=accent, width=3)
    d.rectangle((378,132,1222,768), outline="#626f7b", width=2)
    x0,y0,x1,y1 = APERTURE
    d.rectangle((x0,y0,x1-1,y1-1), fill="#000000")
    d.rounded_rectangle((160,40,1440,116), radius=13, fill="#070a10", outline=accent, width=2)
    bounded_text(d,title.upper(),(190,47,1410,109),54,font_path,"#f5f5f5")
    # Both lines sit comfortably inside the outer frame, with a solid contrast panel.
    d.rounded_rectangle((370,786,1230,854),radius=12,fill="#0a1018",outline=accent,width=1)
    bounded_text(d,"CHEEKY COMMODORE GAMER",(390,792,1210,826),30,font_path,"#f4f6fa")
    bounded_text(d,"COMMODORE 64  /  DESKTOP CABINET",(390,830,1210,848),17,font_path,"#d5deeb")
    destination.parent.mkdir(parents=True, exist_ok=True)
    background.save(destination, "WEBP", lossless=True, method=4)
    with Image.open(destination) as check:
        assert check.size == (W,H)
        assert check.crop(APERTURE).getextrema() == ((0,0),(0,0),(0,0))

def resolve_box_art(game, boxes, index):
    """Resolve a unique canonical asset or a pinned, individually inspected alias."""
    slug = game.get("slug", "")
    if not SAFE.fullmatch(slug) or game.get("system") != "C64":
        return None
    exact = index.get(slug.casefold() + ".webp", [])
    alias = REVIEWED_BOX_ALIASES.get(slug)
    if exact:
        # If a second differently named reviewed source appears, require reconciliation.
        if len(exact) != 1 or (alias and index.get(alias[3].casefold())):
            return None
        path = exact[0]
        kind = "exact-slug"
    elif alias:
        title, system, year, filename, checksum = alias
        if (game.get("title"), game.get("system"), game.get("year")) != (title, system, year):
            return None
        matches = index.get(filename.casefold(), [])
        if len(matches) != 1 or matches[0].name != filename:
            return None
        path = matches[0]
        kind = "reviewed-alias"
    else:
        return None
    if (path.parent != boxes or not path.is_file() or path.is_symlink()
            or path.resolve() != path):
        return None
    if kind == "reviewed-alias" and digest(path) != checksum:
        return None
    return path, kind

def build(root, output, font_path, only, *, audit_only=False):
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
    seen_slugs=set()
    for g in games:
        slug=g.get("slug","")
        if g.get("system")!="C64" or not g.get("videoid") or not SAFE.fullmatch(slug):
            continue
        if slug in seen_slugs:
            raise ValueError("duplicate C64 catalogue slug: " + slug)
        seen_slugs.add(slug)
        selected=slug not in ARENA and (not only or slug in only)
        page=root/"games"/slug/"index.html"
        page_id=game_id(page) if page.is_file() else None
        entry=verified_route_id(routes.get(slug),slug,g["videoid"],page_id)
        # Count every corroborated route, including protected Arena routes and
        # unselected titles. A conflicting identity must not become eligible
        # merely because the competing title is outside the requested batch.
        if entry:
            linked_ids.append(entry)
        if slug in pending:
            if not selected: continue
            report.append({"slug":slug,"status":"emulator-match-pending"})
            continue
        if not entry:
            if not selected: continue
            report.append({"slug":slug,"status":"verified-link-missing-or-inconsistent"})
            continue
        if not selected: continue
        art=resolve_box_art(g,boxes,index)
        if art is None:
            report.append({"slug":slug,"entryId":entry,"status":"artwork-match-unresolved"})
            continue
        candidates.append((g,entry,*art))
    # Compilation IDs can represent multiple releases; never guess the art.
    counts=Counter(linked_ids)
    for g,entry,art,match_kind in candidates:
        slug=g["slug"]
        if counts[entry]!=1:
            report.append({"slug":slug,"entryId":entry,"status":"shared-emulator-id"})
            continue
        if entry not in media:
            report.append({"slug":slug,"entryId":entry,"status":"media-identity-unresolved"})
            continue
        media_sha, media_format = media[entry]
        try:
            source_row={"slug":slug,"entryId":entry,"mediaSHA256":media_sha,
                        "mediaFormat":media_format,"source":art.relative_to(root).as_posix(),
                        "sourceSHA256":digest(art),"artworkMatch":match_kind}
            preview=thumbnail_source(root,g.get("thumbnail"))
            if preview:
                source_row.update(previewSource=preview.relative_to(root).as_posix(),
                                  previewSHA256=digest(preview))
        except OSError as e:
            report.append({"slug":slug,"entryId":entry,"status":"source-read-failed","reason":str(e)})
            continue
        if audit_only:
            report.append(dict(source_row,status="candidate-ready"))
            continue
        target=output/"images"/slug/"overlay.webp"
        if target.exists():
            raise FileExistsError(f"Refusing to overwrite candidate {target}")
        try:
            pubs=g.get("credits",{}).get("publisher",[])
            publisher=" / ".join(pubs) if isinstance(pubs,list) else str(pubs or "")
            musicians=g.get("credits",{}).get("musician",[])
            musician=" / ".join(musicians) if isinstance(musicians,list) else str(musicians or "")
            render(art,g["title"],publisher,g.get("year"),target,font_path,preview,musician)
            report.append(dict(source_row,status="candidate-not-approved",
                               candidate=target.relative_to(output).as_posix(),
                               candidateSHA256=digest(target),bytes=target.stat().st_size))
        except (OSError, ValueError) as e:
            report.append({"slug":slug,"status":"render-failed","reason":str(e)})
    result={"version":1,"desktopOnly":True,"size":[W,H],"aperture":list(APERTURE),"productionApproved":False,"auditOnly":audit_only,"entries":sorted(report,key=lambda r:r["slug"])}
    (output/"candidate-report.json").write_text(json.dumps(result,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(Counter(r["status"] for r in report),indent=2))

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    p.add_argument("--output",type=Path,required=True)
    p.add_argument("--font",type=Path,help="Path to an installed, licensed bold font (required for rendering)")
    p.add_argument("--only",nargs="*",default=[])
    p.add_argument("--audit-only",action="store_true",help="Inventory all targets without rendering images")
    a=p.parse_args()
    root=a.root.resolve()
    out=a.output.resolve()
    if out==root or root in out.parents:
        p.error("Use a candidate output directory outside the repository")
    if out.exists():
        p.error("Use a new empty output directory; do not overwrite candidates")
    if not a.audit_only and (a.font is None or not a.font.is_file()):
        p.error("Font is missing")
    out.mkdir(parents=True)
    build(root,out,a.font,set(a.only),audit_only=a.audit_only)
