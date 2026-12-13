import json,os,subprocess,sys,tempfile,unittest
from pathlib import Path
from evaluate import evaluate

class ParallelTests(unittest.TestCase):
    def test_real_processes_and_independent_dense_gradients(self):
        for seed in [17,71]:
            result=evaluate('reference',seed)
            self.assertTrue(result['passed'],result['checks'])
            self.assertEqual(len(set(result['metrics']['processes'])),2)
    def test_incorrect_expert_backward_is_rejected(self):
        root=Path(__file__).resolve().parent
        with tempfile.TemporaryDirectory(prefix='incorrect-expert-') as tmp:
            tmp=Path(tmp)
            (tmp/'incorrect_expert.py').write_text('from reference import *\ndef expert_backward(inputs,weight,output_gradient): return output_gradient @ weight.T, torch.zeros_like(weight)\n')
            env=dict(os.environ);env['PYTHONPATH']=str(tmp)+os.pathsep+str(root)
            report=tmp/'incorrect.json'
            result=subprocess.run([sys.executable,'evaluate.py','--module','incorrect_expert','--report',str(report)],cwd=root,env=env,capture_output=True,text=True,timeout=100)
            self.assertNotEqual(result.returncode,0,result.stdout+result.stderr)
            saved=json.loads(report.read_text());self.assertFalse(saved['passed'])
            expert=next(c for c in saved['checks'] if c['name']=='expert forward backward and optimizer')
            self.assertFalse(expert['passed'])

    def test_starter_is_rejected(self):
        result=evaluate('starter',3)
        self.assertFalse(result['passed'])

if __name__=='__main__':unittest.main(verbosity=2)
