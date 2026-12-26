#!/usr/bin/env python3
"""Generate source-bound, review-only desktop arcade bezels.

Intake from official C64 metadata records, not guessed artwork URLs. The
review registry pins exact Original CDN bytes, metadata edition, crop design
and emulator identity. Never writes production images, flags or manifests.
"""
import argparse
from collections import defaultdict,Counter
from concurrent.futures import ThreadPoolExecutor,ProcessPoolExecutor,as_completed
import hashlib
import importlib.util
import io
import json
import re
import sys
import time
import urllib.error
import threading
import zlib
from pathlib import Path
from PIL import Image, ImageFilter, ImageOps, ImageStat, ImageChops

def load(name):
    spec=importlib.util.spec_from_file_location(name,Path(__file__).with_name(name+".py"))
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module
pilot=load("build-desktop-immersive-overlays")
identity=pilot.identity
DESIGN=pilot.DESIGN
SAFE=identity.SAFE
NAME=re.compile(r"(?:r[0-9]+_)?[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:jpg|jpeg|png|webp)$")
SHA=re.compile(r"[a-f0-9]{64}$")
ART_TYPES={"Fanart - Background","Box - Front","Box - Front - Reconstructed",
           "Advertisement Flyer - Front","Fanart - Box - Front"}
REGISTRY_VERSION=1
PROTECTED=set(identity.ARENA)|set(pilot.PILOTS)

def current_identities(root):
    """Corroborate scope with the same exact independent route/media checks."""
    games=json.loads((root/"games/games.json").read_text())
    pending={e["slug"] for e in json.loads((root/"data/c64-emulator-links-pending.json").read_text())["entries"]}
    routes=identity.index_routes(json.loads((root/"play-links.json").read_text()))
    media=identity.index_media(root)
    linked=defaultdict(list)
    entries={}
    for game in games:
        slug=game.get("slug","")
        if game.get("system")!="C64" or slug in pending or not SAFE.fullmatch(slug) or not game.get("videoid"):continue
        page=root/"games"/slug/"index.html"
        route=identity.verified_route_id(routes.get(slug),slug,game["videoid"],identity.game_id(page) if page.is_file() else None)
        if route:
            if slug in entries:raise ValueError("duplicate catalogue slug "+slug)
            linked[route].append(slug);entries[slug]=(game,route)
    result={}
    for slug,(game,route) in entries.items():
        if slug in identity.ARENA or route not in media:continue
        slot=None
        if len(linked[route])!=1:
            slot=identity.resolve_compilation_slot(game,route,linked,media)
            if slot is None:continue
        sha,fmt=media[route]
        result[slug]={"slug":slug,"entryId":route,"mediaSHA256":sha,"mediaFormat":fmt,
                      "title":game["title"],"year":game.get("year"),"compilationSlot":slot}
    return result

def validate_audit(audit_path,root):
    checked=json.loads((Path(__file__).resolve().parents[1]/"docs/desktop-immersive-source-audit.json").read_text())
    if identity.digest(audit_path)!=checked["auditReportSHA256"]:raise ValueError("unrecognised official metadata audit")
    audit=json.loads(audit_path.read_text())
    if audit["productionApproved"] is not False or audit["desktopOnly"] is not True or audit["archiveSHA256"]!=checked["archiveSHA256"]:raise ValueError("invalid source audit")
    rows={r["slug"]:r for r in audit["entries"]}
    scope=current_identities(root)
    if len(rows)!=449 or set(rows)!=set(scope):raise ValueError("449 active media links changed; reconcile before rendering")
    for slug,row in rows.items():
        for key in ("title","year","entryId","mediaSHA256","compilationSlot"):
            if row[key]!=scope[slug][key]:raise ValueError("catalogue/media changed: "+slug)
    return rows,scope,checked

