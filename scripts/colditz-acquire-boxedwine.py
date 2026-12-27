#!/usr/bin/env python3
"""Acquire *only* the official, non-JIT Boxedwine master build 164.

Downloads and verifies runtime bytes; never executes them, downloads games,
uploads artifacts, or reads an original game directory. The resulting manifest
is a byte-identity record, not an independent security/licence/gameplay review.
Run outside the repository. A previously acquired Wine root, exact official
archive or explicitly selected verified individual core files may be reused.
"""
import argparse
import hashlib
import http.client
import json
import os
import re
import stat
import tempfile
import time
import urllib.error
import urllib.request
import zipfile
from html.parser import HTMLParser
from pathlib import Path

COMMIT = "c2136e3aa99d24b936f889d1afaa554b1453f2c5"
BASE = "https://boxedwine.org/builds/demos/build/master/164/"
BUILD_URL = "https://boxedwine.org/builds/branches/master/builds/164/artifacts/build-164.zip"
BUILD_BYTES = 65524890  # observed size of the previously acquired official archive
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


def pinned_identity_receipt():
    # Canonical single-threaded record from the previously verified upstream
    # graphics identity, also present in the original exact-identity unit fixture.
    # This is metadata only. validate_identity rechecks the COMPLETE published
    # content ID, including every file pin, rather than trusting a replacement ID.
    fields = {
        "schema_version": 1,
        "mode": "single-threaded-non-jit",
        "source": {"commit": COMMIT, "dirty": None},
        "runtime": {
            "boxedwine.html": {"bytes": 2588, "sha256": "e948d6f905189bb8d5fe956a4cf1fb5ab802a3123ca9c7c61da76c9c47d8e466"},
            "boxedwine.js": {"bytes": 305828, "sha256": "5eafdc03f9514cc25163631747d96403b2a893285c200234dbf9508b865a9f63"},
            "boxedwine.wasm": {"bytes": 3140487, "sha256": "4f1e0ac9678be0e19914df31eb9c11605c89f89e1241cc7d6acd8b2d3c39d311"},
            "boxedwine-shell.js": {"bytes": 161166, "sha256": "037e856f44acbcc3854b9aaece0a4c36f4b1ca12fc34a1fa9635e3c5509abbbb"},
            "boxedwine.css": {"bytes": 5276, "sha256": "6712a644ebf887ce353059bb5e4666ad538adfb711ed841ab357eddb87d9553b"},
        },
        "filesystem": {"archive": dict(ROOT), "webgl_wined3d": dict(WINE_DLL_ID)},
    }
    return {"schema_version": 1, "builds": {"st": {ROOT_NAME: {"id": CONTENT_ID, **fields}}}}


def exact_endpoint_missing(error, url):
    # Distinguish a removed pinned endpoint from other HTTP/security/integrity
    # failures. Never fall back because of a redirect, 403, timeout or bad hash.
    if error.code not in (404, 410) or error.geturl() != url:
        return False
    error.close()
    return True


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


def stage_local_snapshot(source, destination, *, limit, exact_bytes=None, expected=None):
    """Bound the opened input and stage an exclusive, independently checked snapshot.

    Validate unknown metadata and ZIP member pins only from that private copy;
    never parse the original path and subsequently copy possibly different bytes.
    """
    if expected is not None:
        exact_bytes = expected["bytes"]
    initial = source.lstat()
    if not stat.S_ISREG(initial.st_mode):
        raise ValueError("Expected a regular local runtime file: " + destination.name)
    if not 0 < initial.st_size <= limit or (exact_bytes is not None and initial.st_size != exact_bytes):
        raise ValueError("Local file hash/size mismatch: " + destination.name)
    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0) | getattr(os, "O_BINARY", 0)
    with os.fdopen(os.open(source, flags), "rb") as stream:
        opened = os.fstat(stream.fileno())
        if (not stat.S_ISREG(opened.st_mode) or opened.st_size != initial.st_size
                or (opened.st_dev, opened.st_ino) != (initial.st_dev, initial.st_ino)):
            raise ValueError("Local file changed during open: " + destination.name)
        output = destination.open("xb")
        complete = False
        try:
            h = hashlib.sha256()
            size = 0
            with output:
                while chunk := stream.read(min(1024 * 1024, initial.st_size - size + 1)):
                    size += len(chunk)
                    if size > initial.st_size:
                        raise ValueError("Local file exceeded bounded size: " + destination.name)
                    h.update(chunk)
                    output.write(chunk)
            actual = {"bytes": size, "sha256": h.hexdigest()}
            if (size != initial.st_size or (expected is not None and actual != expected)
                    or digest(destination) != actual):
                raise ValueError("Local file hash/size mismatch: " + destination.name)
            complete = True
        finally:
            if not complete:
                destination.unlink(missing_ok=True)


def copy_verified(source, destination, expected):
    stage_local_snapshot(source, destination, limit=expected["bytes"], expected=expected)


def extract_verified(archive, destination, expected):
    name = "Web/SingleThreaded/" + destination.name
    matches = [i for i in archive.infolist() if i.filename == name]
    if len(matches) != 1 or matches[0].file_size != expected["bytes"]:
        raise ValueError("Missing, duplicate or wrong-sized build entry: " + name)
    data = archive.read(matches[0])
    if len(data) != expected["bytes"] or hashlib.sha256(data).hexdigest() != expected["sha256"]:
        raise ValueError("Build entry hash/size mismatch: " + name)
    destination.write_bytes(data)


