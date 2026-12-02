"""Two real processes: TP gradients, pipelined microbatches, EP exchange and uneven DP.

Local: python distributed.py --module reference --report result.json
Two hosts: python -m torch.distributed.run --nnodes=2 --nproc_per_node=1
 --node_rank=0 --master_addr=HOST_A --master_port=29517 distributed.py --module learner
"""
import argparse,importlib,json,os,socket,tempfile,time
from datetime import datetime,timezone,timedelta
from pathlib import Path
import torch
import torch.distributed as dist
import torch.multiprocessing as mp


def tensors(seed):
    generator=torch.Generator().manual_seed(seed)
    return [torch.randn(*shape,generator=generator,dtype=torch.float64) for shape in [(7,4),(4,8),(8,3),(7,3)]]


def maximum_error(a,b):
    return float((a-b).abs().max()) if a.numel() else 0.


def tensor_parallel(ops,rank,world,seed):
    x,w1,w2,target=tensors(seed)
    reference=[t.clone().requires_grad_() for t in (x,w1,w2)]
    xr,ar,br=reference;expected=torch.tanh(xr@ar)@br
    (expected-target).square().mean().backward()
    x=x.clone().requires_grad_();a=w1.chunk(world,1)[rank].clone().requires_grad_();b=w2.chunk(world,0)[rank].clone().requires_grad_()
    output=ops.row_linear(torch.tanh(ops.column_linear(x,a)),b)
    (output-target).square().mean().backward()
    comparisons=[(output,expected),(x.grad,xr.grad),(a.grad,ar.grad.chunk(world,1)[rank]),(b.grad,br.grad.chunk(world,0)[rank])]
    for actual,expected in comparisons:torch.testing.assert_close(actual,expected,rtol=1e-9,atol=1e-9)
    return {'max_error':max(maximum_error(a,b) for a,b in comparisons),'local_weight_elements':a.numel()+b.numel()}


def pipeline_parallel(ops,rank,world,seed):
    x,w1,w2,target=tensors(seed+1);sizes=[2,3,2];offsets=[0,2,5]
    # Exercise the learner loss contract on every rank before point-to-point work.
    ops.pipeline_loss(torch.zeros(1,3,dtype=torch.float64),torch.zeros(1,3,dtype=torch.float64),21)
    ar=w1.clone().requires_grad_();br=w2.clone().requires_grad_();expected=torch.tanh(x@ar)@br
    (expected-target).square().mean().backward()
    weight=(w1 if rank==0 else w2).clone().requires_grad_();saved=[];outputs=[]
    for size,offset in zip(sizes,offsets):
        if rank==0:
            activation=torch.tanh(x[offset:offset+size]@weight)
            dist.send(activation.detach().contiguous(),1)
            saved.append(activation)
        else:
            activation=torch.empty(size,8,dtype=torch.float64);dist.recv(activation,0);activation.requires_grad_()
            output=activation@weight;outputs.append(output.detach());saved.append((activation,ops.pipeline_loss(output,target[offset:offset+size],target.numel())))
    for saved_item in reversed(saved):
        if rank==1:
            activation,loss=saved_item;loss.backward();dist.send(activation.grad.contiguous(),0)
        else:
            gradient=torch.empty_like(saved_item);dist.recv(gradient,1);saved_item.backward(gradient)
    wanted=ar.grad if rank==0 else br.grad
    torch.testing.assert_close(weight.grad,wanted,rtol=1e-9,atol=1e-9)
    if rank==1:torch.testing.assert_close(torch.cat(outputs),expected,rtol=1e-9,atol=1e-9)
    return {'gradient_max_error':maximum_error(weight.grad,wanted),'microbatch_sizes':sizes,'stages':2}


def expert_parallel(ops,rank,world,seed):
    generator=torch.Generator().manual_seed(seed+2)
    for capacity in [0,1,3,8]:
        sample=torch.randn(17,2,generator=generator,dtype=torch.float64)
        chosen,mask=ops.route_tokens(sample,capacity)
        wanted=sample.argmax(-1).tolist()
        expected=[wanted[:index].count(expert)<capacity for index,expert in enumerate(wanted)]
        assert chosen==wanted and mask==expected
    # Tokens start on different ranks. Expert rank equals selected expert id.
    x=torch.randn(6,4,generator=generator,dtype=torch.float64)
    logits=torch.tensor([[4.,1.],[1.,3.],[1.,2.],[4.,1.],[3.,1.],[1.,2.]],dtype=torch.float64)
    weights=[torch.randn(4,4,generator=generator,dtype=torch.float64) for _ in range(2)]
    routes,accepted=ops.route_tokens(logits,2)
    own=list(range(rank*3,(rank+1)*3));peer=1-rank
    # Explicit exchanges implement the same dispatch/combine ownership as all-to-all.
    send_rows=[(index,x[index].tolist()) for index in own if accepted[index] and routes[index]==peer]
    def exchange(rows):
        body=torch.tensor([[float(index),*values] for index,values in rows],dtype=torch.float64).reshape(-1,5)
        count=torch.tensor([len(body)],dtype=torch.long);other_count=torch.empty(1,dtype=torch.long)
        def send():
            dist.send(count,peer)
            if len(body):dist.send(body.contiguous(),peer)
        def receive():
            dist.recv(other_count,peer)
            received=torch.empty(int(other_count.item()),5,dtype=torch.float64)
            if len(received):dist.recv(received,peer)
            return [(int(row[0]),row[1:].tolist()) for row in received]
        if rank==0:
            send();received=receive()
        else:
            received=receive();send()
        return received
    incoming=exchange(send_rows)
    local_rows=[(index,x[index].tolist()) for index in own if accepted[index] and routes[index]==rank]
    computed={index:(torch.tensor(values,dtype=torch.float64)@weights[rank]).tolist() for index,values in local_rows+incoming}
    returning=[(index,values) for index,values in computed.items() if index not in own]
    computed.update(dict(exchange(returning)));actual=[];expected=[]
    for index in own:
        actual.append(x[index]+(torch.tensor(computed[index],dtype=torch.float64) if accepted[index] else 0))
        expected.append(x[index]+(x[index]@weights[routes[index]] if index in [0,1,2,3] else 0))
    actual=torch.stack(actual);expected=torch.stack(expected);torch.testing.assert_close(actual,expected,rtol=1e-9,atol=1e-9)
    assert accepted==[True,True,True,True,False,False]
    return {'max_error':maximum_error(actual,expected),'dropped_tokens':2,'capacity_per_expert':2,'remote_dispatch_tokens':len(send_rows)}


