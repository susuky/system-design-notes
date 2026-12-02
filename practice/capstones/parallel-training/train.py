"""Small distributed optimizer with a reproducible checkpoint and real crash injection."""
import argparse,importlib,json,os,socket,tempfile
from datetime import datetime,timezone,timedelta
from pathlib import Path
import torch
import torch.distributed as dist
import torch.multiprocessing as mp


def full_batch_oracle(seed,steps):
    generator=torch.Generator().manual_seed(seed)
    weight=torch.randn(4,3,generator=generator,dtype=torch.float64).requires_grad_()
    optimizer=torch.optim.SGD([weight],lr=.03,momentum=.9)
    for step in range(steps):
        generator=torch.Generator().manual_seed(seed+step+100)
        x=torch.randn(7,4,generator=generator,dtype=torch.float64)
        target=torch.randn(7,3,generator=generator,dtype=torch.float64)
        optimizer.zero_grad();(x@weight-target).square().mean().backward();optimizer.step()
    return weight.detach(),optimizer.state[weight]['momentum_buffer'].detach()


def train_worker(rank,world,args,init_method):
    torch.set_num_threads(1)
    dist.init_process_group('gloo',rank=rank,world_size=world,init_method=init_method,timeout=timedelta(seconds=20))
    try:
        ops=importlib.import_module(args.module)
        generator=torch.Generator().manual_seed(args.seed)
        weight=torch.randn(4,3,generator=generator,dtype=torch.float64).requires_grad_()
        optimizer=torch.optim.SGD([weight],lr=.03,momentum=.9)
        start=0
        if args.resume:
            restored=[torch.load(args.resume,map_location='cpu') if rank==0 else None]
            dist.broadcast_object_list(restored,src=0);state=restored[0]
            with torch.no_grad():weight.copy_(state['weight'])
            optimizer.load_state_dict(state['optimizer']);start=state['step']
            if state['seed']!=args.seed:raise ValueError('Resume with the saved experiment seed')
        losses=[]
        for step in range(start,args.steps):
            if rank==args.crash_rank and step==args.crash_step and int(os.environ.get('TORCHELASTIC_RESTART_COUNT','0'))==0:
                os._exit(17)
            generator=torch.Generator().manual_seed(args.seed+step+100)
            x=torch.randn(7,4,generator=generator,dtype=torch.float64)
            target=torch.randn(7,3,generator=generator,dtype=torch.float64)
            sizes=[2,5];begin=sum(sizes[:rank]);count=sizes[rank]
            optimizer.zero_grad()
            local=(x[begin:begin+count]@weight-target[begin:begin+count]).square().mean()
            (local*ops.token_weight(count,7,world)).backward()
            dist.all_reduce(weight.grad);weight.grad/=world;optimizer.step()
            value=local.detach()*count;dist.all_reduce(value);losses.append(float(value/7))
            if rank==0 and args.checkpoint:
                path=Path(args.checkpoint);path.parent.mkdir(parents=True,exist_ok=True)
                torch.save({'weight':weight.detach(),'optimizer':optimizer.state_dict(),'step':step+1,'seed':args.seed},path)
            dist.barrier()
        peers=[torch.empty_like(weight) for _ in range(world)];dist.all_gather(peers,weight.detach())
        equal=all(torch.equal(weight.detach(),peer) for peer in peers)
        expected_weight,expected_momentum=full_batch_oracle(args.seed,args.steps)
        actual_momentum=optimizer.state[weight]['momentum_buffer']
        weight_error=float((weight.detach()-expected_weight).abs().max())
        momentum_error=float((actual_momentum-expected_momentum).abs().max())
        checks=[{'name':'all ranks have identical updated parameters','passed':equal},
                {'name':'parameters match independent full-batch optimizer','passed':torch.allclose(weight.detach(),expected_weight,rtol=1e-10,atol=1e-10),'detail':{'max_error':weight_error}},
                {'name':'momentum matches independent full-batch optimizer','passed':torch.allclose(actual_momentum,expected_momentum,rtol=1e-10,atol=1e-10),'detail':{'max_error':momentum_error}}]
        passed=all(check['passed'] for check in checks)
        if rank==0:
            result={'format':'course-capstone-result','version':1,'course':'sd','project':'parallel-training','stage':'training-recovery','implementation':args.module,'seed':args.seed,'generatedAt':datetime.now(timezone.utc).isoformat(),
                    'checks':checks, 'passed':passed,
                    'metrics':{'start_step':start,'end_step':args.steps,'world_size':world,'losses':losses,'parameters':weight.detach().tolist(),'optimizer_momentum':optimizer.state[weight]['momentum_buffer'].tolist()}}
            text=json.dumps(result,indent=2);print(text,flush=True)
            if args.report:Path(args.report).write_text(text+'\n',encoding='utf-8')
        if not passed:raise AssertionError('Distributed optimizer differs from the independent full-batch update')
    finally:dist.destroy_process_group()


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--module',default='learner');p.add_argument('--steps',type=int,default=8);p.add_argument('--seed',type=int,default=17)
    p.add_argument('--checkpoint');p.add_argument('--resume');p.add_argument('--report');p.add_argument('--crash-rank',type=int,default=-1);p.add_argument('--crash-step',type=int,default=-1)
    p.add_argument('--local-rank','--local_rank',type=int,default=0);a=p.parse_args()
    if 'RANK' in os.environ:
        rank,world=int(os.environ['RANK']),int(os.environ['WORLD_SIZE'])
        if world!=2:raise SystemExit('Use two ranks for the 2/5-token partition in this exercise.')
        train_worker(rank,world,a,'env://')
    else:
        with tempfile.TemporaryDirectory(prefix='parallel-training-') as tmp:
            mp.spawn(train_worker,args=(2,a,(Path(tmp)/'rendezvous').as_uri()),nprocs=2,join=True)
