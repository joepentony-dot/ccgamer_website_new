#!/usr/bin/env python3
"""Acquire *only* the official, non-JIT Boxedwine master build 164.

Downloads and verifies runtime bytes; never executes them, downloads games,
uploads artifacts, or reads an original game directory. The resulting manifest
is a byte-identity record, not an independent security/licence/gameplay review.
Run outside the repository. A previously acquired Wine root may be reused.
"""
import argparse
import hashlib
import http.client
import json
import re
import shutil
import tempfile
import time
import urllib.error
import urllib.request
import zipfile
from html.parser import HTMLParser
from pathlib import Path

COMMIT = "c2136e3aa99d24b936f889d1afaa554b1453f2c5"
BASE = "https://boxedwine.org/builds/demos/build/master/164/"
ROOT_NAME = "TinyCore15Wine11.0-web.zip"
ROOT_URL = "https://boxedwine.org/v2/66/" + ROOT_NAME
ROOT = {"bytes": 96728332, "sha256": "8c04598e413d51f2b28057272e4311d00b2a5bac1940ebae9c40c0d94fa3feb8"}
CORE = ("boxedwine.html", "boxedwine.js", "boxedwine.wasm", "boxedwine-shell.js", "boxedwine.css")
CONTENT_ID = "bwgl-5effeb981927037a84cdca580e17914309fa04de4b413b4f42c79c6b04aa19b0"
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
    if identity["id"] != CONTENT_ID:
        raise ValueError("Unexpected build #164 content identity")
    return identity


class InterruptedTransfer(RuntimeError):
    """A retryable connection/read interruption, never a verification failure."""


def network_call(operation, *args, **kwargs):
    # Only the network open/read operations may classify errors for retries.
    # TLS/certificate errors, HTTP errors, redirects and local file errors
    # remain terminal. Do not reinterpret a short clean EOF as transport failure.
    try:
        return operation(*args, **kwargs)
    except (OSError, http.client.IncompleteRead) as error:
        reason = error.reason if isinstance(error, urllib.error.URLError) else error
        if isinstance(reason, (TimeoutError, ConnectionResetError,
                               ConnectionAbortedError, http.client.IncompleteRead)):
            raise InterruptedTransfer(type(reason).__name__) from error
        raise


def receive(url, destination, *, limit, expected=None):
    # All URLs are constant pinned sources. No redirects, no credentials, no uploads.
    # Reserve the destination exclusively before accessing the network. A failed
    # attempt is discarded in full: no Range/resume or partially trusted bytes.
    out = destination.open("xb")
    complete = False
    try:
        with out:
            for attempt, delay in enumerate((2, 4, None), start=1):
                h = hashlib.sha256()
                size = 0
                out.seek(0)
                out.truncate()
                opener = urllib.request.build_opener(NoRedirect)
                request = urllib.request.Request(url, headers={"User-Agent": "CCG-Colditz-Runtime-Qualification/1"})
                try:
                    with network_call(opener.open, request, timeout=25) as response:
                        if response.status != 200 or response.geturl() != url:
                            raise ValueError("Unexpected upstream HTTP response")
                        while chunk := network_call(response.read, 1024 * 1024):
                            size += len(chunk)
                            if size > limit:
                                raise ValueError("Download exceeded its bounded size")
                            h.update(chunk)
                            out.write(chunk)
                except InterruptedTransfer as error:
                    if delay is None:
                        raise
                    print(f"Transient transport interruption for {destination.name} "
                          f"(attempt {attempt}/3, {error}); restarting in {delay}s.", flush=True)
                    time.sleep(delay)
                    continue
                actual = {"bytes": size, "sha256": h.hexdigest()}
                if expected and actual != expected:
                    raise ValueError("Upstream download hash/size mismatch: " + destination.name)
                break
        complete = True
        return actual
    finally:
        if not complete:
            destination.unlink(missing_ok=True)


def verify_root(path):
    if digest(path) != ROOT:
        raise ValueError("Wine root archive does not match pinned release")
    with zipfile.ZipFile(path) as root:
        matches = [i for i in root.infolist() if i.filename == WINE_DLL]
        if len(matches) != 1 or matches[0].file_size != WINE_DLL_ID["bytes"]:
            raise ValueError("Unexpected Wine wined3d entry")
        if hashlib.sha256(root.read(matches[0])).hexdigest() != WINE_DLL_ID["sha256"]:
            raise ValueError("Wine DLL does not match upstream identity")


