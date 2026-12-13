"""Real DDP with uneven valid-token counts; compare every gradient to a central model."""
import argparse
from datetime import datetime,timezone,timedelta
import importlib
import json
import os
from pathlib import Path
import tempfile
import time
import torch
import torch.distributed as dist
import torch.multiprocessing as mp
from torch.nn.parallel import DistributedDataParallel
from model import TinyLM

def worker(rank,world,local_rank,module,device_kind,rendezvous,output,seed):
    torch.set_num_threads(1)
    ops=importlib.import_module(module)
    if device_kind=="cuda":
        torch.cuda.set_device(local_rank)
        device=torch.device("cuda",local_rank)
        backend="nccl"
    else:
        device=torch.device("cpu");backend="gloo"
    dist.init_process_group(backend,init_method=rendezvous,rank=rank,world_size=world,timeout=timedelta(seconds=60))
    try:
        torch.manual_seed(seed)
        model=TinyLM(31,ops,width=16,heads=2,layers=1).to(device)
        central=TinyLM(31,ops,width=16,heads=2,layers=1).to(device)
        central.load_state_dict(model.state_dict())
        parallel=DistributedDataParallel(model,device_ids=[local_rank] if device_kind=="cuda" else None)
        generator=torch.Generator().manual_seed(seed+1)
        x=torch.randint(31,(8,12),generator=generator).to(device)
        y=torch.randint(31,(8,12),generator=generator).to(device)
        lengths=torch.tensor([3,5,7,9,11,12,4,8],device=device)
        mask=torch.arange(12,device=device)[None,:]<lengths[:,None]
        indices=torch.arange(rank,8,world,device=device)
        local_mask=mask[indices]
        total=mask.sum().item()
        local=local_mask.sum().item()
        dist.barrier()
        started=time.perf_counter()
        local_loss=ops.masked_loss(parallel(x[indices]),y[indices],local_mask)
        (local_loss*ops.ddp_loss_scale(local,total,world)).backward()
        if device_kind=="cuda":torch.cuda.synchronize()
        elapsed=time.perf_counter()-started
        ops.masked_loss(central(x),y,mask).backward()
        errors=[(actual.grad-expected.grad).abs().max().item()
                for actual,expected in zip(model.parameters(),central.parameters())]
        error=torch.tensor([max(errors),elapsed],device=device)
        all_errors=[torch.zeros_like(error) for _ in range(world)]
        dist.all_gather(all_errors,error)
        passed=all(torch.allclose(actual.grad,expected.grad,atol=2e-6,rtol=2e-5)
                   for actual,expected in zip(model.parameters(),central.parameters()))
        result=torch.tensor([1 if passed else 0],device=device)
        dist.all_reduce(result,op=dist.ReduceOp.MIN)
        if rank==0:
            report={"format":"course-capstone-result","version":1,"project":"research-stack","course":"sd",
                    "stage":"distributed","implementation":module,"seed":seed,
                    "generatedAt":datetime.now(timezone.utc).isoformat(),"passed":bool(result.item()),
                    "checks":[{"name":"DDP gradients equal global token mean","passed":bool(result.item()),
                               "detail":"max absolute error "+str(max(item[0].item() for item in all_errors))}],
                    "metrics":{"world":world,"backend":backend,"valid_tokens":total,
                               "local_tokens_rank0":local,"max_gradient_error":max(item[0].item() for item in all_errors),
                               "slowest_backward_seconds":max(item[1].item() for item in all_errors)}}
            Path(output).parent.mkdir(parents=True,exist_ok=True)
            Path(output).write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
        if not passed:raise AssertionError("DDP gradient weighting disagrees with full batch.")
    finally:dist.destroy_process_group()

def spawned(rank,world,module,device,rendezvous,output,seed):
    worker(rank,world,rank,module,device,rendezvous,output,seed)

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--module",default="starter")
    parser.add_argument("--world",type=int,choices=[2,4],default=2)
    parser.add_argument("--device",choices=["cpu","cuda"],default="cpu")
    parser.add_argument("--seed",type=int,default=17)
    parser.add_argument("--report",default="runs/distributed.json")
    args=parser.parse_args()
    if "RANK" in os.environ:
        worker(int(os.environ["RANK"]),int(os.environ["WORLD_SIZE"]),int(os.environ["LOCAL_RANK"]),
               args.module,args.device,"env://",args.report,args.seed)
    else:
        if args.device=="cuda" and torch.cuda.device_count()<args.world:
            parser.error("CUDA mode needs one GPU per rank; use --device cpu for Gloo.")
        with tempfile.TemporaryDirectory() as directory:
            rendezvous=(Path(directory)/"rendezvous").as_uri()
            mp.spawn(spawned,args=(args.world,args.module,args.device,rendezvous,str(Path(args.report).resolve()),args.seed),
                     nprocs=args.world,join=True)
        print(Path(args.report).read_text(encoding="utf-8"))
