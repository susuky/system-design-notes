import json
from evaluate import evaluate
from reference import retrieve

for mode in ["raw","permissions","temporal","full"]:
    report=evaluate(lambda query,docs:retrieve(query,docs,mode),"test")
    print(json.dumps({"mode":mode,"passed":report["passed"],"total":report["total"],"slices":report["slices"]},ensure_ascii=False))
