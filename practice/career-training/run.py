"""Run an explicit milestone, retaining prior milestones' checks."""
import argparse
import importlib
import json
import platform
import tempfile
from pathlib import Path
from oracle import cases


def run(target="learner", milestone=1):
    module = importlib.import_module(target)
    checks = []
    with tempfile.TemporaryDirectory(prefix="release-ledger-") as directory:
        for phase, name, check in cases(module, directory):
            if phase > milestone:
                continue
            try:
                check()
                item = {"id":name,"passed":True,"detail":"Observed behavior matches the fixture contract."}
            except Exception as exc:
                item = {"id":name,"passed":False,"detail":f"{type(exc).__name__}: {exc}"}
            checks.append(item)
    return {"format":"career-lab-report","version":1,"target":target,
            "milestone":milestone,"environment":f"Python {platform.python_version()} / {platform.system()}",
            "passed":all(check["passed"] for check in checks),"checks":checks}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target", choices=["learner","reference"], default="learner")
    parser.add_argument("--milestone", type=int, choices=range(1,7), default=1)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    result = run(args.target,args.milestone)
    print(json.dumps(result,ensure_ascii=False,indent=2))
    if args.output:
        args.output.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    raise SystemExit(0 if result["passed"] else 1)