def verify_asset(path,asset):
    if not NAME.fullmatch(asset["filename"]) or not SHA.fullmatch(asset["sha256"]):raise ValueError("bad source pin")
    if path.resolve()!=path or not path.is_file() or path.is_symlink():raise ValueError("source escaped staging")
    if not 0<path.stat().st_size<=identity.MAX_SOURCE_BYTES:raise ValueError("source byte budget")
    data=path.read_bytes()
    if hashlib.sha256(data).hexdigest()!=asset["sha256"] or zlib.crc32(data)!=int(asset["crc32"]):raise ValueError("source changed")
    with Image.open(io.BytesIO(data)) as im:
        if list(im.size)!=asset["dimensions"] or im.format!=asset["format"] or im.width*im.height>25_000_000:raise ValueError("source dimensions or format changed")
        im.verify()
    with Image.open(io.BytesIO(data)) as im:
        im.load()
        if asset["role"]=="logo":
            alpha=im.convert("RGBA").getchannel("A")
            mode=asset.get("logoMode")
            if mode=="cover-title-crop":
                box=asset.get("logoCrop",[])
                if asset["type"] not in ART_TYPES-{"Fanart - Background"} or len(box)!=4 or not (0<=box[0]<box[2]<=im.width and 0<=box[1]<box[3]<=im.height) or asset.get("logoRotate",0) not in (0,90,270):raise ValueError("invalid original title crop")
            elif mode is not None or asset["type"]!="Clear Logo" or alpha.getextrema()[0]==255 or not alpha.getbbox():raise ValueError("not a transparent clear logo")
        elif asset["role"]!="art" or asset["type"] not in ART_TYPES or min(im.size)<240:raise ValueError("invalid art source")
    return path

def asset_path(directory,slug,asset):
    if not SAFE.fullmatch(slug) or slug in PROTECTED:raise ValueError("protected or invalid slug")
    return directory/slug/(asset["role"]+Path(asset["filename"]).suffix)

def design_for_art(path,asset):
    """Distinct, game-specific side crops, without mirroring or box-card UI.

    Portrait packaging uses inner illustration bounds, explicitly flagged for
    review because the packaging can contain text or edition marks.
    """
    with Image.open(path) as source:
        im=source.convert("RGB")
    w,h=im.size
    cover=asset["type"]!="Fanart - Background"
    if cover:
        # Remove customary upper title and lower publication strip from a box.
        # This is a review composition, not a claim that all text is removed.
        inner=(round(w*.05),round(h*.28),round(w*.95),round(h*.83))
    else:
        inner=(0,0,w,h)
    ix,iy,jx,jy=inner; iw,ih=jx-ix,jy-iy
    # Detect the actual main subject, not only the outer edge of a wide
    # illustration: the emulator opening would otherwise hide the character.
    view=im.crop(inner)
    small=view.resize((192,108),Image.Resampling.BILINEAR)
    gray=ImageOps.grayscale(small).filter(ImageFilter.FIND_EDGES)
    energy=[sum(gray.crop((i,5,i+1,103)).getdata())/98 for i in range(192)]
    cropw=min(iw,max(1,round(ih*384/790)))
    span=max(1,round(cropw/iw*192))
    def detail(a):
        return sum(energy[a+2:max(a+3,a+span-2)])/(max(1,span-4))
    def px(a):
        return min(jx-cropw,max(ix,ix+round(a/192*iw)))
    choices=range(max(1,192-span+1))
    # Central subject deliberately goes into a side panel, with a second
    # distinct crop selected for the opposite side.
    best=max(choices,key=lambda a:detail(a)-.17*abs(a+span/2-96))
    secondary=[a for a in choices if abs(a-best)>=span*.70]
    other=max(secondary or choices,key=lambda a:detail(a)-.035*abs(a+span/2-148))
    l,r=px(best),px(other)
    left=(l,iy,l+cropw,jy);right=(r,iy,r+cropw,jy)
    fit_primary=False
    corners=[small.getpixel(p) for p in ((8,8),(183,8),(8,99),(183,99))]
    backdrop=tuple(sorted(c[i] for c in corners)[2] for i in range(3))
    corner_spread=max(max(c[i] for c in corners)-min(c[i] for c in corners) for i in range(3))
    if not cover and corner_spread<50:
        delta=ImageChops.difference(small,Image.new("RGB",small.size,backdrop)).convert("L")
        bbox=delta.point(lambda v:255 if v>18 else 0).getbbox()
        if bbox and 12<bbox[2]-bbox[0]<166 and 14<bbox[3]-bbox[1]:
            # The original foreground is small relative to a flat background.
            x1=max(0,bbox[0]-5);x2=min(192,bbox[2]+5)
            y1=max(0,bbox[1]-4);y2=min(108,bbox[3]+4)
            left=(ix+round(x1/192*iw),iy+round(y1/108*ih),
                  ix+round(x2/192*iw),iy+round(y2/108*ih))
            fit_primary=True
            if detail(other)<detail(best)*.4:
                # Use a recognisable second detail rather than empty space.
                other=max(choices,key=lambda a:detail(a)-.06*abs(a+span/2-110))
                r=px(other);right=(r,iy,r+cropw,jy)
    if cover and iw/ih<.70:
        # Narrow portrait artwork can be fitted without reducing its subject
        # to a small inset. Wider covers use the detail-aware full-height crop.
        left=inner
        fit_primary=True
    elif iw/ih>1.0:
        center=[a for a in choices if 65<=a+span/2<=127]
        if center:
            primary=max(center,key=lambda a:detail(a)-.13*abs(a+span/2-96))
            if detail(primary)>=.45*detail(best) and not fit_primary:
                l=px(primary);left=(l,iy,l+cropw,jy)
                secondary=[a for a in choices if abs(a-primary)>=span*.85]
                if secondary:
                    other=max(secondary,key=lambda a:detail(a)-.05*abs(a+span/2-148))
                    r=px(other);right=(r,iy,r+cropw,jy)
    # Use a restrained, source-derived palette for a visually distinct frame.
    thumb=view.resize((64,64)).quantize(colors=12).convert("RGB")
    colors=thumb.getcolors(4096)
    def score(item):
        count,col=item; lo,hi=min(col),max(col)
        return (hi-lo)*(.2+count/4096)**.34+hi*.12
    color=max(colors,key=score)[1]
    accent=tuple(min(255,round(c*.6+100)) for c in color)
    if max(accent)-min(accent)<22:accent=(176,202,221)
    metal=tuple(min(83,round(c*.16+14)) for c in color)
    return {"left":["art1",list(left)],"right":["art1",list(right)],"accent":list(accent),
            "metal":list(metal),"batch":True,"coverCrop":cover,
            "fitPrimary":fit_primary,"backgroundColor":list(backdrop),"refinement":2,"fitBackdrop":"source-blur"}

