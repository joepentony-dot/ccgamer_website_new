#!/usr/bin/env python3
"""Acquire *only* the official, non-JIT Boxedwine master build 164.

Downloads and verifies runtime bytes; never executes them, downloads games,
uploads artifacts, or reads an original game directory. The resulting manifest
is a byte-identity record, not an independent security/licence/gameplay review.
Run outside the repository. A previously acquired Wine root, exact official
archive or explicitly selected verified individual core files may be reused.
A separate opt-in read-only archive locator checks the existing private
resumption pins without acquiring, launching, or extracting anything. A
separate explicit POSIX private backup mode can preserve the exact recorded
runtime and independently pinned original checkpoint locally, never uploaded.
An explicit confirmation mode can resynchronise an already-existing exact
private backup after an interrupted successful link, without copying it.
An explicit private restore mode re-verifies every recovered file and never
extracts archive-controlled paths or launches the recovered program.
"""
import argparse
from contextlib import ExitStack
import hashlib
import http.client
import json
import os
import re
import secrets
import stat
import struct
import tempfile
import time
import urllib.error
import urllib.request
import zipfile
import zlib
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



# A private backup/export may contain the missing exact files under arbitrary
# member names. The normal named-folder verifier and the renamed loose-file
# locator cannot discover such members. This is a read-only recovery receipt,
# not an archive extraction service or a replacement runtime acquisition path.
RESUMPTION_ARCHIVE_LIMIT = 384 * 1024 * 1024
RESUMPTION_INSPECTION_BUDGET = 512 * 1024 * 1024
RESUMPTION_DIRECTORY_LIMIT = 4 * 1024 * 1024
RESUMPTION_MEMBER_LIMIT = 4096


def bounded_resumption_directory(stream, size):
    # Check an ordinary single-disk ZIP's EOCD before ZipFile reads the central
    # directory into memory. Reject ZIP64, appended data and multi-disk input;
    # the private recovery tool has no reason to accept huge exotic archives.
    tail_size = min(size, 65535 + 22)
    stream.seek(size - tail_size)
    tail = stream.read(tail_size)
    offset = tail.rfind(b"PK\x05\x06")
    if offset < 0 or offset + 22 > len(tail):
        raise ValueError("Not a complete ordinary ZIP")
    disk, start, count_disk, count, length, directory, comment = struct.unpack_from(
        "<4H2IH", tail, offset + 4)
    end = size - tail_size + offset
    if (offset + 22 + comment != len(tail) or disk or start
            or count_disk != count or count > RESUMPTION_MEMBER_LIMIT
            or length > RESUMPTION_DIRECTORY_LIMIT or directory + length != end):
        raise ValueError("Archive directory exceeds recovery bounds")
    if end >= 20:
        stream.seek(end - 20)
        if stream.read(4) == b"PK\x06\x07":
            raise ValueError("ZIP64 is not supported by private recovery")
    return count, directory


class BoundedResumptionArchive:
    """Keep ZIP parser requests bounded even if the opened file changes.

    The EOCD is checked separately, but ZipFile reads it again. Never allow
    a later declaration to grow a read/seek beyond the original byte bounds.
    """
    def __init__(self, stream, size):
        self.stream = stream
        self.size = size

    def tell(self):
        return self.stream.tell()

    def seekable(self):
        return True

    def seek(self, offset, whence=os.SEEK_SET):
        if whence == os.SEEK_CUR:
            offset += self.tell()
        elif whence == os.SEEK_END:
            offset += self.size
        elif whence != os.SEEK_SET:
            raise ValueError("Invalid ZIP seek")
        if not 0 <= offset <= self.size:
            raise ValueError("ZIP seek outside opened bounds")
        return self.stream.seek(offset)

    def read(self, amount=-1):
        remaining = self.size - self.tell()
        if amount < 0:
            amount = remaining
        if amount > RESUMPTION_DIRECTORY_LIMIT or not 0 <= remaining:
            raise ValueError("ZIP read exceeds recovery bound")
        return self.stream.read(min(amount, remaining))


