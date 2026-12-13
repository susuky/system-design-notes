"""Update the DSA course from the shared files maintained in this repository."""
from __future__ import annotations
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def sync(target, check=False):
    if (target / "course" / "build.py").is_file():
        target = target / "course"
    paths = json.loads((ROOT / "shared-files.json").read_text(encoding="utf-8"))["files"]
    changed = []
    for relative in paths:
        source, destination = ROOT / relative, target / relative
        content = source.read_bytes()
        if destination.is_file() and destination.read_bytes() == content:
            continue
        changed.append(relative)
        if not check:
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(content)
    return changed

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target", type=Path, default=(ROOT.parent.parent if ROOT.name == "course" else ROOT.parent) / "data-structures-algorithms-notes")
    parser.add_argument("--check", action="store_true", help="Report differences without changing either course")
    args = parser.parse_args()
    changed = sync(args.target.resolve(), args.check)
    print(json.dumps({"mode":"check" if args.check else "sync","changed":changed}, ensure_ascii=False))
    raise SystemExit(1 if args.check and changed else 0)