def manual_records(checked):
    manual=json.loads((Path(__file__).resolve().parents[1]/"docs/desktop-immersive-manual-records.json").read_text())
    if manual["archiveSHA256"]!=checked["archiveSHA256"] or manual["productionApproved"] is not False:raise ValueError("invalid manual metadata record list")
    result={}
    for r in manual["records"]:
        if r["productionApproved"] is not False or r["metadataStatus"]!="manual-record-review" or r["slug"] in result or not SAFE.fullmatch(r["slug"]):raise ValueError("invalid manual record")
        result[r["slug"]]=r
    return result

def collect_registry(root,audit_path,source):
    rows,scope,checked=validate_audit(audit_path,root)
    manual=manual_records(checked)
    for slug,r in manual.items():
        if rows[slug]["metadataStatus"]!=r["oldStatus"]:raise ValueError("manual record scope changed")
        rows[slug]=dict(rows[slug],records=[r["record"]],metadataStatus="manual-record-review")

    pins=[]
    for p in sorted(source.glob("*/source.json")):
        data=json.loads(p.read_text())
        slug=data["slug"]
        if slug in PROTECTED or slug not in rows or p.parent.name!=slug:raise ValueError("unexpected source "+slug)
        if not data.get("ok"):continue
        row=rows[slug]
        if len(row["records"])!=1:raise ValueError("ambiguous source record "+slug)
        game=row["records"][0]
        if data["databaseId"]!=game["databaseId"] or data["metadataStatus"]!=row["metadataStatus"]:raise ValueError("incorrect C64 source identity "+slug)
        if {a["role"] for a in data["assets"]}!={"art","logo"} or len(data["assets"])!=2:raise ValueError("invalid source pairing")
        for a in data["assets"]:
            if not any(all(a[k]==official[k] for k in ("filename","type","crc32","region")) for official in game["assets"]):
                raise ValueError("asset absent from selected C64 record")
            verify_asset(asset_path(source,slug,a),a)
        art=next(a for a in data["assets"] if a["role"]=="art")
        style=design_for_art(asset_path(source,slug,art),art)
        pins.append(dict(scope[slug],databaseId=game["databaseId"],recordTitle=game["title"],
                         recordYear=game["year"],recordPublisher=game["publisher"],
                         metadataStatus=row["metadataStatus"],sourceAssets=data["assets"],composition=style,
                         requiresEditionReview=row["metadataStatus"]!="exact-metadata-lead",
                         requiresIllustrationReview=style["coverCrop"],ownerVisualApproval=False))
    return {"version":REGISTRY_VERSION,"design":DESIGN,"productionApproved":False,"desktopOnly":True,
            "auditReportSHA256":checked["auditReportSHA256"],"archiveSHA256":checked["archiveSHA256"],"entries":pins}