def hash_resumption_member(archive, entry):
    h = hashlib.sha256()
    remaining = entry.file_size
    with archive.open(entry, "r") as stream:
        while remaining:
            chunk = stream.read(min(1024 * 1024, remaining))
            if not chunk:
                raise ValueError("Incomplete ZIP member")
            remaining -= len(chunk)
            h.update(chunk)
        # Reading through EOF verifies the member CRC as well as exact size.
        if stream.read(1):
            raise ValueError("Oversized ZIP member")
    return h.hexdigest()


def recorded_resumption_manifest():
    # Only the existing seven-member 220ms candidate qualifies. No caller
    # override and no automatic creation of pins from supplied bytes.
    manifest_path = (Path(__file__).resolve().parents[1] / "docs/ai-work/"
                     "colditz-boxedwine-164-keypad-audio220-candidate.json")
    return json.loads(manifest_path.read_text())


def locate_resumption_archive(source, checkpoint_sha):
    if not isinstance(checkpoint_sha, str) or not SHA.fullmatch(checkpoint_sha):
        raise ValueError("An independently recorded checkpoint SHA-256 is required")
    recorded = recorded_resumption_manifest()
    runtime = [{**item, "matches": []} for item in recorded["files"]]
    checkpoint = {"size": 100202, "sha256": checkpoint_sha, "matches": []}
    pins = runtime + [checkpoint]
    sizes = {pin["size"] for pin in pins}
    report = {"variant": recorded["variant"], "status": "unavailable",
              "allPinsLocated": False, "runtime": runtime,
              "checkpoint": checkpoint, "candidates": []}
    # Compare opened descriptor and selected path before and after inspection.
    # The report never contains filenames, paths, member data or exception text.
    def identity(info):
        return (info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns, info.st_ctime_ns)

    try:
        if ".." in Path(source).parts:
            return report
        path = Path(os.path.abspath(source))
        initial = path.lstat()
        if (not stat.S_ISREG(initial.st_mode) or path.resolve(strict=True) != path
                or not 0 < initial.st_size <= RESUMPTION_ARCHIVE_LIMIT):
            return report
        flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0) | getattr(os, "O_BINARY", 0)
        with os.fdopen(os.open(path, flags), "rb") as stream:
            opened = os.fstat(stream.fileno())
            if (not stat.S_ISREG(opened.st_mode) or identity(opened) != identity(initial)
                    or path.resolve(strict=True) != path or identity(path.lstat()) != identity(opened)):
                return report
            count, directory = bounded_resumption_directory(stream, opened.st_size)
            attempted = 0
            candidates = []
            matches = [[] for _ in pins]
            with zipfile.ZipFile(BoundedResumptionArchive(stream, opened.st_size)) as archive:
                entries = archive.infolist()
                if len(entries) != count:
                    raise ValueError("ZIP count mismatch")
                for index, entry in enumerate(entries, 1):
                    if entry.file_size not in sizes:
                        continue
                    result = {"member": index, "status": "unverified"}
                    candidates.append(result)
                    mode = (entry.external_attr >> 16) if entry.create_system == 3 else 0
                    if (entry.is_dir() or stat.S_IFMT(mode) not in (0, stat.S_IFREG)
                            or entry.flag_bits & 1 or entry.compress_type not in
                            (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED)
                            or entry.header_offset < 0 or entry.header_offset + entry.compress_size > directory):
                        result["status"] = "unsafe"
                        continue
                    # Bound compressed as well as expanded work. A failed
                    # candidate spends its budget, and no partial digest counts.
                    charge = max(entry.file_size, entry.compress_size)
                    if attempted + charge > RESUMPTION_INSPECTION_BUDGET:
                        result["status"] = "budget-limit"
                        continue
                    attempted += charge
                    try:
                        actual = hash_resumption_member(archive, entry)
                    except (OSError, ValueError, RuntimeError, EOFError, zipfile.BadZipFile, zlib.error):
                        continue
                    found = [i for i, pin in enumerate(pins)
                             if pin["size"] == entry.file_size and pin["sha256"] == actual]
                    for i in found:
                        matches[i].append(index)
                    result["status"] = "matched" if found else "digest-mismatch"
            final = os.fstat(stream.fileno())
            if (identity(final) != identity(opened) or path.resolve(strict=True) != path
                    or identity(path.lstat()) != identity(opened)):
                return report
            # Publish observations only after the entire opened archive remained
            # unchanged. The member numbers refer to central-directory order.
            for pin, located in zip(pins, matches):
                pin["matches"] = located
            report.update(status="inspected", allPinsLocated=all(matches), candidates=candidates)
    except (OSError, ValueError, RuntimeError, EOFError, zipfile.BadZipFile, struct.error, zlib.error):
        pass
    return report



