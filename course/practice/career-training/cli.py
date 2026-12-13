"""Operate the maintained database using your implementation."""
import argparse
import importlib
import json
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target", choices=["learner","reference"], default="learner")
    parser.add_argument("--db", type=Path, default=Path("ledger.sqlite3"))
    commands = parser.add_subparsers(dest="action",required=True)
    ingest = commands.add_parser("ingest",help="Atomically ingest JSONL events")
    ingest.add_argument("file",type=Path)
    summary = commands.add_parser("summary",help="Summarize one release by tenant")
    summary.add_argument("release")
    gate = commands.add_parser("gate",help="Compare two releases under a policy")
    gate.add_argument("baseline")
    gate.add_argument("candidate")
    gate.add_argument("--policy",type=Path,required=True)
    export = commands.add_parser("export",help="Write portable schema-2 JSONL")
    export.add_argument("file",type=Path)
    args = parser.parse_args()
    ledger = importlib.import_module(args.target).ReleaseLedger(args.db)
    try:
        if args.action == "ingest":
            events=[json.loads(line) for line in args.file.read_text(encoding="utf-8").splitlines() if line.strip()]
            result={"inserted":ledger.append_batch(events)}
        elif args.action == "summary":
            result=ledger.summarize(args.release)
        elif args.action == "gate":
            result=ledger.release_gate(args.baseline,args.candidate,json.loads(args.policy.read_text(encoding="utf-8")))
        else:
            events=ledger.export_events()
            args.file.write_text("".join(json.dumps(row,ensure_ascii=False)+"\n" for row in events),encoding="utf-8")
            result={"exported":len(events),"path":str(args.file)}
        print(json.dumps({"target":args.target,"result":result},ensure_ascii=False,indent=2))
        return 2 if args.action == "gate" and not result["ready"] else 0
    finally:
        ledger.close()


if __name__ == "__main__":
    raise SystemExit(main())
