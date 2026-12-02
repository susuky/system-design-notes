import argparse,importlib,json
from datetime import datetime,timezone
from pathlib import Path
import torch
from checks import CHECKS

def evaluate(module,seed):
    torch.set_num_threads(1);ops=importlib.import_module(module);checks=[];metrics={}
    for name,check in CHECKS:
        try:
            value=check(ops,seed)
            if value:metrics.update(value)
            checks.append({'name':name,'passed':True})
        except Exception as error:checks.append({'name':name,'passed':False,'detail':type(error).__name__+': '+str(error)})
    return {'format':'course-capstone-result','version':1,'course':'sd','project':'inference-engine','stage':'serving',
            'implementation':module,'seed':seed,'generatedAt':datetime.now(timezone.utc).isoformat(),'checks':checks,
            'passed':all(c['passed'] for c in checks),'metrics':metrics}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--module',default='starter');p.add_argument('--seed',type=int,default=17);p.add_argument('--report');a=p.parse_args()
    result=evaluate(a.module,a.seed);text=json.dumps(result,ensure_ascii=False,indent=2);print(text)
    if a.report:Path(a.report).write_text(text+'\n',encoding='utf-8')
    raise SystemExit(0 if result['passed'] else 1)
