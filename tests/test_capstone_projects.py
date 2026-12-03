"""Extract the actual built HTML downloads, then run learner workflows in isolation."""
import base64
from html.parser import HTMLParser
import io
import json
from pathlib import Path
from download_support import course_path, download_bytes
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT=Path(__file__).resolve().parents[1]

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links={}
    def handle_starttag(self,tag,attrs):
        item=dict(attrs)
        if tag=="a" and item.get("id","").startswith("eng-download-capstone-"):
            self.links[item["id"].removeprefix("eng-download-capstone-")]=item.get("href","")

class CapstoneProjects(unittest.TestCase):
    def extract(self,name,directory):
        parser=Links()
        parser.feed(course_path(ROOT).read_text(encoding="utf-8"))
        link=parser.links[name]
        prefix="data:application/zip;base64,"
        self.assertTrue(link.startswith((prefix, 'downloads/projects/')))
        with zipfile.ZipFile(io.BytesIO(download_bytes(link))) as archive:
            archive.extractall(directory)
        project=Path(directory)/("capstone-"+name)
        self.assertTrue((project/"metadata.json").exists())
        return project

    def execute(self,project,*args,expected=0):
        result=subprocess.run([sys.executable,"-B"]+list(args),cwd=project,capture_output=True,text=True,encoding="utf-8",timeout=120)
        self.assertEqual(result.returncode,expected,result.stdout+result.stderr)
        return result.stdout

    def test_reliable_worker_from_actual_download(self):
        with tempfile.TemporaryDirectory() as directory:
            project=self.extract("reliable-worker",directory)
            self.assertTrue((project/"Dockerfile").is_file())
            self.assertTrue((project/"compose.yaml").is_file())
            self.execute(project,"test_project.py")
            shutil.copyfile(project/"reference.py",project/"learner.py")
            self.execute(project,"evaluate.py","--module","learner","--report","result.json")
            report=json.loads((project/"result.json").read_text(encoding="utf-8"))
            self.assertEqual(report["format"],"course-capstone-result")
            self.assertEqual(report["implementation"],"learner")
            self.assertTrue(report["passed"])
            self.assertEqual(len(report["checks"]),6)

    def test_research_stack_from_actual_download(self):
        with tempfile.TemporaryDirectory() as directory:
            project=self.extract("research-stack",directory)
            for name in ("softmax_reference.cu","softmax_starter.cu","kernel_cuda.py","test_cuda.py"):
                self.assertTrue((project/name).is_file(),name)
            self.execute(project,"test_project.py")
            shutil.copyfile(project/"reference.py",project/"learner.py")
            self.execute(project,"evaluate.py","--module","learner","--seed","4051","--report","result.json")
            report=json.loads((project/"result.json").read_text(encoding="utf-8"))
            self.assertEqual(report["implementation"],"learner")
            self.assertEqual(report["stage"],"primitives")
            self.assertTrue(report["passed"])
            self.assertEqual(len(report["checks"]),8)

if __name__=="__main__":
    unittest.main(verbosity=2)