class RuntimeDependencies(HTMLParser):
    def __init__(self):
        super().__init__()
        self.dependencies = set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script" and "src" in attrs:
            self.dependencies.add(attrs["src"].removeprefix("./"))
        if tag == "link" and attrs.get("rel") == "stylesheet":
            self.dependencies.add(attrs.get("href", "").removeprefix("./"))


def runtime_dependencies(html):
    parser = RuntimeDependencies()
    parser.feed(html)
    allowed = {"boxedwine-shell.js", "boxedwine.js", "boxedwine.css", "fsfs.js"}
    if not parser.dependencies <= allowed:
        raise ValueError("Unexpected external or unknown runtime dependency")
    if not {"boxedwine-shell.js", "boxedwine.js", "boxedwine.css"} <= parser.dependencies:
        raise ValueError("Missing required runtime dependency")
    return parser.dependencies


def copy_verified(source, destination, expected):
    if source.stat().st_size != expected["bytes"] or digest(source) != expected:
        raise ValueError("Local file hash/size mismatch: " + destination.name)
    shutil.copyfile(source, destination)
    if digest(destination) != expected:
        raise ValueError("Copied file hash/size mismatch: " + destination.name)


def extract_verified(archive, destination, expected):
    name = "Web/SingleThreaded/" + destination.name
    matches = [i for i in archive.infolist() if i.filename == name]
    if len(matches) != 1 or matches[0].file_size != expected["bytes"]:
        raise ValueError("Missing, duplicate or wrong-sized build entry: " + name)
    data = archive.read(matches[0])
    if len(data) != expected["bytes"] or hashlib.sha256(data).hexdigest() != expected["sha256"]:
        raise ValueError("Build entry hash/size mismatch: " + name)
    destination.write_bytes(data)


def acquire(out, local_root, local_build=None, local_identity=None, local_fsfs=None):
    out = out.resolve()
    if out.exists():
        raise ValueError("Choose a new output directory outside the repository")
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="ccg-boxedwine-", dir=out.parent) as temp:
        stage = Path(temp)
        runtime = stage / "runtime"
        runtime.mkdir()
        if local_identity:
            if local_identity.stat().st_size > 256 * 1024:
                raise ValueError("Identity exceeded bounded size")
            shutil.copyfile(local_identity, stage / "upstream-identity.json")
        else:
            receive(BASE + "graphics-builds.json", stage / "upstream-identity.json", limit=256 * 1024)
        identity = validate_identity(json.loads((stage / "upstream-identity.json").read_text()))
        entries = []
        if local_build:
            with zipfile.ZipFile(local_build) as archive:
                for name in CORE:
                    extract_verified(archive, runtime / name, identity["runtime"][name])
        else:
            for name in CORE:
                spec = identity["runtime"][name]
                receive(BASE + "st/" + name, runtime / name, limit=spec["bytes"], expected=spec)
        for name in CORE:
            spec = identity["runtime"][name]
            entries.append({"path": name, "size": spec["bytes"], "sha256": spec["sha256"]})
        # Build 164's minified HTML uses unquoted script attributes, and
        # fsfs.js is omitted from its archive/manifest. Pin the source bytes.
        if "fsfs.js" in runtime_dependencies((runtime / "boxedwine.html").read_text(encoding="utf-8")):
            if local_fsfs:
                copy_verified(local_fsfs, runtime / "fsfs.js", AUX)
            else:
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
    parser.add_argument("--local-build", type=Path)
    parser.add_argument("--local-identity", type=Path)
    parser.add_argument("--local-fsfs", type=Path)
    args = parser.parse_args()
    # Never place binaries in the CCG Git working tree.
    repo = Path(__file__).resolve().parents[1]
    if args.output.resolve().is_relative_to(repo):
        parser.error("Choose an output outside the CCG repository")
    acquire(args.output, args.local_root, args.local_build, args.local_identity, args.local_fsfs)


if __name__ == "__main__":
    main()
