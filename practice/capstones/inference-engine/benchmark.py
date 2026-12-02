import argparse,importlib,json,statistics,time
import torch
from engine import serve
from model import TinyCausalModel

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--module',default='reference');p.add_argument('--repeats',type=int,default=5);p.add_argument('--requests',type=int,default=12);p.add_argument('--output');a=p.parse_args()
    torch.set_num_threads(1);ops=importlib.import_module(a.module)
    workload=[{'id':str(i),'prompt':[(j+i)%31 for j in range(1,4+i%7)],'max_new':4+i%9,'arrival':i//3} for i in range(a.requests)]
    samples=[];baseline=[]
    for repeat in range(a.repeats+1):
        run=serve(ops,workload,seed=17,blocks=64);model=TinyCausalModel(17);start=time.perf_counter()
        expected={r['id']:model.generate(r['prompt'],r['max_new']) for r in workload};duration=(time.perf_counter()-start)*1000
        assert all(run['requests'][rid]['tokens']==tokens for rid,tokens in expected.items())
        if repeat:samples.append(run);baseline.append(duration)
    intervals=[v for s in samples for r in s['requests'].values() for v in r.get('tpot_ms',[])]
    report={'workload':workload,'torch':torch.__version__,'device':'cpu','warmup_runs':1,'measured_runs':a.repeats,
            'paged_median_ms':statistics.median(s['metrics']['elapsed_ms'] for s in samples),
            'recompute_serial_median_ms':statistics.median(baseline),
            'ttft_median_ms':statistics.median(r['ttft_ms'] for s in samples for r in s['requests'].values()),
            'tpot_median_ms':statistics.median(intervals),'runs':[s['metrics'] for s in samples]}
    text=json.dumps(report,indent=2);print(text)
    if a.output:open(a.output,'w',encoding='utf-8').write(text+'\n')
