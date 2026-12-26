#!/usr/bin/env python3
"""Read-only inventory of a completed Pages staging directory."""
import argparse
import collections
import hashlib
import json
from pathlib import Path

def dependency_inventory(root):
    """Literal reference leads, not proof of runtime reachability."""
    tokens = ("lost-sizzler", "c64-dungeon-carnage", "lemon-cache")
    result = {token: [] for token in tokens}
    suffixes = {".html", ".js", ".mjs", ".cjs", ".css", ".json", ".xml", ".webmanifest", ".svg", ".txt", ".map", ".wasm", ".data"}
    for p in sorted(root.rglob("*")):
        if p.is_symlink() or not p.is_file() or p.suffix.lower() not in suffixes:
            continue
        rel = p.relative_to(root).as_posix()
        raw = p.read_bytes().lower()
        for token in tokens:
            if token.encode() in raw:
                result[token].append(rel)
    return result

# Exact top-level development artifacts only. Originals remain tracked in Git.
DEVELOPMENT_EXCLUSIONS = ("github_repo.txt", "games/games-backup.json")
REFERENCE_SUFFIXES = {".html", ".js", ".mjs", ".cjs", ".css", ".json", ".xml",
                      ".webmanifest", ".svg", ".txt", ".map", ".wasm", ".data"}

def verify_development_exclusions(root):
    """Fail closed if an excluded artifact remains or a staged file references it."""
    for rel in DEVELOPMENT_EXCLUSIONS:
        path = root / rel
        if path.exists() or path.is_symlink():
            raise ValueError(f"Development artifact is still staged: {rel}")
    tokens = tuple(Path(rel).name.lower().encode() for rel in DEVELOPMENT_EXCLUSIONS)
    references = []
    for path in sorted(root.rglob("*")):
        if path.is_symlink() or not path.is_file() or path.suffix.lower() not in REFERENCE_SUFFIXES:
            continue
        content = path.read_bytes().lower()
        if any(token in content for token in tokens):
            references.append(path.relative_to(root).as_posix())
    if references:
        raise ValueError("Retained staged files reference development artifacts: " + ", ".join(references))
    return True

def legacy_pair_inventory(root):
    legacy = root / "arcade/lost-sizzler"
    canonical = root / "arcade/c64-dungeon-carnage"
    result = {"identical_bytes": 0, "identical_files": 0, "different": [], "legacy_only": [], "by_extension": {}}
    for p in sorted(legacy.rglob("*")):
        if not p.is_file() or p.is_symlink():
            continue
        rel = p.relative_to(legacy)
        other = canonical / rel
        if not other.is_file() or other.is_symlink():
            result["legacy_only"].append(rel.as_posix())
            continue
        with p.open("rb") as a, other.open("rb") as b:
            same = hashlib.file_digest(a, "sha256").digest() == hashlib.file_digest(b, "sha256").digest()
        if not same:
            result["different"].append(rel.as_posix())
            continue
        size = p.stat().st_size
        result["identical_bytes"] += size
        result["identical_files"] += 1
        ext = p.suffix.lower() or "(none)"
        result["by_extension"][ext] = result["by_extension"].get(ext, 0) + size
    return result

def audit(root):
    groups = collections.defaultdict(list)
    directories = collections.Counter()
    extensions = collections.Counter()
    total = 0
    largest = []
    for p in sorted(root.rglob("*")):
        if p.is_symlink() or not p.is_file():
            continue
        rel = p.relative_to(root).as_posix()
        size = p.stat().st_size
        total += size
        directories["/".join(rel.split("/")[:2]) if "/" in rel else "(root)"] += size
        extensions[p.suffix.lower() or "(none)"] += size
        largest.append((size, rel))
        if size:
            with p.open("rb") as f:
                digest = hashlib.file_digest(f, "sha256").hexdigest()
            groups[(size, digest)].append(rel)
    duplicates = [{"bytes_each": size, "sha256": digest, "paths": paths,
                   "theoretical_redundant_bytes": size * (len(paths)-1)}
                  for (size, digest), paths in groups.items() if len(paths)>1]
    duplicates.sort(key=lambda x: x["theoretical_redundant_bytes"], reverse=True)
    return {"file_bytes": total, "file_count": len(largest),
            "directories": directories.most_common(), "extensions": extensions.most_common(),
            "largest_files": sorted(largest, reverse=True)[:100],
            "duplicate_groups": duplicates,
            "dependency_reference_files": dependency_inventory(root),
            "legacy_pair_inventory": legacy_pair_inventory(root),
            "theoretical_duplicate_bytes": sum(x["theoretical_redundant_bytes"] for x in duplicates),
            "notice": "Identical bytes do not establish safe removal. Preserve URL and runtime contracts. File bytes exclude directory metadata."}

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("staged", type=Path)
    parser.add_argument("--verify-development-exclusions", action="store_true")
    args = parser.parse_args()
    if not args.staged.is_dir() or args.staged.is_symlink():
        parser.error("Provide an existing non-symlink staging directory")
    if args.verify_development_exclusions:
        try:
            verify_development_exclusions(args.staged)
        except ValueError as exc:
            parser.error(str(exc))
        print("Development-only artifact exclusion guard passed.")
    else:
        print(json.dumps(audit(args.staged), indent=2))
