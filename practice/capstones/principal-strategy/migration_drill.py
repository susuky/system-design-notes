"""Actual process interruption while replaying CDC into a durable SQLite target."""
import argparse,importlib,json,os,sqlite3,subprocess,sys,tempfile
from pathlib import Path

EVENTS=[
 {'tenant':'a','id':7,'version':2,'amount':130,'deleted':False},
 {'tenant':'a','id':7,'version':1,'amount':100,'deleted':False},
 {'tenant':'b','id':7,'version':1,'amount':990,'deleted':False},
 {'tenant':'a','id':7,'version':3,'amount':130,'deleted':True},
 {'tenant':'a','id':7,'version':2,'amount':130,'deleted':False},
 {'tenant':'b','id':7,'version':2,'amount':999,'deleted':False}
]

def connect(path):
    db=sqlite3.connect(path)
    db.executescript('CREATE TABLE IF NOT EXISTS rows(tenant TEXT,id INTEGER,payload TEXT,PRIMARY KEY(tenant,id)); CREATE TABLE IF NOT EXISTS cursor(position INTEGER); INSERT INTO cursor SELECT 0 WHERE NOT EXISTS(SELECT 1 FROM cursor);')
    return db

def worker(module,path,crash):
    api=importlib.import_module(module);db=connect(path)
    start=db.execute('SELECT position FROM cursor').fetchone()[0]
    for index in range(start,len(EVENTS)):
        db.execute('BEGIN IMMEDIATE')
        target={(r[0],r[1]):json.loads(r[2]) for r in db.execute('SELECT tenant,id,payload FROM rows')}
        api.apply_change(target,EVENTS[index])
        row=target[(EVENTS[index]['tenant'],EVENTS[index]['id'])]
        db.execute('INSERT OR REPLACE INTO rows VALUES(?,?,?)',(row['tenant'],row['id'],json.dumps(row)))
        db.execute('UPDATE cursor SET position=?',(index+1,))
        if crash=='before-commit' and index==3:os._exit(17)
        db.commit()
        if crash=='after-commit' and index==3:os._exit(17)
    db.close()


def run_drill(module,directory):
    results=[]
    for crash in ['before-commit','after-commit']:
        path=Path(directory)/(crash+'.db')
        first=subprocess.run([sys.executable,'-B',str(Path(__file__).resolve()),'--worker','--module',module,'--db',str(path),'--crash',crash],cwd=Path(__file__).parent,capture_output=True,text=True,timeout=30)
        assert first.returncode==17,first.stdout+first.stderr
        db=connect(path);position=db.execute('SELECT position FROM cursor').fetchone()[0];db.close()
        assert position==({'before-commit':3,'after-commit':4}[crash]),position
        second=subprocess.run([sys.executable,'-B',str(Path(__file__).resolve()),'--worker','--module',module,'--db',str(path)],cwd=Path(__file__).parent,capture_output=True,text=True,timeout=30)
        assert second.returncode==0,second.stdout+second.stderr
        db=connect(path);rows=[json.loads(x[0]) for x in db.execute('SELECT payload FROM rows ORDER BY tenant,id')];position=db.execute('SELECT position FROM cursor').fetchone()[0];db.close()
        assert rows==[EVENTS[3],EVENTS[5]],rows
        assert position==len(EVENTS),position
        results.append({'crash':crash,'resumed_from':3 if crash=='before-commit' else 4,'final_offset':position,'rows':rows})
    return results

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--module',default='reference');p.add_argument('--worker',action='store_true');p.add_argument('--db');p.add_argument('--crash',default='none');p.add_argument('--output');a=p.parse_args()
    if a.worker:worker(a.module,a.db,a.crash)
    else:
        with tempfile.TemporaryDirectory() as directory:result=run_drill(a.module,directory)
        text=json.dumps(result,indent=2);print(text)
        if a.output:Path(a.output).write_text(text+'\n',encoding='utf-8')
