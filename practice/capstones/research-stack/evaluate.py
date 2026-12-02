import argparse
from datetime import datetime, timezone
import importlib
import json
from pathlib import Path
import torch
from checks import CHECKS

def evaluate(module,seed):
    torch.set_num_threads(1)
    ops=importlib.import_module(module)
    checks=[]
    for name,check in CHECKS:
        try:
            check(ops,seed)
            checks.append({"name":name,"passed":True,"detail":"independent oracle / gradient property passed"})
        except Exception as error:
            checks.append({"name":name,"passed":False,"detail":type(error).__name__+": "+str(error)})
    return {"format":"course-capstone-result","version":1,"project":"research-stack","stage":"primitives","course":"sd",
            "implementation":module,"seed":seed,"generatedAt":datetime.now(timezone.utc).isoformat(),
            "checks":checks,"passed":all(item["passed"] for item in checks),
            "metrics":{"torch":torch.__version__,"device":"cpu","checks":len(checks)}}

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--module",default="starter")
    parser.add_argument("--seed",type=int,default=17)
    parser.add_argument("--report")
    args=parser.parse_args()
    result=evaluate(args.module,args.seed)
    payload=json.dumps(result,ensure_ascii=False,indent=2)
    print(payload)
    if args.report:Path(args.report).write_text(payload+"\n",encoding="utf-8")
    raise SystemExit(0 if result["passed"] else 1)
