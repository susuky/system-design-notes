import argparse
from datetime import datetime,timezone
import importlib
import json
from pathlib import Path
import random
from checks import CHECKS

def evaluate(module,seed=1147):
    api=importlib.import_module(module);checks=[]
    for name,check in CHECKS:
        try:check(api,random.Random(seed));checks.append({'name':name,'passed':True,'detail':'generated scenarios and independent oracle passed'})
        except Exception as error:checks.append({'name':name,'passed':False,'detail':type(error).__name__+': '+str(error)})
    return {'format':'course-capstone-result','version':1,'project':'principal-strategy','course':'sd','stage':'decision-models','implementation':module,'seed':seed,'generatedAt':datetime.now(timezone.utc).isoformat(),'checks':checks,'passed':all(x['passed'] for x in checks)}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--module',default='starter');p.add_argument('--seed',type=int,default=1147);p.add_argument('--report');a=p.parse_args();result=evaluate(a.module,a.seed)
    text=json.dumps(result,ensure_ascii=False,indent=2);print(text)
    if a.report:Path(a.report).write_text(text+'\n',encoding='utf-8')
    raise SystemExit(0 if result['passed'] else 1)
