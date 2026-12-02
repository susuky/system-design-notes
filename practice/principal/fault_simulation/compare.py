import importlib
import json
from engine import run
from scenarios import scenario
from simulate import summarize

for name in ["outage","deadline","fairness"]:
    comparison={}
    for implementation in ["starter","reference"]:
        comparison[implementation]=summarize(run(policy=importlib.import_module(implementation),**scenario(name)))
    print(json.dumps({"scenario":name,**comparison}))
