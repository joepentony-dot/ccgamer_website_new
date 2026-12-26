#!/usr/bin/env python3
"""Offline source discovery for the 449-title cabinet programme.

The official LaunchBox Metadata.zip is supplied by the operator, never
included in the repo. A match is a research lead, NOT approval to render or
publish. Metadata DatabaseID is not the public website page number.
"""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import re
import unicodedata
import xml.etree.ElementTree as ET
import zipfile

DESIGN = "immersive-arcade-bezel-v1"
TYPES = {"Fanart - Background","Clear Logo","Box - Front","Fanart - Box - Front",
         "Box - Front - Reconstructed","Advertisement Flyer - Front","Banner"}
ASSET = re.compile(r"(?:r[0-9]+_)?[0-9a-fA-F-]{36}\.(?:jpg|jpeg|png|webp)$")

def norm(value):
    return "".join(c for c in unicodedata.normalize("NFKD",value or "").casefold()
                   if c.isalnum())

def metadata(archive):
    games, aliases, art = {}, defaultdict(set), defaultdict(list)
    with zipfile.ZipFile(archive) as z:
        info=z.getinfo("Metadata.xml")
        if info.file_size>900_000_000:
            raise ValueError("unexpected metadata archive size")
        with z.open(info) as stream:
            root=None
            depth=0
            for event,el in ET.iterparse(stream,events=("start","end")):
                if event=="start":
                    depth+=1
                    if depth==1: root=el
                    continue
                if depth==2:
                    id=el.findtext("DatabaseID")
                    if el.tag=="Game" and el.findtext("Platform")=="Commodore 64":
                        if not id or id in games: raise ValueError("duplicate or missing C64 metadata ID")
                        games[id]={"databaseId":id,"title":el.findtext("Name"),
                                  "year":el.findtext("ReleaseYear") or (el.findtext("ReleaseDate") or "")[:4],
                                  "publisher":el.findtext("Publisher")}
                    if el.tag=="GameAlternateName" and id in games:
                        aliases[norm(el.findtext("AlternateName"))].add(id)
                    if el.tag=="GameImage" and id in games:
                        name,kind=el.findtext("FileName"),el.findtext("Type")
                        if name and ASSET.fullmatch(name) and kind in TYPES:
                            art[id].append({"type":kind,"filename":name,"region":el.findtext("Region"),
                                            "crc32":el.findtext("CRC32")})
                    root.remove(el)
                depth-=1
    if len(games)<1000:
        raise ValueError("incomplete C64 metadata")
    return games,aliases,art

def audit(catalogue, candidate, archive):
    known={g["slug"]:g for g in catalogue if g.get("system")=="C64"}
    # Reuse the established, checksum-bound candidate identity scope only.
    # The old images themselves are not considered approved or reusable.
    targets=[r for r in candidate["entries"] if r["status"] in ("candidate-not-approved","candidate-ready")]
    if candidate.get("productionApproved") is not False or candidate.get("desktopOnly") is not True:
        raise ValueError("candidate-only desktop identity report required")
    if len(targets)!=449 or len({r["slug"] for r in targets})!=449:
        raise ValueError("449-title baseline changed; reconcile scope explicitly")
    if {"crossfire","dropzone","aztec-challenge","paradroid"} & {r["slug"] for r in targets}:
        raise ValueError("protected Arena title")
    games,aliases,art=metadata(archive)
    exact=defaultdict(set)
    for id,g in games.items(): exact[norm(g["title"])].add(id)
    entries=[]
    for target in sorted(targets,key=lambda r:r["slug"]):
        game=known[target["slug"]]
        name=norm(game["title"])
        ids=exact[name]|aliases[name]
        records=[]
        for id in sorted(ids):
            g=games[id]
            records.append(dict(g,match="exact-title" if id in exact[name] else "alternate-title",
                            yearMatches=str(game.get("year"))==g["year"],
                            publisherMatches=any(norm(p) and norm(p)==norm(g["publisher"])
                                                 for p in game.get("credits",{}).get("publisher",[])),
                            assets=art[id]))
        if not records: status="manual-title-research"
        elif len(records)!=1: status="ambiguous-c64-title"
        elif not records[0]["yearMatches"]: status="edition-year-review"
        elif records[0]["match"]!="exact-title": status="alternate-title-review"
        elif not records[0]["publisherMatches"]: status="edition-publisher-review"
        else: status="exact-metadata-lead"
        types={a["type"] for a in records[0]["assets"]} if len(records)==1 else set()
        if {"Fanart - Background","Clear Logo"} <= types: availability="background-and-logo"
        elif "Fanart - Background" in types: availability="background-only"
        elif types & {"Box - Front","Box - Front - Reconstructed","Fanart - Box - Front","Advertisement Flyer - Front"}:
            availability="box-or-flyer-art"
        else: availability="manual-artwork-research"
        entries.append({"slug":target["slug"],"title":game["title"],"year":game.get("year"),
                        "entryId":target["entryId"],"mediaSHA256":target["mediaSHA256"],
                        "compilationSlot":target.get("compilationSlot"),"metadataStatus":status,
                        "assetAvailability":availability,"records":records,"approved":False})
    with archive.open("rb") as f:
        digest=hashlib.file_digest(f,"sha256").hexdigest()
    return {"version":1,"design":DESIGN,"productionApproved":False,"desktopOnly":True,
            "archiveSHA256":digest,
            "titleCount":len(entries),"metadataStatuses":dict(Counter(r["metadataStatus"] for r in entries)),
            "assetAvailability":dict(Counter(r["assetAvailability"] for r in entries)),"entries":entries}

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--catalogue",type=Path,required=True)
    p.add_argument("--identity-report",type=Path,required=True)
    p.add_argument("--metadata",type=Path,required=True)
    p.add_argument("--output",type=Path,required=True)
    a=p.parse_args()
    root=Path(__file__).resolve().parents[1]
    out=a.output.resolve()
    if root in out.parents or out.exists(): p.error("new offline output outside checkout required")
    result=audit(json.loads(a.catalogue.read_text()),json.loads(a.identity_report.read_text()),a.metadata)
    with out.open("x") as f: json.dump(result,f,indent=2);f.write("\n")
    print(json.dumps({k:v for k,v in result.items() if k!="entries"},indent=2))

if __name__=="__main__": main()