def acquire_identity(destination, local_identity=None, *, use_local_build=False):
    url = BASE + "graphics-builds.json"
    if local_identity:
        stage_local_snapshot(local_identity, destination, limit=256 * 1024)
    else:
        use_receipt = use_local_build
        if not use_receipt:
            try:
                receive(url, destination, limit=256 * 1024)
            except urllib.error.HTTPError as error:
                if not exact_endpoint_missing(error, url):
                    raise
                print(f"Pinned identity endpoint returned HTTP {error.code}; using prior canonical content-ID receipt, not a new runtime.", flush=True)
                use_receipt = True
        if use_receipt:
            receipt = pinned_identity_receipt()
            validate_identity(receipt)
            with destination.open("x", encoding="utf-8") as stream:
                stream.write(json.dumps(receipt, indent=2) + "\n")
            print("Using previously pinned identity metadata; all runtime bytes still require verification.", flush=True)
    return validate_identity(json.loads(destination.read_text(encoding="utf-8")))


def acquire_core(stage, runtime, identity, local_build=None, local_core=None):
    def from_archive(path):
        with zipfile.ZipFile(path) as archive:
            for name in CORE:
                extract_verified(archive, runtime / name, identity["runtime"][name])

    if local_build is not None and local_core is not None:
        raise ValueError("Local build archive and local core directory are mutually exclusive")
    if local_core is not None:
        if not stat.S_ISDIR(local_core.lstat().st_mode):
            raise ValueError("Local core must be an explicit regular directory, not a symlink")
        # The caller deliberately selected a previously acquired directory.
        # Never search the disk or accept a partial directory by downloading
        # replacements. Only the five official pinned files are copied.
        for name in CORE:
            copy_verified(local_core / name, runtime / name, identity["runtime"][name])
        return
    if local_build:
        # Keep exactly the recorded original archive size and parse only the
        # private stable snapshot. Every consumed ZIP member remains pinned.
        archive_path = stage / "local-build-164.zip"
        stage_local_snapshot(local_build, archive_path, limit=BUILD_BYTES, exact_bytes=BUILD_BYTES)
        try:
            from_archive(archive_path)
        finally:
            archive_path.unlink(missing_ok=True)
        return
    for name in CORE:
        spec = identity["runtime"][name]
        url = BASE + "st/" + name
        try:
            receive(url, runtime / name, limit=spec["bytes"], expected=spec)
        except urllib.error.HTTPError as error:
            if not exact_endpoint_missing(error, url):
                raise
            # This is the same official build #164 archive previously acquired,
            # NOT another build or a mirror. It is temporary, bounded by the
            # observed archive size, and every consumed member's size/CRC/SHA
            # is checked by extract_verified. No trust in unused ZIP members.
            print(f"Pinned individual file {name} returned HTTP {error.code}; trying the previously verified same-build archive URL.", flush=True)
            archive_path = stage / "build-164.zip"
            try:
                try:
                    receive(BUILD_URL, archive_path, limit=BUILD_BYTES)
                except urllib.error.HTTPError as archive_error:
                    if not exact_endpoint_missing(archive_error, BUILD_URL):
                        raise
                    raise RuntimeError("Exact official build #164 files and archive are unavailable; restore the previously acquired local --local-build archive or exact --local-core directory. No alternative runtime accepted.") from archive_error
                if archive_path.stat().st_size != BUILD_BYTES:
                    raise ValueError("Official build archive size differs from previous receipt")
                from_archive(archive_path)
            finally:
                archive_path.unlink(missing_ok=True)
            return


def acquire(out, local_root, local_build=None, local_identity=None, local_fsfs=None, *, local_core=None):
    if local_build is not None and local_core is not None:
        raise ValueError("Local build archive and local core directory are mutually exclusive")
    out = out.resolve()
    if out.exists():
        raise ValueError("Choose a new output directory outside the repository")
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="ccg-boxedwine-", dir=out.parent) as temp:
        stage = Path(temp)
        runtime = stage / "runtime"
        runtime.mkdir()
        identity = acquire_identity(stage / "upstream-identity.json", local_identity,
                                    use_local_build=local_build is not None or local_core is not None)
        entries = []
        acquire_core(stage, runtime, identity, local_build, local_core)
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
            copy_verified(local_root, runtime / ROOT_NAME, ROOT)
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
    core_sources = parser.add_mutually_exclusive_group()
    core_sources.add_argument("--local-build", type=Path)
    core_sources.add_argument("--local-core", type=Path,
                              help="Previously acquired directory containing all five exact official core files; no core network requests")
    parser.add_argument("--local-identity", type=Path)
    parser.add_argument("--local-fsfs", type=Path)
    args = parser.parse_args()
    # Never place binaries in the CCG Git working tree.
    repo = Path(__file__).resolve().parents[1]
    if args.output.resolve().is_relative_to(repo):
        parser.error("Choose an output outside the CCG repository")
    acquire(args.output, args.local_root, args.local_build, args.local_identity, args.local_fsfs, local_core=args.local_core)


if __name__ == "__main__":
    main()
