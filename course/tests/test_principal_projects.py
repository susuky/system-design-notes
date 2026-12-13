"""Run the actual downloaded project archives, including their deliberate starter failures."""
import base64
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("principal_assets",ROOT/"tools"/"build_principal_assets.py")
assets=importlib.util.module_from_spec(spec)
spec.loader.exec_module(assets)
text=(ROOT/"source"/"principal-data.js").read_text(encoding="utf-8")
DATA=json.loads(text[len(assets.PREFIX):-len(assets.SUFFIX)])

class DownloadedProjectsTests(unittest.TestCase):
    def unpack(self,project,folder):
        with zipfile.ZipFile(io.BytesIO(base64.b64decode(project["download"]["base64"]))) as archive:
            archive.extractall(folder)
        return Path(folder)/project["id"]
    def run_project(self,folder,*arguments):
        return subprocess.run([sys.executable,"-X","utf8",*arguments],cwd=folder,capture_output=True,text=True,encoding="utf-8",timeout=45)
    def test_downloaded_references_are_executable(self):
        for project in DATA["projects"]:
            with self.subTest(project=project["id"]),tempfile.TemporaryDirectory() as temporary:
                folder=self.unpack(project,temporary)
                result=self.run_project(folder,"test_project.py","--reference")
                self.assertEqual(result.returncode,0,result.stdout+result.stderr)
    def test_starters_reproduce_the_documented_behavior_failures(self):
        expected={
            "ledger_migration":["FAIL: test_ack_loss_then_restart_and_retry","FAIL: test_parallel_duplicate_requests"],
            "fault_simulation":["FAIL: test_core_tasks_survive_queue_pressure","FAIL: test_earliest_deadline_within_same_priority"],
            "experiment_ablation":["FAIL: test_tenant_boundaries","FAIL: test_effective_versions_and_tombstones"]
        }
        for project in DATA["projects"]:
            with self.subTest(project=project["id"]),tempfile.TemporaryDirectory() as temporary:
                folder=self.unpack(project,temporary)
                result=self.run_project(folder,"test_project.py")
                self.assertNotEqual(result.returncode,0)
                for marker in expected[project["id"]]:
                    self.assertIn(marker,result.stderr,result.stdout+result.stderr)
    def test_ablation_improves_the_intended_slices(self):
        project=next(p for p in DATA["projects"] if p["id"]=="experiment_ablation")
        with tempfile.TemporaryDirectory() as temporary:
            folder=self.unpack(project,temporary)
            result=self.run_project(folder,"ablation.py")
            self.assertEqual(result.returncode,0,result.stderr)
            modes={row["mode"]:row for row in map(json.loads,result.stdout.splitlines())}
            self.assertLess(modes["raw"]["slices"]["tenant"]["accuracy"],1)
            self.assertEqual(modes["permissions"]["slices"]["tenant"]["accuracy"],1)
            self.assertLess(modes["permissions"]["slices"]["policy"]["accuracy"],1)
            self.assertEqual(modes["temporal"]["slices"]["policy"]["accuracy"],1)
            self.assertLess(modes["temporal"]["slices"]["language"]["accuracy"],1)
            self.assertTrue(all(group["accuracy"]==1 for group in modes["full"]["slices"].values()))
    def test_priority_tradeoff_is_visible_in_the_delivered_experiment(self):
        project=next(p for p in DATA["projects"] if p["id"]=="fault_simulation")
        with tempfile.TemporaryDirectory() as temporary:
            folder=self.unpack(project,temporary)
            result=self.run_project(folder,"compare.py")
            self.assertEqual(result.returncode,0,result.stderr)
            rows={row["scenario"]:row for row in map(json.loads,result.stdout.splitlines())}
            outage=rows["outage"]
            self.assertGreater(outage["reference"]["core_completed"],outage["starter"]["core_completed"])
            fairness=rows["fairness"]
            self.assertEqual(fairness["reference"]["core_completed"],fairness["starter"]["core_completed"])
            self.assertLess(fairness["reference"]["other_completed"],fairness["starter"]["other_completed"])

if __name__=="__main__":
    unittest.main(verbosity=2)