def live_recovery(checked):
    path=Path(__file__).resolve().parents[1]/"docs/desktop-immersive-live-recovery.json"
    if not path.is_file():return {}
    data=json.loads(path.read_text())
    if data["archiveSHA256"]!=checked["archiveSHA256"] or data["productionApproved"] is not False or data["desktopOnly"] is not True:raise ValueError("invalid live recovery ledger")
    records={}
    for r in data["records"]:
        if r["slug"] in records or r["productionApproved"] is not False or r["platform"]!="Commodore 64":raise ValueError("invalid live recovery row")
        records[r["slug"]]=r
    return records

def validate_recovered(pin,recovered,official):
    if pin["databaseId"]!=recovered["databaseId"] or pin["recordTitle"]!=recovered["recordTitle"] or pin["sourceAssets"]!=recovered["assets"]:raise ValueError("live source ledger changed")
    # Every ordinary recovery must retain at least one exact archived
    # image. One explicit public-record reconciliation is pinned separately.
    if not any(a.get("archiveCRC32") is not None for a in pin["sourceAssets"]):
        if pin["slug"]!="spellbound" or recovered["livePageURL"]!="https://gamesdb.launchbox-app.com/games/images/100925-spellbound-mad" or recovered["databaseId"]!="474243" or not recovered.get("identityCorroboration"):raise ValueError("unbound live record")
    for a in pin["sourceAssets"]:
        if not re.fullmatch(r"https://gamesdb\.launchbox-app\.com/games/images/[0-9]+(?:-[a-z0-9-]+)?",a["livePageURL"]) or a["livePageURL"]!=recovered["livePageURL"] or not SHA.fullmatch(a["livePageSHA256"]) or a["livePageSHA256"]!=recovered["livePageSHA256"] or a["livePageTitle"]!=recovered["livePageTitle"] or not a["liveImageID"].isdigit():raise ValueError("invalid exact live image evidence")
        prior=next((x for x in official if x["filename"]==a["filename"]),None)
        if bool(prior)!=bool(a["archiveCRC32"]) or (prior and (prior["type"]!=a["type"] or prior["crc32"]!=a["archiveCRC32"])):raise ValueError("archive evidence changed")
        if a["archiveCRC32"]!=a["crc32"] and a["repeatDownloadVerified"] is not True:raise ValueError("changed source not independently repeated")
        if not a.get("archiveCRC32") and a["repeatDownloadVerified"] is not True:raise ValueError("missing repeat evidence")

