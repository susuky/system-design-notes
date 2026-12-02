"""Execute the final offline downloads, including a real rank crash and restart."""
import json
from pathlib import Path
import shutil
import tempfile
import unittest
import test_capstone_projects as downloads


class FrontierSystems(unittest.TestCase):
    extract = downloads.CapstoneProjects.extract
    execute = downloads.CapstoneProjects.execute

    def test_downloaded_inference_engine(self):
        with tempfile.TemporaryDirectory(prefix='downloaded-inference-') as tmp:
            project=self.extract('inference-engine',tmp)
            self.execute(project,'test_project.py')
            shutil.copyfile(project/'reference.py',project/'learner.py')
            self.execute(project,'evaluate.py','--module','learner','--seed','4051','--report','result.json')
            report=json.loads((project/'result.json').read_text(encoding='utf-8'))
            self.assertTrue(report['passed']);self.assertEqual(report['implementation'],'learner')
            self.assertEqual(report['stage'],'serving');self.assertEqual(len(report['checks']),5)
            self.execute(project,'benchmark.py','--module','learner','--requests','8','--repeats','2','--output','latency.json')
            benchmark=json.loads((project/'latency.json').read_text(encoding='utf-8'))
            self.assertEqual(benchmark['measured_runs'],2);self.assertGreater(benchmark['paged_median_ms'],0)

    def test_downloaded_parallel_training(self):
        with tempfile.TemporaryDirectory(prefix='downloaded-parallel-') as tmp:
            project=self.extract('parallel-training',tmp)
            self.execute(project,'test_project.py')
            shutil.copyfile(project/'reference.py',project/'learner.py')
            self.execute(project,'evaluate.py','--module','learner','--seed','4051','--report','result.json')
            report=json.loads((project/'result.json').read_text(encoding='utf-8'))
            self.assertTrue(report['passed']);self.assertEqual(report['implementation'],'learner')
            self.assertEqual(len(report['checks']),5);self.assertEqual(len(set(report['metrics']['processes'])),2)
            self.execute(project,'test_recovery.py','--module','learner')


if __name__=='__main__':unittest.main(verbosity=2)
