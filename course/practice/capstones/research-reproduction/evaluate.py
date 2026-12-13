import argparse,importlib,json
from pathlib import Path
from datetime import datetime,timezone
import torch
from checks import CHECKS


def evaluate(module='starter',seed=17):
    torch.set_num_threads(1);ops=importlib.import_module(module);checks=[]
    for name,check in CHECKS:
        try:check(ops,seed);checks.append({'name':name,'passed':True})
        except Exception as e:checks.append({'name':name,'passed':False,'detail':type(e).__name__+': '+str(e)})
    return {'format':'course-capstone-result','version':1,'course':'sd','project':'research-reproduction','stage':'protocol-implementation',
            'implementation':module,'seed':seed,'generatedAt':datetime.now(timezone.utc).isoformat(),
            'checks':checks,'passed':all(c['passed'] for c in checks)}


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--module',default='starter');p.add_argument('--seed',type=int,default=17);p.add_argument('--report');a=p.parse_args()
    r=evaluate(a.module,a.seed);s=json.dumps(r,ensure_ascii=False,indent=2);print(s)
    if a.report:Path(a.report).write_text(s+'\n',encoding='utf-8')
    raise SystemExit(0 if r['passed'] else 1)
