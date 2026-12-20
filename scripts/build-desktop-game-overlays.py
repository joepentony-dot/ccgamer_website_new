#!/usr/bin/env python3
"""Offline candidate builder; never writes production assets or changes game pages."""
import argparse
import hashlib
import json
import re
import shutil
from collections import Counter
from html import unescape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from urllib.request import Request, HTTPRedirectHandler, build_opener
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

# CCG owner confirmed permission to republish new LaunchBox artwork on 2026-12-20.
# These individually researched C64 records are candidate-only, not approval of
# the actual image pixels, regional edition, gameplay fit or live release.
LAUNCHBOX_PILOTS = {
    "20-tons": {
        "identity": ("20 Tons", "C64", 1985, "64 Tape Computing"),
        "record": "https://gamesdb.launchbox-app.com/games/images/86410-20-tons",
        "cover": ("https://images.launchbox-app.com/4bcc2c1e-0141-4fb8-b74d-a1f3cf5b6265.jpg", "JPEG", (1860,1929)),
        "logo": ("https://images.launchbox-app.com/0437a743-f246-476e-9ae5-9bddbf98b50a.png", "PNG", (849,238)),
    },
    "karateka": {
        "identity": ("Karateka", "C64", 1985, "Brøderbund"),
        "record": "https://gamesdb.launchbox-app.com/games/images/6840-karateka",
        "cover": ("https://images.launchbox-app.com/68a143e3-873a-4928-9462-470a0d0d417d.jpg", "JPEG", (800,1088)),
        "logo": ("https://images.launchbox-app.com/c95d3cb7-c327-4a5f-b608-32955ba7eb1d.png", "PNG", (2454,468)),
        "editionNote": "North American C64 media matches the CCG USA preview; LaunchBox lists 1984, CCG 1985. Edition review required.",
    },
    "smash-tv": {
        "identity": ("Smash TV", "C64", 1992, "Codemasters"),
        "record": "https://gamesdb.launchbox-app.com/games/images/6269-smash-tv",
        "cover": ("https://images.launchbox-app.com/3e156e5d-99ef-45e6-ba0e-cc8619fa08c3.jpg", "JPEG", (1024,1315)),
        "logo": ("https://images.launchbox-app.com/r2_a8888558-0d84-433a-9421-f1b238192c7b.png", "PNG", (2500,1580)),
        "editionNote": "C64 European release artwork and world logo; CCG catalogue credits differ from Ocean/Hit Squad release history. Candidate only; no metadata correction.",
    },
    "rags-to-riches": {
        "identity": ("Rags To Riches", "C64", 1985, "Melody Hall Publishing"),
        "record": "https://gamesdb.launchbox-app.com/games/images/105961-rags-to-riches",
        "cover": ("https://images.launchbox-app.com/bdaf9331-c931-4de7-a854-fdf1ee6954c2.jpg", "JPEG", (463,630)),
        "logo": ("https://images.launchbox-app.com/07dfa5e6-f110-4a7e-9607-4de5f293ff6c.png", "PNG", (1143,393)),
        "replaceCatalogueSHA256": "bbdd4c8d81844ab7c9fd684cab8cf9d39285b3efb76ed0571d882cda56c2c779",
        "artworkEdition": "The Entertainer 3 Valueware compilation (not standalone packaging)",
        "coverLabel": "COMPILATION ARTWORK",
    },
    "invade-a-load": {
        "identity": ("Invade-A-Load", "C64", 1987, "Mastertronic"),
        "record": "https://gamesdb.launchbox-app.com/games/images/106589-invade-a-load",
        "cover": ("https://images.launchbox-app.com/bf3ccee1-fd10-46e9-9011-d8bbfe616699.png", "PNG", (720,968)),
        "logo": ("https://images.launchbox-app.com/e3456e8b-96b8-46ff-91c8-024f3436859d.png", "PNG", (1233,97)),
        "replaceCatalogueSHA256": "fb5335515e90e18b48c39064d79e3ebaf61ba3d4a20ed8b22a57de121a1fe4ef",
        "artworkEdition": "LaunchBox Fanart - Box - Front (not original packaging)",
        "coverLabel": "FAN ART COVER",
        "editionNote": "LaunchBox credits SilverTime, CCG Mastertronic. Original loader minigame; fan art explicitly labelled, no catalogue correction.",
    },
    "serenade": {
        "identity": ("Serenade", "C64", 1986, "VIFI International"),
        "record": "https://gamesdb.launchbox-app.com/games/images/166820-serenade",
        "cover": ("https://images.launchbox-app.com/68866ceb-6c86-4caf-aa85-5e6d5e564ba5.jpg", "JPEG", (798,1072)),
        "replaceCatalogueSHA256": "019af32c4844d79a839a29fa6b0dbabfd485149d37586c4b3a10a5caa8c3ce39",
        "artworkEdition": "LaunchBox Fanart - Box - Front (not original packaging); no clear logo listed",
        "coverLabel": "FAN ART COVER",
    },
    "knightmare": {
        "identity": ("Knightmare", "C64", 1987, "Activision"),
        "record": "https://gamesdb.launchbox-app.com/games/images/34262-knightmare-activision",
        "cover": ("https://images.launchbox-app.com/bf19e9b7-4581-48b2-b764-2e25afb6357e.jpg", "JPEG", (1212,1542)),
        "logo": ("https://images.launchbox-app.com/8abcc647-7653-4aa1-8dd3-30eedb11798a.png", "PNG", (400,175)),
    },
}
# Existing CCG video-preview artwork, not original release packaging.
# Exact title, platform, year, publisher, filename and bytes, individually checked.
PREVIEW_FALLBACKS = {
    "android-nim": (("Android Nim", "C64", 1985, "64 Tape Computing"),
                    "resources/images/thumbnails/all/android_nim_new.png",
                    "390abc8c85e17b5b9cc2606f4baf6af476d4dc83ee7a07d23247280caa9571e3"),
    "bismark": (("Bismark", "C64", 1984, "Argus Press Software"),
                "resources/images/thumbnails/all/bismark_new.png",
                "9226b7a4ec53d5c98e5fcf49a1545eef335267017af53a1d576f1ce5fc35efec"),
}
# Candidate artwork only: the actual native selection test proves that these
# slots load distinct programs, not that the game remains playable or detected
# throughout gameplay. Runtime manifest approval remains prohibited.
COMPILATION_ENTRY = "turrican-trilogy"
COMPILATION_SHA = "b5f78050c95a74ca03c4727ecfffa772a21e35568139fe166cc247aae74c1636"
COMPILATION_TITLES = {
    "turrican": ("Turrican", "C64", 1990, "Rainbow Arts", 1),
    "turrican-2-the-final-fight": ("Turrican II: The Final Fight", "C64", 1991, "Rainbow Arts", 2),
}

