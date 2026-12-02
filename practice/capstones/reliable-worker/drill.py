"""Run concurrent workers, measure completion latency and evaluate a stated SLO."""
import argparse
from datetime import datetime,timezone
import importlib
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile
import time

def drill(module,jobs,workers,target_seconds):
    api=importlib.import_module(module)
    durations=[]
    with tempfile.TemporaryDirectory() as directory:
        path=Path(directory)/"queue.db";queue=api.Queue(path)
        sent={}
        for i in range(jobs):
            sent[str(i)]=time.perf_counter()
            queue.enqueue("load",str(i),{"values":[i,1,2]},time.time())
        commands=[sys.executable,"-B",str(Path(__file__).with_name("worker.py")),"--db",str(path),"--module",module]
        processes=[subprocess.Popen(commands,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE) for _ in range(workers)]
        unfinished=set(sent)
        try:
            deadline=time.monotonic()+60
            while unfinished and time.monotonic()<deadline:
                for identifier in list(unfinished):
                    if queue.get("load",identifier)["state"]=="done":
                        durations.append(time.perf_counter()-sent[identifier]);unfinished.remove(identifier)
                if unfinished:time.sleep(.005)
            for process in processes:
                _,error=process.communicate(timeout=10)
                if process.returncode:raise RuntimeError(error.decode(errors="replace"))
        finally:
            for process in processes:
                if process.poll() is None:process.kill();process.wait()
        metrics=queue.metrics(time.time())
    durations.sort()
    percentile=lambda p: durations[min(len(durations)-1,max(0,math.ceil(p*len(durations))-1))] if durations else None
    good=sum(value<=target_seconds for value in durations)
    ratio=good/jobs
    report={"format":"course-capstone-result","version":1,"project":"reliable-worker","course":"sd",
            "implementation":module,"seed":0,"generatedAt":datetime.now(timezone.utc).isoformat(),
            "passed":len(durations)==jobs and ratio>=.99,
            "checks":[{"name":"all jobs durable","passed":len(durations)==jobs,"detail":str(len(durations))+"/"+str(jobs)},
                      {"name":"99% completion SLO","passed":ratio>=.99,"detail":str(ratio)}],
            "metrics":{"jobs":jobs,"workers":workers,"good":good,"target_seconds":target_seconds,
                       "good_ratio":ratio,"error_budget_burn":(1-ratio)/.01,
                       "p50_seconds":percentile(.5),"p95_seconds":percentile(.95),"p99_seconds":percentile(.99),
                       "queue":metrics}}
    return report

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--module",default="starter")
    parser.add_argument("--jobs",type=int,default=80)
    parser.add_argument("--workers",type=int,default=3)
    parser.add_argument("--target",type=float,default=2)
    parser.add_argument("--report",default="drill-result.json")
    args=parser.parse_args()
    if args.jobs<1 or args.workers<1 or args.target<=0:parser.error("jobs, workers and target must be positive")
    result=drill(args.module,args.jobs,args.workers,args.target)
    payload=json.dumps(result,indent=2);print(payload)
    Path(args.report).write_text(payload+"\n",encoding="utf-8")
    raise SystemExit(0 if result["passed"] else 1)
