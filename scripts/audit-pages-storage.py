#!/usr/bin/env python3
"""Read-only inventory of a completed Pages staging directory."""
import argparse
import collections
import hashlib
import json
from pathlib import Path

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
            "theoretical_duplicate_bytes": sum(x["theoretical_redundant_bytes"] for x in duplicates),
            "notice": "Identical bytes do not establish safe removal. Preserve URL and runtime contracts. File bytes exclude directory metadata."}

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("staged", type=Path)
    args = parser.parse_args()
    if not args.staged.is_dir() or args.staged.is_symlink():
        parser.error("Provide an existing non-symlink staging directory")
    print(json.dumps(audit(args.staged), indent=2))