# Exact original source bytes visually inspected from the designated C64 records.
LAUNCHBOX_SOURCE_SHA = {'20-tons': {'cover': '3e40fea2adcd9f6ddb6306a5d0d81ba704c563e27874cc858ef03269578ec537', 'logo': '8bfe7b3d8a91fd827d693fb29fc2699b6082b411374c5d89035cc4abf07c5f62'}, 'karateka': {'cover': '706e0b71112917b0bea03a2b50fe71c9287dbc6018c686e3fd3800a792ec7e2d', 'logo': '9cd9d5768fd2b9653723f0c41c5ed6cad6a1c4910c55f687bff9d9f1b8dc70bd'}, 'smash-tv': {'cover': '86cba0c92eb6f68b8d2fd692434fc72d14ea39a413a6adb8be60717942161add', 'logo': '6774cbb807ad06916b880e520cde6803299983539861adf0e9688abf83c65f31'}, 'knightmare': {'cover': '859e0c09d0f96d5a50fab4a3efd2759df603d56e48ed9b3049eb923ef786f157', 'logo': 'e7c46e49f7bc57e67e16de39588a9cfece489e2ef019b8c555cef58a103146bc'}}
LAUNCHBOX_SOURCE_SHA.update({
    "rags-to-riches": {"cover":"4c8266477a7ebb7499485023ab5d38d23a624c4554492f637179b095ad9944a3", "logo":"3094745cbbf8a5a5b0d443b4bc8023359737f6a5058fc1e0ac9f460f4480369f"},
    "invade-a-load": {"cover":"49064a1ec0b6ecfbfe0161c98f64ea145d21e41aad562855daa146f9cb53bc0b", "logo":"3334030eb6d1ba5b12d3b533501c0f2d9aed21a703725c3c702f096417201a82"},
    "serenade": {"cover":"22972320d358419ac2cf271b8b47fe1b7f97d6e7ae791c57c92912a283ae40be"},
})
MAX_SOURCE_BYTES=12*1024*1024
OWNER_PERMISSION="CCG owner attestation 2026-12-20: permission to republish new LaunchBox artwork."

