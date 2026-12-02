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
    # Test the learner contracts on both ranks before point-to-point exchanges.
    probe=torch.ones(1,4,dtype=torch.float64)
    ops.expert_forward(probe,torch.eye(4,dtype=torch.float64))
    ops.expert_backward(probe,torch.eye(4,dtype=torch.float64),probe)
    peer=1-rank
    def exchange(rows):
        count=torch.tensor([len(rows)],dtype=torch.long)
        ids=torch.tensor([index for index,_ in rows],dtype=torch.long)
        body=torch.stack([value.detach() for _,value in rows]) if rows else torch.empty(0,4,dtype=torch.float64)
        def send():
            dist.send(count,peer)
            if len(rows):
                dist.send(ids,peer);dist.send(body.contiguous(),peer)
        def receive():
            other_count=torch.empty(1,dtype=torch.long);dist.recv(other_count,peer)
            n=int(other_count.item());other_ids=torch.empty(n,dtype=torch.long);other_values=torch.empty(n,4,dtype=torch.float64)
            if n:
                dist.recv(other_ids,peer);dist.recv(other_values,peer)
            return [(int(index),value) for index,value in zip(other_ids,other_values)]
        if rank==0:
            send();received=receive()
        else:
            received=receive();send()
        return received
    cases=[]
    scenarios=[(2,[0,0,0,1,1,1]),(1,[0,1,0,1,0,1]),(0,[1,0,0,1,1,0]),(3,[1,0,1,0,1,0])]
    for capacity,owners in scenarios:
        x=torch.randn(6,4,generator=generator,dtype=torch.float64)
        target=torch.randn(6,4,generator=generator,dtype=torch.float64)
        logits=torch.tensor([[4.,1.],[1.,3.],[1.,2.],[4.,1.],[3.,1.],[1.,2.]],dtype=torch.float64)
        weights=[torch.randn(4,4,generator=generator,dtype=torch.float64) for _ in range(2)]
        routes,accepted=ops.route_tokens(logits,capacity)
        wanted=logits.argmax(-1).tolist()
        oracle_mask=[wanted[:index].count(expert)<capacity for index,expert in enumerate(wanted)]
        xr=x.clone().requires_grad_();wr=[w.clone().requires_grad_() for w in weights]
        reference=torch.stack([xr[index]+(xr[index]@wr[wanted[index]] if oracle_mask[index] else 0) for index in range(len(x))])
        (reference-target).square().mean().backward()
        own=[index for index,owner in enumerate(owners) if owner==rank]
        # Dispatch activations from token owners to the selected expert rank.
        outgoing=[(index,x[index]) for index in own if accepted[index] and routes[index]==peer]
        received=exchange(outgoing)
        expert_rows=sorted([(index,x[index]) for index in own if accepted[index] and routes[index]==rank]+received,key=lambda row:row[0])
        expert_ids=[index for index,_ in expert_rows]
        inputs=torch.stack([value for _,value in expert_rows]) if expert_rows else torch.empty(0,4,dtype=torch.float64)
        weight=weights[rank].clone().requires_grad_()
        outputs=ops.expert_forward(inputs,weight)
        expert_outputs={index:value for index,value in zip(expert_ids,outputs)}
        remote_outputs=exchange([(index,value) for index,value in expert_outputs.items() if owners[index]!=rank])
        owner_outputs={index:value for index,value in expert_outputs.items() if owners[index]==rank}
        owner_outputs.update(dict(remote_outputs))
        actual=torch.stack([x[index]+(owner_outputs[index] if accepted[index] else 0) for index in own])
        # The full-batch MSE denominator is 6*4, including overflow residuals.
        output_grads={index:2*(value-target[index])/target.numel() for index,value in zip(own,actual)}
        remote_grads=exchange([(index,output_grads[index]) for index in own if accepted[index] and routes[index]==peer])
        expert_grads={index:output_grads[index] for index in own if accepted[index] and routes[index]==rank}
        expert_grads.update(dict(remote_grads))
        incoming_grad=torch.stack([expert_grads[index] for index in expert_ids]) if expert_ids else torch.empty(0,4,dtype=torch.float64)
        input_grad,weight_grad=ops.expert_backward(inputs,weight,incoming_grad)
        expert_input_grads={index:value for index,value in zip(expert_ids,input_grad)}
        remote_input_grads=exchange([(index,value) for index,value in expert_input_grads.items() if owners[index]!=rank])
        owner_input_grads={index:value for index,value in expert_input_grads.items() if owners[index]==rank}
        owner_input_grads.update(dict(remote_input_grads))
        actual_dx=torch.stack([output_grads[index]+(owner_input_grads[index] if accepted[index] else 0) for index in own])
        expected_dw=wr[rank].grad if wr[rank].grad is not None else torch.zeros_like(wr[rank])
        # Perform a real optimizer step with pre-existing momentum on both paths.
        optimizer=torch.optim.SGD([weight],lr=.03,momentum=.9)
        reference_optimizer=torch.optim.SGD([wr[rank]],lr=.03,momentum=.9)
        momentum=torch.full_like(weight,(rank+1)/100)
        optimizer.state[weight]['momentum_buffer']=momentum.clone()
        reference_optimizer.state[wr[rank]]['momentum_buffer']=momentum.clone()
        weight.grad=weight_grad.detach().clone();wr[rank].grad=expected_dw.detach().clone()
        optimizer.step();reference_optimizer.step()
        comparisons=[(actual,reference[own]),(actual_dx,xr.grad[own]),(weight_grad,expected_dw),(weight,wr[rank]),
                     (optimizer.state[weight]['momentum_buffer'],reference_optimizer.state[wr[rank]]['momentum_buffer'])]
        # Compare after all exchanges, so either rank can report a bad learner result.
        for a,b in comparisons:torch.testing.assert_close(a,b,rtol=1e-9,atol=1e-9)
        cases.append({'capacity':capacity,'owners':owners,'dropped_tokens':len(x)-sum(accepted),'remote_dispatch_tokens':len(outgoing),
                      'output_max_error':maximum_error(actual,reference[own]),'input_gradient_max_error':maximum_error(actual_dx,xr.grad[own]),
                      'weight_gradient_max_error':maximum_error(weight_grad,expected_dw),'updated_weight_max_error':maximum_error(weight,wr[rank])})
    return {'cases':cases,'max_error':max(max(row[key] for key in ['output_max_error','input_gradient_max_error','weight_gradient_max_error','updated_weight_max_error']) for row in cases)}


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
        for name,test in [('tensor-parallel forward and backward',tensor_parallel),('pipeline uneven microbatch gradients',pipeline_parallel),('expert forward backward and optimizer',expert_parallel),('uneven-token data-parallel gradients',data_parallel)]:
            try:
                detail=test(ops,rank,world,seed);checks.append({'name':name,'passed':True,'detail':detail});metrics[name]=detail
            except Exception as error:checks.append({'name':name,'passed':False,'detail':type(error).__name__+': '+str(error)})
        rows=[None]*world;dist.all_gather_object(rows,{'rank':rank,'host':socket.gethostname(),'pid':os.getpid(),'checks':checks})
        if rank==0:
            combined=[]
            for i,(name,_) in enumerate([('tensor-parallel forward and backward',None),('pipeline uneven microbatch gradients',None),('expert forward backward and optimizer',None),('uneven-token data-parallel gradients',None)]):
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