def data_parallel(ops,rank,world,seed):
    x,w1,_,_=tensors(seed+3);sizes=[2,5];offset=sum(sizes[:rank]);n=sizes[rank]
    weight=w1.clone().requires_grad_();local=(x[offset:offset+n]@weight).square().mean()
    (local*ops.token_weight(n,sum(sizes),world)).backward()
    dist.all_reduce(weight.grad);weight.grad/=world
    ref=w1.clone().requires_grad_();(x@ref).square().mean().backward()
    torch.testing.assert_close(weight.grad,ref.grad,rtol=1e-9,atol=1e-9)
    return {'gradient_max_error':maximum_error(weight.grad,ref.grad),'local_tokens':n,'global_tokens':sum(sizes)}


def worker(rank,world,module,seed,init_method,report):
    torch.set_num_threads(1)
    dist.init_process_group('gloo',rank=rank,world_size=world,init_method=init_method,timeout=timedelta(seconds=40))
    ops=importlib.import_module(module);checks=[];metrics={};start=time.perf_counter()
    try:
        for name,test in [('tensor-parallel forward and backward',tensor_parallel),('pipeline uneven microbatch gradients',pipeline_parallel),('expert dispatch capacity and combine',expert_parallel),('uneven-token data-parallel gradients',data_parallel)]:
            try:
                detail=test(ops,rank,world,seed);checks.append({'name':name,'passed':True,'detail':detail});metrics[name]=detail
            except Exception as error:checks.append({'name':name,'passed':False,'detail':type(error).__name__+': '+str(error)})
        rows=[None]*world;dist.all_gather_object(rows,{'rank':rank,'host':socket.gethostname(),'pid':os.getpid(),'checks':checks})
        if rank==0:
            combined=[]
            for i,(name,_) in enumerate([('tensor-parallel forward and backward',None),('pipeline uneven microbatch gradients',None),('expert dispatch capacity and combine',None),('uneven-token data-parallel gradients',None)]):
                combined.append({'name':name,'passed':all(r['checks'][i]['passed'] for r in rows),'detail':[r['checks'][i]['detail'] for r in rows]})
            result={'format':'course-capstone-result','version':1,'course':'sd','project':'parallel-training','stage':'distributed','implementation':module,'seed':seed,'generatedAt':datetime.now(timezone.utc).isoformat(),'checks':combined,'passed':all(c['passed'] for c in combined),'metrics':{'world_size':world,'backend':'gloo','hosts':sorted(set(r['host'] for r in rows)),'processes':[r['pid'] for r in rows],'elapsed_seconds':time.perf_counter()-start}}
            text=json.dumps(result,ensure_ascii=False,indent=2);print(text,flush=True)
            if report:Path(report).write_text(text+'\n',encoding='utf-8')
    finally:dist.destroy_process_group()


def launch(module,seed,report):
    with tempfile.TemporaryDirectory(prefix='parallel-course-') as tmp:
        rendezvous=Path(tmp)/'rendezvous'
        mp.spawn(worker,args=(2,module,seed,rendezvous.as_uri(),str(report)),nprocs=2,join=True)
    return json.loads(Path(report).read_text(encoding='utf-8'))


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--module',default='starter');p.add_argument('--seed',type=int,default=17);p.add_argument('--report',default='parallel-result.json');p.add_argument('--local-rank','--local_rank',type=int,default=0);a=p.parse_args()
    if 'RANK' in os.environ:
        rank,world=int(os.environ['RANK']),int(os.environ['WORLD_SIZE'])
        if world!=2:raise SystemExit('This two-stage lab requires WORLD_SIZE=2 (one rank per stage/expert).')
        worker(rank,world,a.module,a.seed,'env://',a.report)
        if rank==0:raise SystemExit(0 if json.loads(Path(a.report).read_text(encoding='utf-8'))['passed'] else 1)
    else:
        result=launch(a.module,a.seed,a.report);raise SystemExit(0 if result['passed'] else 1)