def validate_launchbox_identity(game, spec):
    title, system, year, publisher=spec["identity"]
    publishers=game.get("credits",{}).get("publisher",[])
    return (game.get("title"),game.get("system"),game.get("year"))==(title,system,year) and isinstance(publishers,list) and publisher in publishers

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def fetch_launchbox_image(url):
    u=urlsplit(url)
    if u.scheme!="https" or u.netloc!="images.launchbox-app.com" or u.query or u.fragment or not re.fullmatch(r"/(?:r2_)?[a-f0-9-]{36}\.(jpg|png)",u.path):
        raise ValueError("unexpected LaunchBox source URL")
    with build_opener(NoRedirect()).open(Request(url,headers={"User-Agent":"CCG desktop artwork qualification"}), timeout=30) as response:
        if response.geturl()!=url or response.status!=200:
            raise ValueError("unexpected LaunchBox response")
        data=response.read(MAX_SOURCE_BYTES+1)
    if not data or len(data)>MAX_SOURCE_BYTES:
        raise ValueError("LaunchBox source size outside bounds")
    return data

def verify_launchbox_image(path, spec, expected_sha=None):
    _,fmt,size=spec
    if not path.is_file() or path.is_symlink() or path.resolve()!=path or not 0<path.stat().st_size<=MAX_SOURCE_BYTES:
        raise ValueError("invalid staged LaunchBox image")
    with Image.open(path) as image:
        if image.format!=fmt or image.size!=size:
            raise ValueError("LaunchBox source type or dimensions changed")
        image.verify()
    actual=digest(path)
    if expected_sha is not None and actual!=expected_sha:
        raise ValueError("LaunchBox original source bytes changed")
    return actual

def stage_launchbox(root, output, fetcher=fetch_launchbox_image):
    games=json.loads((root/"games/games.json").read_text())
    indexed={g["slug"]:g for g in games if g.get("system")=="C64"}
    result={"version":1,"productionApproved":False,"permission":OWNER_PERMISSION,"entries":[],"failed":[]}
    for slug,spec in LAUNCHBOX_PILOTS.items():
        if not validate_launchbox_identity(indexed.get(slug,{}),spec):
            raise ValueError("LaunchBox identity changed: "+slug)
        row={"slug":slug,"record":spec["record"]}
        # Each exact title is independent. Bad or unavailable media must not
        # throw away successfully verified artwork for other titles.
        title_dir=output/slug
        title_dir.mkdir()
        try:
            for role in (("cover","logo") if "logo" in spec else ("cover",)):
                url,fmt,_=spec[role]
                path=title_dir/(role+(".jpg" if fmt=="JPEG" else ".png"))
                with path.open("xb") as f:
                    f.write(fetcher(url))
                row[role]={"url":url,"path":path.relative_to(output).as_posix(),"sha256":verify_launchbox_image(path,spec[role],LAUNCHBOX_SOURCE_SHA.get(slug,{}).get(role))}
            result["entries"].append(row)
        except (OSError,ValueError) as error:
            shutil.rmtree(title_dir)
            result["failed"].append({"slug":slug,"reason":type(error).__name__})
            print("Source staging failed:",slug,type(error).__name__)
    (output/"launchbox-intake.json").write_text(json.dumps(result,indent=2)+"\n")
    return result