def validate_registry(root,registry):
    checked=json.loads((Path(__file__).resolve().parents[1]/"docs/desktop-immersive-source-audit.json").read_text())
    if registry.get("version")!=REGISTRY_VERSION or registry.get("design")!=DESIGN or registry.get("productionApproved") is not False or registry.get("desktopOnly") is not True or registry.get("auditReportSHA256")!=checked["auditReportSHA256"] or registry.get("archiveSHA256")!=checked["archiveSHA256"]:
        raise ValueError("unrecognised source registry")
    audited={r[0]:r for r in checked["titles"]}
    manual=manual_records(checked)
    recovery=live_recovery(checked)
    scope=current_identities(root)
    if len(scope)!=449 or set(scope)!=set(audited):raise ValueError("active target scope changed")
    seen=set()
    for pin in registry["entries"]:
        slug=pin["slug"]
        if slug in seen or slug in PROTECTED or slug not in scope or pin["ownerVisualApproval"] is not False:raise ValueError("protected, duplicate or unapproved scope "+slug)
        seen.add(slug)
        for key,value in scope[slug].items():
            if pin[key]!=value:raise ValueError("runtime identity changed "+slug)
        if slug in manual:
            chosen=manual[slug]
            if pin["metadataStatus"]!="manual-record-review" or chosen["record"]["databaseId"]!=pin["databaseId"]:raise ValueError("manual metadata identity changed "+slug)
            if slug not in recovery and not all(any(all(a[k]==official[k] for k in ("filename","type","crc32","region")) for official in chosen["record"]["assets"]) for a in pin["sourceAssets"]):raise ValueError("manual source record changed")
        elif audited[slug][1]!=pin["metadataStatus"] or audited[slug][3]!=[pin["databaseId"]]:raise ValueError("metadata identity changed "+slug)
        if len(pin["sourceAssets"])!=2 or {a["role"] for a in pin["sourceAssets"]}!={"art","logo"}:raise ValueError("untrusted sources")
        if slug in recovery:
            validate_recovered(pin,recovery[slug],manual[slug]["record"]["assets"] if slug in manual else recovery[slug]["archivedAssets"])
        elif any(a.get("logoMode") or a.get("livePageURL") for a in pin["sourceAssets"]):raise ValueError("unrecorded exceptional source")
        for asset in pin["sourceAssets"]:
            if not NAME.fullmatch(asset["filename"]) or not SHA.fullmatch(asset["sha256"]) or not str(asset["crc32"]).isdigit():raise ValueError("untrusted source pin")
    return registry["entries"]

def load_registry(path):
    if path.is_file():
        return json.loads(path.read_text())
    index=json.loads((path/"index.json").read_text())
    entries=[]
    for shard in index.pop("shards"):
        name=shard["file"]
        if not re.fullmatch(r"part-[0-9]{2}\.json",name):raise ValueError("invalid registry shard")
        file=path/name
        if file.resolve()!=file or identity.digest(file)!=shard["sha256"]:raise ValueError("registry shard changed")
        rows=json.loads(file.read_text())
        if len(rows)!=shard["count"]:raise ValueError("registry shard count changed")
        entries.extend(rows)
    if len(entries)!=index.pop("entryCount"):raise ValueError("registry count changed")
    return dict(index,entries=entries)

def fetch_pinned(root,registry,source,workers):
    pins=validate_registry(root,registry)
    source.mkdir()
    lock=threading.Lock();stopped=threading.Event();next_request=0.0
    def fetch(pin):
        nonlocal next_request
        slug=pin["slug"];(source/slug).mkdir()
        for asset in pin["sourceAssets"]:
            with lock:
                if stopped.is_set():raise RuntimeError("LaunchBox acquisition stopped")
                now=time.monotonic();delay=max(0,next_request-now);next_request=max(now,next_request)+.25
            time.sleep(delay)
            if stopped.is_set():raise RuntimeError("LaunchBox acquisition stopped")
            try:
                data=identity.fetch_launchbox_image("https://images.launchbox-app.com/"+asset["filename"])
            except urllib.error.HTTPError as e:
                if e.code==429:stopped.set()
                raise
            path=asset_path(source,slug,asset)
            with path.open("xb") as f:f.write(data)
            verify_asset(path,asset)
        return slug
    count=0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        for f in as_completed([pool.submit(fetch,p) for p in pins]):
            f.result();count+=1
            if count%25==0:print("Verified sources",count,"/",len(pins),flush=True)

