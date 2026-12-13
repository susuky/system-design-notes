"""Run a strategy shock and an unordered data migration; inspect the actual decisions."""
import argparse,copy,importlib,json
from pathlib import Path

def run(api):
    case=json.loads(Path(__file__).with_name('case.json').read_text(encoding='utf-8'));rows=[]
    for name,budget,scale,capacity in [('base',200,1,case['capacity']),('funding-cut',120,1,case['capacity']),('weak-adoption',200,.45,case['capacity']),('lost-team',200,1,[3,3,3,3,3,3,3,3])]:
        projects=copy.deepcopy(case['projects'])
        for p in projects:p['benefits']=[round(b*scale,2) for b in p['benefits']]
        ids=api.select_portfolio(projects,budget,capacity,case['quarterly_rate'])
        selected=[p for p in projects if p['id'] in ids]
        rows.append({'scenario':name,'projects':ids,'cost':sum(p['cost'] for p in selected),'npv':round(sum(api.npv(p['cost'],p['benefits'],case['quarterly_rate']) for p in selected),3),'quarter_effort':[sum(p['effort'][q] for p in selected) for q in range(8)]})
    target={};trace=[]
    for event in [{'tenant':'shop-a','id':7,'version':2,'amount':130,'deleted':False},{'tenant':'shop-a','id':7,'version':1,'amount':100,'deleted':False},{'tenant':'shop-a','id':7,'version':3,'amount':130,'deleted':True},{'tenant':'shop-a','id':7,'version':2,'amount':130,'deleted':False}]:
        trace.append({'event':event,'action':api.apply_change(target,event)})
    return {'portfolios':rows,'migration_trace':trace,'final_rows':list(target.values()),'rollback_after_new_writes':api.rollback_mode(True,4,True),'rollback_after_incompatible_schema':api.rollback_mode(True,0,False)}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--module',default='reference');p.add_argument('--output');a=p.parse_args();result=run(importlib.import_module(a.module));text=json.dumps(result,ensure_ascii=False,indent=2);print(text)
    if a.output:Path(a.output).write_text(text+'\n',encoding='utf-8')
