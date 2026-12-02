import argparse
import importlib
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parent

def load():
    return json.loads((ROOT/"dataset.json").read_text(encoding="utf-8"))

def evaluate(retrieve,split="test"):
    data=load()
    rows=[]
    slices={}
    for query in data["queries"]:
        if split!="all" and query["split"]!=split:
            continue
        actual=retrieve(query,data["documents"])
        passed=actual==query["expected"]
        rows.append({"id":query["id"],"slice":query["slice"],"passed":passed,"expected":query["expected"],"actual":actual})
        group=slices.setdefault(query["slice"],{"passed":0,"total":0})
        group["passed"]+=int(passed)
        group["total"]+=1
    for group in slices.values():
        group["accuracy"]=group["passed"]/group["total"]
    return {"passed":sum(row["passed"] for row in rows),"total":len(rows),"slices":slices,"cases":rows}

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--implementation",choices=["starter","reference"],default="starter")
    parser.add_argument("--split",choices=["dev","test","all"],default="test")
    args=parser.parse_args()
    print(json.dumps(evaluate(importlib.import_module(args.implementation).retrieve,args.split),ensure_ascii=False,indent=2))
