import argparse,importlib,json,tempfile
from datetime import datetime,timezone
from pathlib import Path
from distributed import launch


def evaluate(module,seed):
    ops=importlib.import_module(module)
    with tempfile.TemporaryDirectory(prefix='parallel-evaluation-') as tmp:result=launch(module,seed,Path(tmp)/'distributed.json')
    try:
        cost=ops.topology_cost(12000000,4096,2,2,2,bandwidth_gbps=25,microbatches=8)
        assert cost['weight_bytes_per_rank']==12000000
        assert cost['dp_ring_bytes_per_rank']==12000000
        assert abs(cost['pipeline_utilization']-8/9)<1e-12
        slow=ops.topology_cost(12000000,4096,2,2,2,bandwidth_gbps=1,microbatches=8)
        assert slow['communication_ms']>cost['communication_ms']
        result['checks'].append({'name':'topology communication memory and bubbles','passed':True,'detail':cost})
    except Exception as error:result['checks'].append({'name':'topology communication memory and bubbles','passed':False,'detail':str(error)})
    result['passed']=all(c['passed'] for c in result['checks']);return result

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--module',default='starter');p.add_argument('--seed',type=int,default=17);p.add_argument('--report');a=p.parse_args()
    result=evaluate(a.module,a.seed);text=json.dumps(result,ensure_ascii=False,indent=2);print(text)
    if a.report:Path(a.report).write_text(text+'\n',encoding='utf-8')
    raise SystemExit(0 if result['passed'] else 1)
