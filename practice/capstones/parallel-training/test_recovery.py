import json,subprocess,sys,tempfile,unittest
from pathlib import Path


class RecoveryTests(unittest.TestCase):
    def test_crash_restore_matches_uninterrupted_parameters_and_momentum(self):
        root=Path(__file__).resolve().parent
        with tempfile.TemporaryDirectory(prefix='parallel-recovery-') as tmp:
            tmp=Path(tmp);checkpoint=tmp/'checkpoint.pt'
            def run(*extra):
                return subprocess.run([sys.executable,'train.py','--steps','8',*map(str,extra)],cwd=root,capture_output=True,text=True,timeout=100)
            full=run('--report',tmp/'full.json');self.assertEqual(full.returncode,0,full.stderr)
            crash=run('--checkpoint',checkpoint,'--crash-rank','1','--crash-step','3')
            self.assertNotEqual(crash.returncode,0);self.assertTrue(checkpoint.exists())
            resumed=run('--resume',checkpoint,'--report',tmp/'resumed.json');self.assertEqual(resumed.returncode,0,resumed.stderr)
            a=json.loads((tmp/'full.json').read_text());b=json.loads((tmp/'resumed.json').read_text())
            self.assertEqual(b['metrics']['start_step'],3)
            for key in ['parameters','optimizer_momentum']:self.assertEqual(a['metrics'][key],b['metrics'][key])

if __name__=='__main__':unittest.main(verbosity=2)
