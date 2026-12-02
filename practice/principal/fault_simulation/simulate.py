import argparse
import importlib
import json
from engine import run
from scenarios import scenario

def summarize(result):
    return {"core_completed":sum(x["priority"]==0 for x in result["completed"]),"other_completed":sum(x["priority"]==1 for x in result["completed"]),"rejected":len(result["rejected"]),"expired":len(result["expired"]),"max_queue":result["max_queue"],"p95":result["p95"]}

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--implementation",choices=["starter","reference"],default="starter")
    parser.add_argument("--scenario",choices=["outage","deadline","fairness"],default="outage")
    args=parser.parse_args()
    result=run(policy=importlib.import_module(args.implementation),**scenario(args.scenario))
    print(json.dumps({"summary":summarize(result),"trace":result},indent=2))