def load_launchbox_intake(directory):
    result=json.loads((directory/"launchbox-intake.json").read_text())
    if result.get("version")!=1 or result.get("productionApproved") is not False or result.get("permission")!=OWNER_PERMISSION:
        raise ValueError("invalid candidate LaunchBox intake")
    entries=result.get("entries")
    failed=result.get("failed",[])
    if (not isinstance(entries,list) or not isinstance(failed,list) or
            any(not isinstance(row,dict) or not isinstance(row.get("slug"),str) for row in entries+failed)):
        raise ValueError("invalid LaunchBox intake coverage")
    if (len(entries)+len(failed)!=len(LAUNCHBOX_PILOTS)
            or {row["slug"] for row in entries+failed}!=set(LAUNCHBOX_PILOTS)
            or any(set(row)!={"slug","reason"} or not isinstance(row["reason"],str) for row in failed)):
        raise ValueError("invalid LaunchBox intake coverage")
    indexed={}
    for row in entries:
        slug=row["slug"]
        spec=LAUNCHBOX_PILOTS[slug]
        if row.get("record")!=spec["record"]:
            raise ValueError("LaunchBox record mismatch")
        paths={}
        if set(row) != {"slug","record","cover"} | ({"logo"} if "logo" in spec else set()):
            raise ValueError("unexpected LaunchBox source roles")
        for role in (("cover","logo") if "logo" in spec else ("cover",)):
            url,fmt,_=spec[role]
            expected=slug+"/"+role+(".jpg" if fmt=="JPEG" else ".png")
            supplied=row[role]
            path=directory/expected
            if supplied.get("url")!=url or supplied.get("path")!=expected or verify_launchbox_image(path,spec[role],LAUNCHBOX_SOURCE_SHA.get(slug,{}).get(role))!=supplied.get("sha256"):
                raise ValueError("LaunchBox staged source mismatch")
            paths[role]=path
        indexed[slug]=(paths,row)
    return indexed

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


def bounded_text(draw, text, box, size, font_path, fill, *, wrap=False):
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
    if wrap:
        # Preserve every credit using measured lines, not truncation.
        words=text.split()
        width,height=x1-x0,y1-y0
        for n in range(size,15,-1):
            f=font(n,font_path)
            candidates=[]
            for pivot in range(1,len(words)):
                lines=(" ".join(words[:pivot])," ".join(words[pivot:]))
                boxes=[draw.textbbox((0,0),line,font=f) for line in lines]
                widths=[b[2]-b[0] for b in boxes]
                heights=[b[3]-b[1] for b in boxes]
                total=sum(heights)+3
                if max(widths)<=width and total<=height:
                    candidates.append((max(widths),abs(widths[0]-widths[1]),lines,boxes,heights,total))
            if candidates:
                _,_,lines,boxes,heights,total=min(candidates,key=lambda c:c[:2])
                y=y0+(height-total)/2
                for line,b,h in zip(lines,boxes,heights):
                    x=x0+(width-(b[2]-b[0]))/2-b[0]
                    draw.text((x,y-b[1]),line,font=f,fill=fill)
                    y+=h+3
                return
    raise ValueError("text exceeds safe panel bounds")


