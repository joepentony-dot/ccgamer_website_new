#!/usr/bin/env python3
"""Rehearse exact production staging, then inventory it without deployment."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import yaml

NAMES = (
    "Stage public website only",
    "Build and validate canonical game, retro, genre and sitemap SEO",
    "Canonicalize first-paint public header shell",
    "Fail closed on C64 emulator links and game-page SEO parity",
    "Verify staged public features",
    "Guarantee GoatCounter on every staged HTML page",
    "Check published-site size",
)

def main():
    root = Path(__file__).resolve().parents[1]
    if os.environ.get("GITHUB_ACTIONS") != "true" or Path(os.environ.get("GITHUB_WORKSPACE", "/")).resolve() != root:
        raise RuntimeError("Requires disposable Actions checkout")
    staged = root / "_site"
    if staged.exists() or staged.is_symlink():
        raise RuntimeError("Staging directory already exists")
    workflow = yaml.safe_load((root / ".github/workflows/deploy-github-pages-omega-stable.yml").read_text())
    jobs = [j["steps"] for j in workflow["jobs"].values() if "steps" in j and any(s.get("name") == NAMES[0] for s in j["steps"])]
    if len(jobs) != 1:
        raise RuntimeError("Unexpected staging job")
    steps = jobs[0]
    start = next(i for i,s in enumerate(steps) if s.get("name") == NAMES[0])
    selected = steps[start:start+len(NAMES)]
    if tuple(s.get("name") for s in selected) != NAMES:
        raise RuntimeError("Production staging sequence changed")
    for step in selected:
        if "run" not in step or set(step) - {"name","run","shell"} or step.get("shell","bash") != "bash":
            raise RuntimeError("Unexpected staging step")
    try:
        for step in selected:
            subprocess.run(["bash","-euo","pipefail","-c",step["run"]], cwd=root, check=True)
        report = Path(os.environ["RUNNER_TEMP"]) / "ccg-pages-storage.json"
        with report.open("w") as f:
            subprocess.run([sys.executable,str(root/"scripts/audit-pages-storage.py"),str(staged)],stdout=f,check=True)
        import json
        data=json.loads(report.read_text())
        print(json.dumps({k:v for k,v in data.items() if k not in ("duplicate_groups","dependency_reference_files")},indent=2))
        for token, paths in data["dependency_reference_files"].items():
            print(f"Reference token {token}: {len(paths)} files")
            for path in paths:
                if path.startswith(("data/lemon-cache/", "arcade/lost-sizzler/", "arcade/c64-dungeon-carnage/")):
                    continue
                print(f"  {path}")
        # Measure a reversible cache-only exclusion in disposable staging.
        cache = staged / "data/lemon-cache"
        external = [p for p in data["dependency_reference_files"]["lemon-cache"]
                    if not p.startswith("data/lemon-cache/")]
        print(f"Lemon cache external literal reference files: {len(external)}")
        for path in external:
            print(f"  EXTERNAL: {path}")
        # Exact reviewed CLI file only: its sole cache reference is an ignore entry.
        reviewed = staged / "tools/seo/seo-audit.js"
        import hashlib
        known_ignore_only = (external == ["tools/seo/seo-audit.js"]
            and reviewed.is_file()
            and hashlib.sha256(reviewed.read_bytes()).hexdigest() == hashlib.sha256((root / "tools/seo/seo-audit.js").read_bytes()).hexdigest()
            and reviewed.read_text().count("lemon-cache") == 1
            and "  'data/lemon-cache'," in reviewed.read_text()
            and "const IGNORE_DIRS = new Set([" in reviewed.read_text())
        if cache.is_dir() and not cache.is_symlink() and (not external or known_ignore_only):
            before = int(subprocess.check_output(["du","-sb",str(staged)],text=True).split()[0])
            shutil.rmtree(cache)
            for step in selected[1:]:
                subprocess.run(["bash","-euo","pipefail","-c",step["run"]],cwd=root,check=True)
            after = int(subprocess.check_output(["du","-sb",str(staged)],text=True).split()[0])
            print(f"Experimental cache exclusion: {before} -> {after} bytes; recovered {before-after} bytes. No deployment.")
        else:
            print("Cache exclusion experiment withheld: external references or missing directory.")
        print("Full inventory retained as a workflow artifact; no deployment.")
    finally:
        if staged.exists():
            shutil.rmtree(staged)
    subprocess.run(["git","diff","--exit-code"],cwd=root,check=True)

if __name__ == "__main__":
    main()
