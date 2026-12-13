"""Evaluate the validation-selected configuration on the reserved test split."""
import argparse,importlib,json,math
from datetime import datetime,timezone
from pathlib import Path
import torch
from data import corpus,validate_splits,tensor
from model import Model
from study import select,loss


def finalize(directory):
    directory=Path(directory);r=json.loads((directory/'results.json').read_text(encoding='utf-8'))
    p=json.loads((directory/'protocol.json').read_text(encoding='utf-8'))
    if p!=r['protocol']:raise ValueError('Protocol changed after the recorded experiment')
    selected=select(r['results'],p['seeds'])
    if selected is None:raise ValueError('No configuration completed all paired seeds; inspect failure rates before a new study')
    if selected!=r['selected']:raise ValueError('Selection must follow the frozen validation rule')
    if not r['passed']:raise ValueError('Record every planned placement/warmup run before held-out confirmation; preserve failed controls in results.json')
    torch.set_num_threads(1);ops=importlib.import_module(r['implementation'])
    rows=corpus(p['data_seed']);splits=r['splits'];validate_splits(rows,splits)
    x,y=tensor(rows,splits['test']);configuration=next(c for c in p['configs'] if c['id']==selected)
    scores=[]
    for seed in p['seeds']:
        model=Model(ops,configuration['placement'],p['width'],p['depth'],p['residual_scale'])
        model.load_state_dict(torch.load(directory/(selected+'-'+str(seed)+'.pt'),map_location='cpu',weights_only=True))
        with torch.no_grad():value=float(loss(model,x,y))
        scores.append({'seed':seed,'test_loss':value})
    checks=[{'name':'frozen validation selection retained','passed':True},
            {'name':'reserved test evaluated for selected configuration','passed':all(math.isfinite(s['test_loss']) for s in scores)}]
    return {'format':'course-capstone-result','version':1,'course':'sd','project':'research-reproduction','stage':'heldout-test',
            'implementation':r['implementation'],'seed':p['seeds'][0],'generatedAt':datetime.now(timezone.utc).isoformat(),
            'checks':checks,'passed':all(c['passed'] for c in checks),'metrics':{'selected':selected,'test_scores':scores,
            'mean_test_loss':sum(s['test_loss'] for s in scores)/len(scores),'protocol':p}}


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--study',required=True);p.add_argument('--report');a=p.parse_args()
    r=finalize(a.study);s=json.dumps(r,ensure_ascii=False,indent=2);print(s)
    if a.report:Path(a.report).write_text(s+'\n',encoding='utf-8')
    raise SystemExit(0 if r['passed'] else 1)