def render(source, title, publisher, year, destination, font_path, preview=None, musician="", *, logo=None, preview_fallback=False, compilation_artwork=False, cover_label=None):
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
    bounded_text(d,"CCG GAME PREVIEW" if preview_fallback else ("COMPILATION ARTWORK" if compilation_artwork else (cover_label or ("RELEASE ARTWORK" if logo else "CATALOGUE ARTWORK"))), (55,161,337,192), 21,font_path,"#f4f6fa")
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
        bounded_text(d,value or "Not listed",(1264,y+32,1544,y+79),27,font_path,"#ffffff",wrap=True)
    d.rounded_rectangle((368,122,1232,778), radius=17, fill="#10151d", outline=accent, width=3)
    d.rectangle((378,132,1222,768), outline="#626f7b", width=2)
    x0,y0,x1,y1 = APERTURE
    d.rectangle((x0,y0,x1-1,y1-1), fill="#000000")
    d.rounded_rectangle((160,40,1440,116), radius=13, fill="#070a10", outline=accent, width=2)
    if logo:
        with Image.open(logo) as opened:
            original=opened.convert("RGBA")
            bounds=original.getchannel("A").getbbox()
            if not bounds:
                raise ValueError("clear logo is empty")
            logo_image=ImageOps.contain(original.crop(bounds),(850,62),Image.Resampling.LANCZOS)
        if logo_image.width<280:
            # Compact original logos remain intact; readable title text uses
            # the rest of the marquee instead of magnifying/distorting pixels.
            background.paste(logo_image,(350-logo_image.width//2,78-logo_image.height//2),logo_image)
            d=ImageDraw.Draw(background)
            bounded_text(d,title.upper(),(510,47,1410,109),54,font_path,"#f5f5f5")
        else:
            background.paste(logo_image,(800-logo_image.width//2,78-logo_image.height//2),logo_image)
            d=ImageDraw.Draw(background)
    else:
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

def resolve_preview_fallback(root, game):
    spec=PREVIEW_FALLBACKS.get(game.get("slug"))
    if not spec or not validate_launchbox_identity(game, {"identity":spec[0]}) or game.get("thumbnail")!=spec[1]:
        return None
    path=thumbnail_source(root,spec[1])
    if not path or digest(path)!=spec[2]:
        return None
    return path, "ccg-preview-fallback"

def resolve_compilation_slot(game, entry, linked_slugs, media):
    slug=game.get("slug")
    pin=COMPILATION_TITLES.get(slug)
    if (not pin or entry!=COMPILATION_ENTRY or media.get(entry)!=(COMPILATION_SHA,"crt")
            or sorted(linked_slugs.get(entry,[]))!=sorted(COMPILATION_TITLES)
            or not validate_launchbox_identity(game,{"identity":pin[:4]})):
        return None
    return pin[4]

def build(root, output, font_path, only, *, audit_only=False, launchbox_intake=None):
    games=json.loads((root/"games/games.json").read_text(encoding="utf-8"))
    pending={e["slug"] for e in json.loads((root/"data/c64-emulator-links-pending.json").read_text(encoding="utf-8"))["entries"]}
    routes=index_routes(json.loads((root/"play-links.json").read_text(encoding="utf-8")))
    media=index_media(root)
    boxes=root/"resources/images/games/boxes-3d"
    index={}
    for p in boxes.iterdir():
        if p.is_file() and p.suffix.lower()==".webp":
            index.setdefault(p.name.casefold(), []).append(p)
    intake=load_launchbox_intake(launchbox_intake) if launchbox_intake else {}
    candidates=[]
    report=[]
    linked_ids=[]
    linked_slugs={}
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
            linked_slugs.setdefault(entry,[]).append(slug)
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
        external=intake.get(slug)
        if external:
            spec=LAUNCHBOX_PILOTS[slug]
            expected_existing=spec.get("replaceCatalogueSHA256")
            if expected_existing:
                # Narrow opt-in for a visually reviewed existing catalogue box;
                # a changed/missing image or an alias cannot trigger replacement.
                if art is None or art[1]!="exact-slug" or digest(art[0])!=expected_existing:
                    raise ValueError("LaunchBox replacement source changed: "+slug)
            elif art is not None or index.get(slug.casefold()+".webp"):
                raise ValueError("LaunchBox source collision: "+slug)
            if not validate_launchbox_identity(g,spec):
                raise ValueError("LaunchBox catalogue identity changed: "+slug)
            art=(external[0]["cover"],"launchbox-candidate")
        if art is None and not index.get(slug.casefold()+".webp"):
            art=resolve_preview_fallback(root,g)
        if art is None:
            report.append({"slug":slug,"entryId":entry,"status":"artwork-match-unresolved"})
            continue
        candidates.append((g,entry,*art))
    # Compilation IDs can represent multiple releases; never guess the art.
    counts=Counter(linked_ids)
    for g,entry,art,match_kind in candidates:
        slug=g["slug"]
        requires_slot=entry==COMPILATION_ENTRY or counts[entry]!=1
        slot=resolve_compilation_slot(g,entry,linked_slugs,media) if requires_slot else None
        if requires_slot and slot is None:
            report.append({"slug":slug,"entryId":entry,"status":"shared-emulator-id"})
            continue
        if entry not in media:
            report.append({"slug":slug,"entryId":entry,"status":"media-identity-unresolved"})
            continue
        media_sha, media_format = media[entry]
        try:
            external=intake.get(slug)
            logo=external[0].get("logo") if external else None
            source_row={"slug":slug,"entryId":entry,"mediaSHA256":media_sha,
                        "mediaFormat":media_format,"source":str(art) if external else art.relative_to(root).as_posix(),
                        "sourceSHA256":digest(art),"artworkMatch":match_kind}
            if slot is not None:
                source_row.update(compilationSlot=slot,runtimeSelectionRequired=True,runtimeApproved=False)
            if match_kind=="ccg-preview-fallback":
                source_row.update(sourceOrigin="ccg-catalogue-preview",originalReleaseArtwork=False)
            if external:
                source_row.update(sourceOrigin="launchbox",sourceRecord=external[1]["record"],
                                  sourceURL=external[1]["cover"]["url"],sourcePermission=OWNER_PERMISSION)
                if logo:
                    source_row.update(logoURL=external[1]["logo"]["url"],logoSource=str(logo),logoSHA256=digest(logo))
                spec=LAUNCHBOX_PILOTS[slug]
                if spec.get("replaceCatalogueSHA256"):
                    source_row["replacedCatalogueSHA256"]=spec["replaceCatalogueSHA256"]
                if spec.get("artworkEdition"):
                    source_row["artworkEdition"]=spec["artworkEdition"]
                    source_row["originalReleaseArtwork"]=False
                if slug=="20-tons":
                    source_row["artworkEdition"]="30 Games compilation (not standalone packaging)"
                if LAUNCHBOX_PILOTS[slug].get("editionNote"):
                    source_row["editionNote"]=LAUNCHBOX_PILOTS[slug]["editionNote"]
            preview=None if match_kind=="ccg-preview-fallback" else thumbnail_source(root,g.get("thumbnail"))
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
            render(art,g["title"],publisher,g.get("year"),target,font_path,preview,musician,logo=logo,preview_fallback=match_kind=="ccg-preview-fallback",compilation_artwork=slug=="20-tons" and external is not None,cover_label=LAUNCHBOX_PILOTS[slug].get("coverLabel") if external else None)
            report.append(dict(source_row,status="candidate-not-approved",
                               candidate=target.relative_to(output).as_posix(),
                               candidateSHA256=digest(target),bytes=target.stat().st_size))
        except (OSError, ValueError) as e:
            report.append({"slug":slug,"status":"render-failed","reason":str(e)})
    result={"version":1,"design":"legacy-catalogue-panels-unapproved","desktopOnly":True,"size":[W,H],"aperture":list(APERTURE),"productionApproved":False,"auditOnly":audit_only,"entries":sorted(report,key=lambda r:r["slug"])}
    (output/"candidate-report.json").write_text(json.dumps(result,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(Counter(r["status"] for r in report),indent=2))

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    p.add_argument("--output",type=Path,required=True)
    p.add_argument("--font",type=Path,help="Path to an installed, licensed bold font (required for rendering)")
    p.add_argument("--only",nargs="*",default=[])
    p.add_argument("--audit-only",action="store_true",help="Inventory all targets without rendering images")
    p.add_argument("--stage-launchbox",action="store_true",help="Fetch only the individually recorded candidate source images")
    p.add_argument("--launchbox-intake",type=Path,help="Verified candidate-only intake directory outside the checkout")
    a=p.parse_args()
    root=a.root.resolve()
    out=a.output.resolve()
    if out==root or root in out.parents:
        p.error("Use a candidate output directory outside the repository")
    if out.exists():
        p.error("Use a new empty output directory; do not overwrite candidates")
    intake=a.launchbox_intake.resolve() if a.launchbox_intake else None
    if intake and (intake==root or root in intake.parents):
        p.error("LaunchBox intake must be outside the repository")
    if a.stage_launchbox and (a.audit_only or intake or a.only):
        p.error("Source staging is separate from audit/render")
    if not a.stage_launchbox and not a.audit_only and (a.font is None or not a.font.is_file()):
        p.error("Font is missing")
    out.mkdir(parents=True)
    if a.stage_launchbox:
        staged=stage_launchbox(root,out)
        if staged["failed"]:
            raise SystemExit("Incomplete LaunchBox intake; exact verified partial sources retained.")
    else:
        build(root,out,a.font,set(a.only),audit_only=a.audit_only,launchbox_intake=intake)
