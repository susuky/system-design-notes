import argparse
from datetime import datetime,timezone
import importlib
import json
from pathlib import Path
import tempfile
import time
from checks import CHECKS

def evaluate(module):
    api=importlib.import_module(module)
    checks=[]
    started=time.perf_counter()
    for name,check in CHECKS:
        try:
            with tempfile.TemporaryDirectory() as directory:check(api,module,directory)
            checks.append({"name":name,"passed":True,"detail":"behavior verified"})
        except Exception as error:
            checks.append({"name":name,"passed":False,"detail":type(error).__name__+": "+str(error)})
    return {"format":"course-capstone-result","version":1,"project":"reliable-worker","course":"sd",
            "implementation":module,"seed":0,"generatedAt":datetime.now(timezone.utc).isoformat(),
            "checks":checks,"passed":all(item["passed"] for item in checks),
            "metrics":{"elapsed_seconds":time.perf_counter()-started}}

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--module",default="starter")
    parser.add_argument("--report")
    args=parser.parse_args()
    result=evaluate(args.module);payload=json.dumps(result,indent=2)
    print(payload)
    if args.report:Path(args.report).write_text(payload+"\n",encoding="utf-8")
    raise SystemExit(0 if result["passed"] else 1)
