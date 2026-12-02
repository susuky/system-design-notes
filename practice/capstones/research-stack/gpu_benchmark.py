"""Measure separate eager operations or a learner Triton kernel against torch.softmax."""
import argparse
from datetime import datetime,timezone
import importlib
import json
from pathlib import Path
import statistics
import torch

def eager(x):
    numerator=(x-x.max(dim=-1,keepdim=True).values).exp()
    return numerator/numerator.sum(dim=-1,keepdim=True)

def timed(fn,x):
    for _ in range(5):fn(x)
    torch.cuda.synchronize()
    samples=[]
    for _ in range(20):
        start,end=torch.cuda.Event(enable_timing=True),torch.cuda.Event(enable_timing=True)
        start.record();fn(x);end.record()
        end.synchronize()
        samples.append(start.elapsed_time(end))
    return statistics.median(samples)

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--module",default="kernel_starter",choices=["kernel_starter","kernel_reference","kernel_learner","kernel_cuda","kernel_cuda_learner","eager"])
    parser.add_argument("--report",default="runs/kernel.json")
    args=parser.parse_args()
    if not torch.cuda.is_available():parser.error("This experiment requires a CUDA GPU.")
    torch.manual_seed(17)
    operation=eager if args.module=="eager" else importlib.import_module(args.module).softmax
    checks=[]
    for columns in (1,31,129,1003):
        x=torch.randn(17,columns*2,device="cuda")[:,::2]*100
        actual=operation(x);expected=x.softmax(dim=-1)
        passed=torch.allclose(actual,expected,atol=3e-6,rtol=2e-5)
        checks.append({"name":"strided row "+str(columns),"passed":passed,
                       "detail":"maximum error "+str((actual-expected).abs().max().item())})
    x=torch.randn(2048,1003,device="cuda")
    actual_ms=timed(operation,x);native_ms=timed(lambda x:x.softmax(dim=-1),x)
    result={"format":"course-capstone-result","version":1,"project":"research-stack","course":"sd","stage":"kernel",
            "implementation": "learner" if args.module in ("kernel_learner","kernel_cuda_learner") else ("starter" if args.module=="kernel_starter" else "reference"),"seed":17,"generatedAt":datetime.now(timezone.utc).isoformat(),
            "checks":checks,"passed":all(check["passed"] for check in checks),
            "metrics":{"backend":args.module,"device":torch.cuda.get_device_name(),"custom_ms":actual_ms,"native_ms":native_ms,
                       "speedup":native_ms/actual_ms,"input_shape":list(x.shape)}}
    Path(args.report).parent.mkdir(parents=True,exist_ok=True)
    Path(args.report).write_text(json.dumps(result,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(result,indent=2))
    raise SystemExit(0 if result["passed"] else 1)
