import argparse,json,os,subprocess,sys,tempfile,unittest
from pathlib import Path


class RecoveryTests(unittest.TestCase):
    module='learner'
    def test_crash_restore_matches_uninterrupted_parameters_and_momentum(self):
        root=Path(__file__).resolve().parent
        with tempfile.TemporaryDirectory(prefix='parallel-recovery-') as tmp:
            tmp=Path(tmp);checkpoint=tmp/'checkpoint.pt'
            def run(*extra):
                return subprocess.run([sys.executable,'train.py','--module',self.module,'--steps','8',*map(str,extra)],cwd=root,capture_output=True,text=True,timeout=100)
            full=run('--report',tmp/'full.json');self.assertEqual(full.returncode,0,full.stdout+full.stderr)
            crash=run('--checkpoint',checkpoint,'--crash-rank','1','--crash-step','3')
            self.assertNotEqual(crash.returncode,0);self.assertTrue(checkpoint.exists())
            resumed=run('--resume',checkpoint,'--report',tmp/'resumed.json');self.assertEqual(resumed.returncode,0,resumed.stdout+resumed.stderr)
            a=json.loads((tmp/'full.json').read_text());b=json.loads((tmp/'resumed.json').read_text())
            self.assertEqual(a['implementation'],self.module);self.assertEqual(b['implementation'],self.module)
            self.assertTrue(a['passed']);self.assertTrue(b['passed']);self.assertEqual(len(b['checks']),3)
            self.assertEqual(b['metrics']['start_step'],3)
            for key in ['parameters','optimizer_momentum']:self.assertEqual(a['metrics'][key],b['metrics'][key])

    def test_wrong_token_weight_is_rejected_by_full_batch_oracle(self):
        root=Path(__file__).resolve().parent
        with tempfile.TemporaryDirectory(prefix='incorrect-parallel-learner-') as tmp:
            tmp=Path(tmp)
            (tmp/'incorrect_weight.py').write_text('from reference import *\ndef token_weight(local_count,total_count,world_size): return 1.0\n')
            env=dict(os.environ);env['PYTHONPATH']=str(tmp)+os.pathsep+str(root)
            report=tmp/'incorrect.json'
            result=subprocess.run([sys.executable,'train.py','--module','incorrect_weight','--steps','4','--report',str(report)],cwd=root,env=env,capture_output=True,text=True,timeout=60)
            self.assertNotEqual(result.returncode,0,result.stdout+result.stderr)
            saved=json.loads(report.read_text());self.assertFalse(saved['passed'])
            self.assertTrue(saved['checks'][0]['passed'])
            self.assertFalse(saved['checks'][1]['passed'])
            self.assertFalse(saved['checks'][2]['passed'])

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--module',default='learner');args,rest=parser.parse_known_args()
    RecoveryTests.module=args.module;unittest.main(argv=[sys.argv[0],*rest],verbosity=2)