def _resumption_path(value):
    path = Path(value)
    if ".." in path.parts:
        raise ValueError("Select a canonical private path without aliases")
    path = Path(os.path.abspath(path))
    if path.resolve(strict=True) != path:
        raise ValueError("Select a canonical private path without aliases")
    return path


def _resumption_identity(info):
    return (info.st_dev, info.st_ino, info.st_mode, info.st_size,
            info.st_mtime_ns, info.st_ctime_ns)


def _write_resumption_member(archive, source, name, pin):
    """Copy only a bounded, unchanged, independently pinned local member."""
    source = _resumption_path(source)
    before = source.lstat()
    if not stat.S_ISREG(before.st_mode) or before.st_size != pin["size"]:
        raise ValueError("Private resumption input is not an exact-sized regular file")
    identity = _resumption_identity(before)
    flags = os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK
    with os.fdopen(os.open(source, flags), "rb") as stream:
        if (_resumption_identity(os.fstat(stream.fileno())) != identity
                or _resumption_identity(source.lstat()) != identity):
            raise ValueError("Private resumption input changed before reading")
        h = hashlib.sha256()
        remaining = pin["size"]
        info = zipfile.ZipInfo(name)
        info.create_system = 3
        info.external_attr = (stat.S_IFREG | 0o600) << 16
        # The Wine root is already compressed. Stored entries avoid expensive
        # recompression and make CPU/memory/disk use predictable.
        with archive.open(info, "w") as member:
            while remaining:
                chunk = stream.read(min(1024 * 1024, remaining))
                if not chunk:
                    raise ValueError("Incomplete private resumption input")
                remaining -= len(chunk)
                h.update(chunk)
                member.write(chunk)
        if (stream.read(1) or h.hexdigest() != pin["sha256"]
                or _resumption_identity(os.fstat(stream.fileno())) != identity
                or _resumption_identity(source.lstat()) != identity
                or source.resolve(strict=True) != source):
            raise ValueError("Private resumption input changed or failed its recorded digest")