def validate_composition(style,art):
    w,h=art["dimensions"]
    for side in ("left","right"):
        role,box=style[side]
        if role!="art1" or len(box)!=4 or any(type(v) is not int for v in box):raise ValueError("invalid crop source")
        x1,y1,x2,y2=box
        if not (0<=x1<x2<=w and 0<=y1<y2<=h):raise ValueError("crop outside source artwork")
    for key in ("accent","metal","backgroundColor"):
        col=style[key]
        if len(col)!=3 or any(type(v) is not int or not 0<=v<=255 for v in col):raise ValueError("invalid palette")
    if style["batch"] is not True or type(style["fitPrimary"]) is not bool or style["coverCrop"]!=(art["type"]!="Fanart - Background"):raise ValueError("invalid composition mode")

def render_job(args):
    pin,source,out=args
    slug=pin["slug"]
    assets={a["role"]:verify_asset(asset_path(source,slug,a),a) for a in pin["sourceAssets"]}
    # The checked-in composition is the review candidate's exact crop/palette.
    # Validate bounds rather than recomputing a quantizer-dependent palette
    # under a different Pillow/libwebp version.
    art=next(a for a in pin["sourceAssets"] if a["role"]=="art")
    style=dict(pin["composition"])
    validate_composition(style,art)
    logo=next(a for a in pin["sourceAssets"] if a["role"]=="logo")
    if logo.get("logoMode")=="cover-title-crop":
        style.update(logoCrop=logo["logoCrop"],logoRotate=logo.get("logoRotate",0))
    target=out/"images"/slug/"overlay.webp"
    pilot.cabinet({"art1":assets["art"],"logo":assets["logo"]},style,target)
    metadata=dict(pin,status="candidate-not-approved",design=DESIGN,sourceOrigin="launchbox",
                  artworkMatch="official-c64-metadata-record-review-pending",
                  sourcePermission=identity.OWNER_PERMISSION,candidate=target.relative_to(out).as_posix(),
                  candidateSHA256=identity.digest(target),bytes=target.stat().st_size)
    return metadata

def build(root,registry,source,out,workers):
    pins=validate_registry(root,registry)
    out.mkdir()
    rows=[]; failures=[]
    with ProcessPoolExecutor(max_workers=workers) as pool:
        tasks={pool.submit(render_job,(pin,source,out)):pin["slug"] for pin in pins}
        for task in as_completed(tasks):
            try:rows.append(task.result())
            except Exception as e:failures.append({"slug":tasks[task],"reason":str(e)})
            if (len(rows)+len(failures))%20==0:print("Rendered",len(rows),"/",len(pins),"failed",len(failures),flush=True)
    report={"version":1,"design":DESIGN,"desktopOnly":True,"productionApproved":False,"auditOnly":False,
            "size":[1600,900],"aperture":list(pilot.APERTURE),"scopeCount":449,"entries":sorted(rows,key=lambda r:r["slug"]),
            "failures":failures,"registrySHA256":hashlib.sha256(json.dumps(registry,sort_keys=True).encode()).hexdigest()}
    (out/"candidate-report.json").write_text(json.dumps(report,indent=2)+"\n")
    print("Rendered",len(rows),"failed",len(failures),flush=True)
    if failures:raise RuntimeError("candidate render failures")

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    p.add_argument("--source",type=Path,required=True);p.add_argument("--registry",type=Path,required=True)
    p.add_argument("--audit",type=Path);p.add_argument("--output",type=Path);p.add_argument("--workers",type=int,default=4);p.add_argument("--fetch",action="store_true")
    a=p.parse_args();root=a.root.resolve();source=a.source.resolve();registry=a.registry.resolve()
    for path in [source]+([a.output.resolve()] if a.output else []):
        if path==root or root in path.parents:p.error("artwork must remain outside checkout")
    if not 1<=a.workers<=8:p.error("bound workers to 1-8")
    if a.audit:
        if registry.exists():p.error("new registry required")
        result=collect_registry(root,a.audit,source)
        registry.write_text(json.dumps(result,indent=2)+"\n")
        print("Pinned",len(result["entries"]),"sources")
    if a.fetch:
        if source.exists():p.error("new source staging directory required")
        fetch_pinned(root,load_registry(registry),source,a.workers)
    if a.output:
        build(root,load_registry(registry),source,a.output.resolve(),a.workers)
    if not a.audit and not a.output:p.error("supply --audit and/or --output")

if __name__=="__main__":main()
