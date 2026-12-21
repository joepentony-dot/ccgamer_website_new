#!/usr/bin/env python3
"""Read-only Pages capacity qualification with the exact approved 448 assets."""
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

import yaml

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    "preload", ROOT / "scripts/verify-desktop-immersive-preload.py")
pre = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pre)

WORKFLOW = ".github/workflows/deploy-github-pages-omega-stable.yml"
IDE_LINE = "            --exclude='.vs/' " + chr(92) # YAML indentation is stripped below
APPROVED = "39f3ca1ffffaaef738c0c027af9e721d0b5b67b7"

def require(condition, message):
    if not condition:
        raise ValueError(message)

def git(root, *args):
    return subprocess.check_output(["git", *args], cwd=root)

def receipt_bytes(batch, approved):
    rows = [
        dict(slug=slug, sha256=approved[slug]["artworkSHA256"],
             bytes=approved[slug]["artworkBytes"])
        for slug in batch["slugs"]]
    return (json.dumps(dict(version=1, batch=batch["batch"],
                            activationAllowed=False, entries=rows),
                       indent=2, ensure_ascii=False) + "\n").encode()

def full_artwork(root, created):
    # Validate the real current preloads before synthesising only missing files
    # from the already-approved immutable Git object, not the live site.
    pre.verify(root)
    plan = pre.read(root / pre.PLAN)
    require(plan["sourceHead"] == APPROVED, "approved artwork identity changed")
    ledger = pre.read(root / pre.LEDGER)
    approved = {r["slug"]: r for r in ledger["manifest"]["entries"]}
    git(root, "cat-file", "-e", APPROVED + "^{commit}")
    for batch in plan["batches"]:
        receipt = root / ("docs/desktop-immersive-preloads/batch-" +
                          batch["batch"] + ".json")
        if receipt.exists():
            continue
        data = receipt_bytes(batch, approved)
        require(hashlib.sha256(data).hexdigest() == batch["receiptSHA256"],
                "reconstructed receipt is not the pinned approved receipt")
        for slug in batch["slugs"]:
            require(pre.SAFE.fullmatch(slug), "unsafe artwork slug")
            file = root / pre.ASSETS / slug / "overlay.webp"
            require(not file.exists() and not file.is_symlink(),
                    "would overwrite existing artwork")
            payload = git(root, "show", APPROVED + ":" +
                          file.relative_to(root).as_posix())
            row = approved[slug]
            require(len(payload) == row["artworkBytes"] and
                    hashlib.sha256(payload).hexdigest() == row["artworkSHA256"],
                    "approved source image differs")
            file.parent.mkdir(parents=True, exist_ok=True)
            created.append(file)
            file.write_bytes(payload)
        created.append(receipt)
        receipt.write_bytes(data)
    loaded = pre.verify(root)
    require(len(loaded) == 448, "full approved scope not represented")
    return loaded

def staged_files(root):
    result = {}
    for file in root.rglob("*"):
        name = file.relative_to(root).as_posix()
        if file.is_symlink():
            result[name] = ("symlink", os.readlink(file))
        elif file.is_file():
            with file.open("rb") as handle:
                result[name] = ("file", file.stat().st_size,
                                hashlib.file_digest(handle, "sha256").hexdigest())
    return result

def compare_maps(before, after, tracked):
    removed = set(before) - set(after)
    require(removed == tracked and bool(removed) and
            all(name.startswith(".vs/") for name in removed),
            "staging exclusion removed files beyond the tracked IDE directory")
    require(all(before[name][0] == "file" for name in removed),
            "unexpected non-file IDE entry")
    require({name: value for name, value in before.items()
             if name not in removed} == after,
            "retained staging paths or contents changed")
    return sum(before[name][1] for name in removed)

def stage_copy_comparison(root):
    # The real production staging block is exercised twice with Linux rsync.
    # The old variant is obtained by removing precisely the added line.
    workflow = yaml.safe_load((root / WORKFLOW).read_text())
    steps = [s for job in workflow["jobs"].values()
             for s in job.get("steps", []) if s.get("name") == pre.STEPS[0]]
    require(len(steps) == 1, "production staging block changed")
    corrected = steps[0]["run"]
    lines = corrected.splitlines(keepends=True)
    matches = [line for line in lines if line.strip() == IDE_LINE.strip()]
    require(len(matches) == 1, "expected exactly one .vs/ staging exclusion")
    original = "".join(line for line in lines if line != matches[0])
    require("--exclude='.vscode/'" in original and
            "--exclude='.idea/'" in original, "existing IDE exclusions missing")
    site = root / "_site"
    require(not site.exists() and not site.is_symlink(),
            "unexpected pre-existing staging path")
    try:
        subprocess.run(["bash", "-euo", "pipefail", "-c", original],
                       cwd=root, check=True)
        before = staged_files(site)
        shutil.rmtree(site)
        subprocess.run(["bash", "-euo", "pipefail", "-c", corrected],
                       cwd=root, check=True)
        after = staged_files(site)
        tracked = {name.decode() for name in
                   git(root, "ls-files", "-z", "--", ".vs/").split(b"\0")
                   if name}
        saved = compare_maps(before, after, tracked)
        print(f"Actual Linux staging comparison: {len(tracked)} IDE files, "
              f"{saved:,} bytes omitted; {len(after):,} retained files exact.",
              flush=True)
    finally:
        if site.exists():
            shutil.rmtree(site)

def main():
    require(os.environ.get("GITHUB_ACTIONS") == "true" and
            Path(os.environ.get("GITHUB_WORKSPACE", "/")).resolve() == ROOT,
            "disposable GitHub Actions checkout required")
    require(not git(ROOT, "status", "--porcelain", "--untracked-files=all"),
            "checkout not clean")
    created = []
    try:
        loaded = full_artwork(ROOT, created)
        stage_copy_comparison(ROOT)
        # Unmodified seven-step production rehearsal and strict site size gate.
        pre.stage(ROOT, loaded)
    finally:
        for file in reversed(created):
            file.unlink(missing_ok=True)
            if file.name == "overlay.webp":
                try:
                    file.parent.rmdir()
                except OSError:
                    pass
    require(not git(ROOT, "status", "--porcelain", "--untracked-files=all"),
            "qualification left checkout changes")
    print("Read-only capacity qualification passed; no deployment or activation.")

if __name__ == "__main__":
    main()