def backup_recorded_resumption(runtime, checkpoint, checkpoint_sha, destination):
    """Explicit local-only portable backup. No acquisition, launch or relocation.

    The operator must choose a durable private destination outside the checkout.
    This cannot make missing bytes available or certify runtime/asset rights.
    """
    if os.name != "posix":
        raise ValueError("Private backup requires the POSIX rehearsal host")
    if not isinstance(checkpoint_sha, str) or not SHA.fullmatch(checkpoint_sha):
        raise ValueError("An independently recorded checkpoint SHA-256 is required")
    runtime = _resumption_path(runtime)
    checkpoint = _resumption_path(checkpoint)
    if not runtime.is_dir():
        raise ValueError("Select the existing private runtime directory")
    destination = Path(destination)
    if ".." in destination.parts or destination.suffix.lower() != ".zip":
        raise ValueError("Select a new private ZIP without aliases")
    parent = _resumption_path(destination.parent)
    destination = parent / destination.name
    repo = Path(__file__).resolve().parents[1]
    if parent == repo or repo in parent.parents:
        raise ValueError("Never place the private backup in the CCG checkout")
    original_parent = parent.stat()

    def private_directory(info):
        return (stat.S_ISDIR(info.st_mode) and info.st_uid == os.getuid()
                and info.st_mode & 0o077 == 0 and os.path.samestat(original_parent, info))

    if not private_directory(original_parent):
        raise ValueError("Choose an existing owned private directory (0700)")
    if destination.exists() or destination.is_symlink():
        raise FileExistsError("Refusing to replace an existing private backup")

    recorded = recorded_resumption_manifest()
    pins = recorded["files"]
    names = (*CORE, "fsfs.js", ROOT_NAME)
    if (len(pins) != len(names) or {pin["path"] for pin in pins} != set(names)
            or any(type(pin["size"]) is not int or pin["size"] <= 0
                   or not SHA.fullmatch(pin["sha256"]) for pin in pins)
            or sum(pin["size"] for pin in pins) + 100202 + 65536 > RESUMPTION_ARCHIVE_LIMIT):
        raise ValueError("Invalid recorded resumption bundle")
    directory_fd = os.open(parent, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    stage = ".colditz-resumption-" + secrets.token_hex(16)
    staged = False
    owned_stage = None

    def assert_directory():
        if (parent.resolve(strict=True) != parent
                or not private_directory(os.fstat(directory_fd))
                or not private_directory(parent.lstat())):
            raise ValueError("Private backup destination changed")

    try:
        assert_directory()
        fd = os.open(stage, os.O_RDWR | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW,
                     0o600, dir_fd=directory_fd)
        staged = True
        owned_stage = os.fstat(fd)
        with os.fdopen(fd, "w+b") as stream:
            os.fchmod(stream.fileno(), 0o600)
            with zipfile.ZipFile(stream, "w", allowZip64=False) as archive:
                for pin in pins:
                    _write_resumption_member(archive, runtime / pin["path"],
                                             "runtime/" + pin["path"], pin)
                _write_resumption_member(archive, checkpoint, "checkpoint.sav",
                                         {"size": 100202, "sha256": checkpoint_sha})
            stream.flush()
            os.fsync(stream.fileno())
            stage_info = os.fstat(stream.fileno())
        # Reuse the existing independent bounded CRC/size/SHA archive locator.
        # Do not link a partial or mismatched staging archive into the final name.
        assert_directory()
        result = locate_resumption_archive(parent / stage, checkpoint_sha)
        named_stage = os.stat(stage, dir_fd=directory_fd, follow_symlinks=False)
        if (not result["allPinsLocated"]
                or _resumption_identity(named_stage) != _resumption_identity(stage_info)):
            raise ValueError("Private staged backup failed exact archive readback")
        assert_directory()
        os.link(stage, destination.name, src_dir_fd=directory_fd,
                dst_dir_fd=directory_fd, follow_symlinks=False)
        # A completed link is never silently removed on later uncertainty.
        # Keep the private file for explicit inspection if final verification fails.
        if not os.path.samestat(owned_stage, os.stat(stage, dir_fd=directory_fd,
                                                    follow_symlinks=False)):
            raise ValueError("Private staging name changed after linking")
        os.unlink(stage, dir_fd=directory_fd)
        staged = False
        os.fsync(directory_fd)
        assert_directory()
        final = os.stat(destination.name, dir_fd=directory_fd, follow_symlinks=False)
        if (not os.path.samestat(stage_info, final) or final.st_size != stage_info.st_size
                or not stat.S_ISREG(final.st_mode) or stat.S_IMODE(final.st_mode) != 0o600
                or final.st_uid != os.getuid()):
            raise ValueError("Private final backup identity changed")
        receipt = locate_resumption_archive(destination, checkpoint_sha)
        if (not receipt["allPinsLocated"]
                or _resumption_identity(os.stat(destination.name, dir_fd=directory_fd,
                                                follow_symlinks=False)) != _resumption_identity(final)):
            raise ValueError("Private final backup failed exact readback")
        assert_directory()
        return receipt
    finally:
        try:
            if staged and owned_stage is not None:
                try:
                    named = os.stat(stage, dir_fd=directory_fd, follow_symlinks=False)
                    if os.path.samestat(owned_stage, named):
                        os.unlink(stage, dir_fd=directory_fd)
                except FileNotFoundError:
                    pass
        finally:
            os.close(directory_fd)


def confirm_recorded_resumption_backup(source, checkpoint_sha):
    """Explicitly verify/sync a previously selected existing portable backup.

    A failed post-link operation may leave a complete archive. Do not repeat
    the write or accept a mere existing filename as success. Require a private
    canonical archive, no remaining hard-link alias, the actual eight pinned
    canonical members, and successful file/directory sync. Never alter the
    archive or remove aliases. This is not browser, game or rights evidence.
    """
    if os.name != "posix":
        raise ValueError("Private backup confirmation requires the POSIX rehearsal host")
    if not isinstance(checkpoint_sha, str) or not SHA.fullmatch(checkpoint_sha):
        raise ValueError("An independently recorded checkpoint SHA-256 is required")
    source = _resumption_path(source)
    parent = source.parent
    repo = Path(__file__).resolve().parents[1]
    if source.suffix.lower() != ".zip" or parent == repo or repo in parent.parents:
        raise ValueError("Select an existing private ZIP outside the CCG checkout")
    parent_info = parent.lstat()
    initial = source.lstat()
    identity = _resumption_identity(initial)

    def private_directory(info):
        return (stat.S_ISDIR(info.st_mode) and info.st_uid == os.getuid()
                and stat.S_IMODE(info.st_mode) == 0o700
                and os.path.samestat(parent_info, info))

    def private_archive(info):
        return (stat.S_ISREG(info.st_mode) and info.st_uid == os.getuid()
                and stat.S_IMODE(info.st_mode) == 0o600 and info.st_nlink == 1
                and 0 < info.st_size <= RESUMPTION_ARCHIVE_LIMIT
                and _resumption_identity(info) == identity)

    if not private_directory(parent_info) or not private_archive(initial):
        raise ValueError("Select an owned private backup with no unresolved staging alias")
    with ExitStack() as stack:
        directory_fd = os.open(parent, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        stack.callback(os.close, directory_fd)
        stream = stack.enter_context(os.fdopen(os.open(source.name,
            os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=directory_fd), "rb"))

        def check():
            if (source.resolve(strict=True) != source
                    or not private_directory(parent.lstat())
                    or not private_directory(os.fstat(directory_fd))
                    or not private_archive(os.fstat(stream.fileno()))
                    or not private_archive(os.stat(source.name, dir_fd=directory_fd,
                                                    follow_symlinks=False))):
                raise ValueError("Private backup or its destination changed during confirmation")

        check()
        receipt = locate_resumption_archive(source, checkpoint_sha)
        if not receipt["allPinsLocated"]:
            raise ValueError("Existing private backup lacks exact recorded pins")
        check()
        # Confirmation is for the actual portable writer format. The separate
        # generic locator/restore can inspect renamed archive members instead.
        count, _ = bounded_resumption_directory(stream, initial.st_size)
        with zipfile.ZipFile(BoundedResumptionArchive(stream, initial.st_size)) as archive:
            names = archive.namelist()
            expected = {"runtime/" + pin["path"]: pin["matches"] for pin in receipt["runtime"]}
            expected["checkpoint.sav"] = receipt["checkpoint"]["matches"]
            if (count != len(expected) or len(names) != count or set(names) != set(expected)
                    or any(index not in expected[name] for index, name in enumerate(names, 1))):
                raise ValueError("Existing private backup is not the exact portable archive layout")
        check()
        os.fsync(stream.fileno())
        os.fsync(directory_fd)
        check()
    return {**receipt, "backupConfirmed": True}


def restore_recorded_resumption(source, checkpoint_sha, destination):
    """Restore only the exact reviewed runtime and independently pinned save.

    This is an explicit local POSIX operation. The chosen destination MUST be
    a new directory in private durable storage outside the checkout. On an
    interruption after exclusive creation, leave the private directory for
    inspection; never overwrite it or claim successful recovery.
    """
    if os.name != "posix":
        raise ValueError("Private restoration requires the POSIX rehearsal host")
    if not isinstance(checkpoint_sha, str) or not SHA.fullmatch(checkpoint_sha):
        raise ValueError("An independently recorded checkpoint SHA-256 is required")
    source = _resumption_path(source)
    source_info = source.lstat()
    source_identity = _resumption_identity(source_info)
    if (not stat.S_ISREG(source_info.st_mode)
            or not 0 < source_info.st_size <= RESUMPTION_ARCHIVE_LIMIT):
        raise ValueError("Select a bounded regular private ZIP")
    destination = Path(destination)
    if ".." in destination.parts or not destination.name:
        raise ValueError("Select a new private directory without aliases")
    parent = _resumption_path(destination.parent)
    destination = parent / destination.name
    repo = Path(__file__).resolve().parents[1]
    if parent == repo or repo in parent.parents:
        raise ValueError("Never restore private runtime/save bytes into the CCG checkout")
    parent_info = parent.lstat()

    def private_directory(info, original):
        return (stat.S_ISDIR(info.st_mode) and info.st_uid == os.getuid()
                and stat.S_IMODE(info.st_mode) == 0o700
                and os.path.samestat(original, info))

    if not private_directory(parent_info, parent_info):
        raise ValueError("Choose an existing owned private directory (0700)")
    if destination.exists() or destination.is_symlink():
        raise FileExistsError("Refusing to replace an existing private directory")

    recorded = recorded_resumption_manifest()
    pins = recorded["files"]
    names = (*CORE, "fsfs.js", ROOT_NAME)
    if (len(pins) != len(names) or {pin["path"] for pin in pins} != set(names)
            or any(type(pin["size"]) is not int or pin["size"] <= 0
                   or not SHA.fullmatch(pin["sha256"]) for pin in pins)
            or sum(pin["size"] for pin in pins) + 100202 + 65536 > RESUMPTION_ARCHIVE_LIMIT):
        raise ValueError("Invalid recorded resumption bundle")
    # No output at all for incomplete/mismatching input. Member numbers refer
    # to the inspected central directory; no member pathname becomes a path.
    receipt = locate_resumption_archive(source, checkpoint_sha)
    if not receipt["allPinsLocated"]:
        raise ValueError("Private backup lacks one or more exact recorded pins")
    if (source.resolve(strict=True) != source
            or _resumption_identity(source.lstat()) != source_identity):
        raise ValueError("Private backup changed after location")
    if ([{k: item[k] for k in ("path", "size", "sha256")} for item in receipt["runtime"]] != pins
            or receipt["checkpoint"]["size"] != 100202
            or receipt["checkpoint"]["sha256"] != checkpoint_sha):
        raise ValueError("Located pins differ from the recorded manifest")
    output_pins = [(pin["path"], pin, item["matches"][0], True)
                   for pin, item in zip(pins, receipt["runtime"])]
    output_pins.append(("checkpoint.sav", {"size": 100202, "sha256": checkpoint_sha},
                        receipt["checkpoint"]["matches"][0], False))

    with ExitStack() as stack:
        def open_directory(name, dir_fd=None):
            fd = os.open(name, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=dir_fd)
            stack.callback(os.close, fd)
            return fd

        parent_fd = open_directory(parent)

        def check_parent():
            if (parent.resolve(strict=True) != parent
                    or not private_directory(os.fstat(parent_fd), parent_info)
                    or not private_directory(parent.lstat(), parent_info)):
                raise ValueError("Private restoration parent changed")

        source_stream = stack.enter_context(os.fdopen(
            os.open(source, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb"))

        def check_source():
            if (source.resolve(strict=True) != source
                    or _resumption_identity(source.lstat()) != source_identity
                    or _resumption_identity(os.fstat(source_stream.fileno())) != source_identity):
                raise ValueError("Private backup changed during restoration")

        check_parent()
        check_source()
        count, directory = bounded_resumption_directory(source_stream, source_info.st_size)
        archive = stack.enter_context(zipfile.ZipFile(
            BoundedResumptionArchive(source_stream, source_info.st_size)))
        entries = archive.infolist()
        if len(entries) != count:
            raise ValueError("ZIP count mismatch")
        selected = []
        for name, pin, index, runtime_member in output_pins:
            if not 1 <= index <= count:
                raise ValueError("Invalid recorded member number")
            entry = entries[index - 1]
            mode = (entry.external_attr >> 16) if entry.create_system == 3 else 0
            if (entry.file_size != pin["size"] or entry.is_dir()
                    or stat.S_IFMT(mode) not in (0, stat.S_IFREG) or entry.flag_bits & 1
                    or entry.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED)
                    or entry.header_offset < 0 or entry.header_offset + entry.compress_size > directory):
                raise ValueError("Located member no longer meets its recorded bounds")
            selected.append((name, pin, entry, runtime_member))
        if sum(max(entry.file_size, entry.compress_size) for _, _, entry, _ in selected) > RESUMPTION_INSPECTION_BUDGET:
            raise ValueError("Restoration exceeds bounded inspection budget")
        check_source()
        check_parent()
        # mkdir is exclusive; we cannot replace another directory even if it
        # appears after location. Partial output is private and never trusted.
        os.mkdir(destination.name, mode=0o700, dir_fd=parent_fd)
        target_info = os.stat(destination.name, dir_fd=parent_fd, follow_symlinks=False)
        target_fd = open_directory(destination.name, parent_fd)
        check_parent()
        if (destination.resolve(strict=True) != destination
                or not private_directory(os.fstat(target_fd), target_info)
                or not private_directory(os.stat(destination.name, dir_fd=parent_fd,
                                                    follow_symlinks=False), target_info)):
            raise ValueError("New private directory changed before restoration")
        os.mkdir("runtime", mode=0o700, dir_fd=target_fd)
        runtime_info = os.stat("runtime", dir_fd=target_fd, follow_symlinks=False)
        runtime_fd = open_directory("runtime", target_fd)

        def check_outputs():
            check_parent()
            if (destination.resolve(strict=True) != destination
                    or not private_directory(os.fstat(target_fd), target_info)
                    or not private_directory(os.stat(destination.name, dir_fd=parent_fd,
                                                        follow_symlinks=False), target_info)
                    or not private_directory(os.fstat(runtime_fd), runtime_info)
                    or not private_directory(os.stat("runtime", dir_fd=target_fd,
                                                        follow_symlinks=False), runtime_info)):
                raise ValueError("Private restored directory changed")

        written = []
        for name, pin, entry, runtime_member in selected:
            check_outputs()
            check_source()
            fd = runtime_fd if runtime_member else target_fd
            with os.fdopen(os.open(name, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW,
                                   0o600, dir_fd=fd), "wb") as out:
                os.fchmod(out.fileno(), 0o600)
                remaining = pin["size"]
                h = hashlib.sha256()
                with archive.open(entry, "r") as member:
                    while remaining:
                        chunk = member.read(min(1024 * 1024, remaining))
                        if not chunk:
                            raise ValueError("Incomplete private backup member")
                        remaining -= len(chunk)
                        h.update(chunk)
                        out.write(chunk)
                    if member.read(1) or h.hexdigest() != pin["sha256"]:
                        raise ValueError("Private backup member failed exact readback")
                out.flush()
                os.fsync(out.fileno())
                info = os.fstat(out.fileno())
                if (not stat.S_ISREG(info.st_mode) or info.st_size != pin["size"]
                        or info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) != 0o600):
                    raise ValueError("Private recovered member has unexpected metadata")
                written.append((fd, name, pin, _resumption_identity(info)))
            check_source()

        # Independent readback of every named output by descriptor. A successful
        # receipt is about the verified local bytes, not rights or guest launch.
        for fd, name, pin, identity in written:
            check_outputs()
            with os.fdopen(os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK,
                                   dir_fd=fd), "rb") as restored:
                if _resumption_identity(os.fstat(restored.fileno())) != identity:
                    raise ValueError("Private restored member identity changed")
                remaining = pin["size"]
                h = hashlib.sha256()
                while remaining:
                    chunk = restored.read(min(1024 * 1024, remaining))
                    if not chunk:
                        raise ValueError("Incomplete restored member")
                    remaining -= len(chunk)
                    h.update(chunk)
                if (restored.read(1) or h.hexdigest() != pin["sha256"]
                        or _resumption_identity(os.fstat(restored.fileno())) != identity
                        or _resumption_identity(os.stat(name, dir_fd=fd, follow_symlinks=False)) != identity):
                    raise ValueError("Restored private file failed final verification")
        if (set(os.listdir(target_fd)) != {"checkpoint.sav", "runtime"}
                or set(os.listdir(runtime_fd)) != set(names)):
            raise ValueError("Unexpected contents in restored private directory")
        os.fsync(runtime_fd)
        os.fsync(target_fd)
        os.fsync(parent_fd)
        check_source()
        check_outputs()
        for fd, name, _, identity in written:
            if _resumption_identity(os.stat(name, dir_fd=fd, follow_symlinks=False)) != identity:
                raise ValueError("Private restored member changed after readback")
    return {"variant": recorded["variant"], "allPinsRestored": True,
            "runtime": len(pins), "checkpoint": {"size": 100202, "sha256": checkpoint_sha}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--output", type=Path)
    mode.add_argument("--locate-recorded-resumption-archive", nargs=2,
                      metavar=("ZIP", "CHECKPOINT_SHA256"),
                      help="Private read-only exact member locator; no extraction or network")
    mode.add_argument("--backup-recorded-resumption", nargs=4,
                      metavar=("RUNTIME_DIR", "CHECKPOINT", "CHECKPOINT_SHA256", "NEW_PRIVATE_ZIP"),
                      help="Explicit local-only exact backup to an owned private directory outside the checkout")
    mode.add_argument("--confirm-recorded-resumption-backup", nargs=2,
                      metavar=("EXISTING_PRIVATE_ZIP", "CHECKPOINT_SHA256"),
                      help="Recheck and sync an existing exact private portable ZIP without rewriting it")
    mode.add_argument("--restore-recorded-resumption", nargs=3,
                      metavar=("ZIP", "CHECKPOINT_SHA256", "NEW_PRIVATE_DIR"),
                      help="Restore exact locally verified pins to a new owned private directory outside the checkout")
    parser.add_argument("--local-root", type=Path)
    core_sources = parser.add_mutually_exclusive_group()
    core_sources.add_argument("--local-build", type=Path)
    core_sources.add_argument("--local-core", type=Path,
                              help="Previously acquired directory containing all five exact official core files; no core network requests")
    parser.add_argument("--local-identity", type=Path)
    parser.add_argument("--local-fsfs", type=Path)
    args = parser.parse_args()
    if args.confirm_recorded_resumption_backup:
        if any((args.local_root, args.local_build, args.local_core, args.local_identity, args.local_fsfs)):
            parser.error("Private backup confirmation cannot be combined with acquisition options")
        try:
            report = confirm_recorded_resumption_backup(*args.confirm_recorded_resumption_backup)
        except (OSError, ValueError, KeyError, TypeError, RuntimeError, EOFError,
                zipfile.BadZipFile, struct.error, zlib.error):
            parser.error("Private backup confirmation not verified; leave the existing archive untouched")
        print(json.dumps(report, indent=2))
        return 0
    if args.restore_recorded_resumption:
        if any((args.local_root, args.local_build, args.local_core, args.local_identity, args.local_fsfs)):
            parser.error("Private restoration cannot be combined with acquisition options")
        try:
            report = restore_recorded_resumption(*args.restore_recorded_resumption)
        except (OSError, ValueError, KeyError, TypeError, RuntimeError, EOFError,
                zipfile.BadZipFile, struct.error, zlib.error):
            parser.error("Private restoration not verified; any newly created directory remains private and must not be used until independently verified; select a new destination for retry")
        print(json.dumps(report, indent=2))
        return 0
    if args.backup_recorded_resumption:
        if any((args.local_root, args.local_build, args.local_core, args.local_identity, args.local_fsfs)):
            parser.error("Private backup cannot be combined with acquisition options")
        try:
            report = backup_recorded_resumption(*args.backup_recorded_resumption)
        except (OSError, ValueError, KeyError, TypeError, RuntimeError, zipfile.BadZipFile):
            parser.error("Private backup not verified; do not rely on any resulting file until independently located")
        print(json.dumps(report, indent=2))
        return 0
    if args.locate_recorded_resumption_archive:
        if any((args.local_root, args.local_build, args.local_core, args.local_identity, args.local_fsfs)):
            parser.error("Archive location cannot be combined with acquisition options")
        source, checkpoint_sha = args.locate_recorded_resumption_archive
        try:
            report = locate_resumption_archive(source, checkpoint_sha)
        except (OSError, ValueError, KeyError, TypeError):
            parser.error("Cannot inspect the recorded private resumption archive")
        print(json.dumps(report, indent=2))
        return 0 if report["allPinsLocated"] else 1
    # Never place binaries in the CCG Git working tree.
    repo = Path(__file__).resolve().parents[1]
    if args.output.resolve().is_relative_to(repo):
        parser.error("Choose an output outside the CCG repository")
    acquire(args.output, args.local_root, args.local_build, args.local_identity, args.local_fsfs, local_core=args.local_core)


if __name__ == "__main__":
    raise SystemExit(main())
