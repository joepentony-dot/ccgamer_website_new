#!/usr/bin/env python3
"""Acquire *only* the official, non-JIT Boxedwine master build 164.

Downloads and verifies runtime bytes; never executes them, downloads games,
uploads artifacts, or reads an original game directory. The resulting manifest
is a byte-identity record, not an independent security/licence/gameplay review.
Run outside the repository. A previously acquired Wine root may be reused.
"""
import argparse
import hashlib
import json
import re
import shutil
import tempfile
import urllib.request
import zipfile
from pathlib import Path

COMMIT = "c2136e3aa99d24b936f889d1afaa554b1453f2c5"
BASE = "https://boxedwine.org/builds/demos/build/master/164/"
ROOT_NAME = "TinyCore15Wine11.0-web.zip"
ROOT_URL = "https://boxedwine.org/v2/66/" + ROOT_NAME
ROOT = {"bytes": 96728332, "sha256": "8c04598e413d51f2b28057272e4311d00b2a5bac1940ebae9c40c0d94fa3feb8"}
CORE = ("boxedwine.html", "boxedwine.js", "boxedwine.wasm", "boxedwine-shell.js", "boxedwine.css")
AUX = {"bytes": 29740, "sha256": "9e3f5c51455614bae2e7cf71a738bef74d7213be6bc57c39e9855878ef521ad0"}
AUX_URL = f"https://raw.githubusercontent.com/danoon2/Boxedwine/{COMMIT}/project/emscripten/fsfs.js"
WINE_DLL = "home/username/.wine/drive_c/webgl/wined3d.dll"
WINE_DLL_ID = {"entry": WINE_DLL, "bytes": 3999667, "sha256": "0a496e3a2fe26a39852a1ac205a245a955f25f06e42fc6593339a493615c13e9"}
MAX_CORE = 64 * 1024 * 1024
SHA = re.compile(r"^[a-f0-9]{64}$")


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise ValueError("Unexpected redirect from pinned HTTPS source")


def digest(path):
    h = hashlib.sha256()
    size = 0
    with path.open("rb") as stream:
        while chunk := stream.read(1024 * 1024):
            h.update(chunk)
            size += len(chunk)
    return {"bytes": size, "sha256": h.hexdigest()}


def validate_identity(data):
    if data.get("schema_version") != 1:
        raise ValueError("Unexpected upstream identity schema")
    identity = data["builds"]["st"][ROOT_NAME]
    fields = {k: v for k, v in identity.items() if k != "id"}
    canonical = json.dumps(fields, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode()
    if identity.get("id") != "bwgl-" + hashlib.sha256(canonical).hexdigest():
        raise ValueError("Upstream build identity hash mismatch")
    if fields.get("schema_version") != 1 or fields.get("mode") != "single-threaded-non-jit":
        raise ValueError("Expected single-threaded non-JIT engine")
    if fields["source"]["commit"] != COMMIT or fields["source"].get("dirty") is True:
        raise ValueError("Upstream source revision mismatch")
    if fields["filesystem"]["archive"] != ROOT or fields["filesystem"]["webgl_wined3d"] != WINE_DLL_ID:
        raise ValueError("Upstream filesystem identity mismatch")
    runtime = fields["runtime"]
    if set(runtime) != set(CORE):
        raise ValueError("Unexpected runtime file list")
    for name, item in runtime.items():
        if set(item) != {"bytes", "sha256"} or type(item["bytes"]) is not int or not 0 < item["bytes"] <= MAX_CORE or not SHA.fullmatch(item["sha256"]):
            raise ValueError("Invalid pinned runtime identity: " + name)
    return identity


def receive(url, destination, *, limit, expected=None):
    # All URLs are constant pinned sources. No redirects, no credentials, no uploads.
    opener = urllib.request.build_opener(NoRedirect)
    request = urllib.request.Request(url, headers={"User-Agent": "CCG-Colditz-Runtime-Qualification/1"})
    h = hashlib.sha256()
    size = 0
    with opener.open(request, timeout=25) as response, destination.open("xb") as out:
        if response.status != 200 or response.geturl() != url:
            raise ValueError("Unexpected upstream HTTP response")
        while chunk := response.read(1024 * 1024):
            size += len(chunk)
            if size > limit:
                raise ValueError("Download exceeded its bounded size")
            h.update(chunk)
            out.write(chunk)
    actual = {"bytes": size, "sha256": h.hexdigest()}
    if expected and actual != expected:
        raise ValueError("Upstream download hash/size mismatch: " + destination.name)
    return actual


def verify_root(path):
    if digest(path) != ROOT:
        raise ValueError("Wine root archive does not match pinned release")
    with zipfile.ZipFile(path) as root:
        matches = [i for i in root.infolist() if i.filename == WINE_DLL]
        if len(matches) != 1 or matches[0].file_size != WINE_DLL_ID["bytes"]:
            raise ValueError("Unexpected Wine wined3d entry")
        if hashlib.sha256(root.read(matches[0])).hexdigest() != WINE_DLL_ID["sha256"]:
            raise ValueError("Wine DLL does not match upstream identity")


def acquire(out, local_root):
    out = out.resolve()
    if out.exists():
        raise ValueError("Choose a new output directory outside the repository")
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="ccg-boxedwine-", dir=out.parent) as temp:
        stage = Path(temp)
        runtime = stage / "runtime"
        runtime.mkdir()
        receive(BASE + "graphics-builds.json", stage / "upstream-identity.json", limit=256 * 1024)
        identity = validate_identity(json.loads((stage / "upstream-identity.json").read_text()))
        entries = []
        for name in CORE:
            spec = identity["runtime"][name]
            receive(BASE + "st/" + name, runtime / name, limit=spec["bytes"], expected=spec)
            entries.append({"path": name, "size": spec["bytes"], "sha256": spec["sha256"]})
        # Upstream's identity covers five runtime files. The newer published
        # HTML may additionally reference fsfs.js; pin it to the exact source.
        html = (runtime / "boxedwine.html").read_text(encoding="utf-8")
        if re.search(r'<script\b[^>]*\bsrc=["\'](?:\./)?fsfs\.js["\']', html, flags=re.I):
            receive(AUX_URL, runtime / "fsfs.js", limit=AUX["bytes"], expected=AUX)
            entries.append({"path": "fsfs.js", "size": AUX["bytes"], "sha256": AUX["sha256"]})
        if local_root:
            verify_root(local_root)
            shutil.copyfile(local_root, runtime / ROOT_NAME)
        else:
            receive(ROOT_URL, runtime / ROOT_NAME, limit=ROOT["bytes"], expected=ROOT)
        verify_root(runtime / ROOT_NAME)
        entries.append({"path": ROOT_NAME, "size": ROOT["bytes"], "sha256": ROOT["sha256"]})
        manifest = {"schema": 1, "mode": "single-threaded-non-jit", "source": "https://github.com/danoon2/Boxedwine",
                    "revision": COMMIT, "root": ROOT_NAME, "files": entries}
        (stage / "candidate-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
        # Publish only to local output, after every integrity check succeeds.
        stage.rename(out)
    print("BYTE-VERIFIED candidate only; independent review and actual gameplay still required.")
    print("Upstream content identity:", identity["id"])
    print("Output:", out)
    print(json.dumps(manifest, indent=2))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--local-root", type=Path)
    args = parser.parse_args()
    # Never place binaries in the CCG Git working tree.
    repo = Path(__file__).resolve().parents[1]
    if args.output.resolve().is_relative_to(repo):
        parser.error("Choose an output outside the CCG repository")
    acquire(args.output, args.local_root)


if __name__ == "__main__":
    main()
