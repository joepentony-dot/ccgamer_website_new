#!/usr/bin/env python3
"""Run the existing Pages stage/validation shell steps, never deployment."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import yaml

STEPS=(
    "Stage public website only",
    "Build and validate canonical game, retro, genre and sitemap SEO",
    "Canonicalize first-paint public header shell",
    "Fail closed on C64 emulator links and game-page SEO parity",
    "Verify staged public features",
    "Guarantee GoatCounter on every staged HTML page",
    "Check published-site size",
)

def main():
    root=Path(__file__).resolve().parents[1]
    if os.environ.get("GITHUB_ACTIONS")!="true" or Path(os.environ.get("GITHUB_WORKSPACE","/")).resolve()!=root:
        raise RuntimeError("Only run in a disposable GitHub Actions checkout")
    staged=root/"_site"
    if staged.exists() or staged.is_symlink():
        raise RuntimeError("Disposable staging path must not already exist")
    workflow=yaml.safe_load((root/".github/workflows/deploy-github-pages-omega-stable.yml").read_text())
    job=workflow["jobs"]
    candidates=[j["steps"] for j in job.values() if "steps" in j and any(s.get("name")==STEPS[0] for s in j["steps"])]
    if len(candidates)!=1: raise RuntimeError("Production Pages staging job changed")
    steps=candidates[0]
    begin=next(i for i,s in enumerate(steps) if s.get("name")==STEPS[0])
    end=next(i for i,s in enumerate(steps) if s.get("name")==STEPS[-1])
    selected=steps[begin:end+1]
    if tuple(s.get("name") for s in selected)!=STEPS:
        raise RuntimeError("Production stage changed; reconcile before qualification")
    for step in selected:
        if "run" not in step or set(step)-{"name","run","shell"} or step.get("shell","bash")!="bash":
            raise RuntimeError("Unexpected production staging step configuration")
    try:
        for step in selected:
            print(f"Rehearsing production step: {step['name']}",flush=True)
            subprocess.run(["bash","-euo","pipefail","-c",step["run"]],cwd=root,check=True)
        original=(root/"emulator/c64/desktop-cabinets.json").read_bytes()
        if (staged/"emulator/c64/desktop-cabinets.json").read_bytes()!=original:
            raise RuntimeError("Staged manifest differs")
        manifest=json.loads(original)
        for row in manifest["entries"]:
            relative=Path("resources/images/emulator-cabinets")/row["slug"]/"overlay.webp"
            if hashlib.sha256((staged/relative).read_bytes()).hexdigest()!=row["artworkSHA256"]:
                raise RuntimeError(f"Staged cabinet bytes differ: {row['slug']}")
        total=int(subprocess.check_output(["du","-sb",str(staged)],text=True).split()[0])
        if total>=1_000_000_000: raise RuntimeError("Pages size limit exceeded")
        print(f"Actual staged public website: {total:,} bytes; all {len(manifest['entries'])} cabinet assets exact. No deployment.")
    finally:
        if staged.exists(): shutil.rmtree(staged)
    subprocess.run(["git","diff","--exit-code"],cwd=root,check=True)

if __name__=="__main__": main()
