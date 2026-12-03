"""Execute the Principal project extracted from the actual offline textbook download."""
import base64,io,json,shutil,subprocess,sys,tempfile,unittest,zipfile
from html.parser import HTMLParser
from pathlib import Path
from download_support import course_path, download_bytes
ROOT=Path(__file__).resolve().parents[1]

class Links(HTMLParser):
    def __init__(self):super().__init__();self.href=None
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='a' and a.get('id')=='eng-download-capstone-principal-strategy':self.href=a['href']

class PrincipalDownload(unittest.TestCase):
    def test_learner_workflow_from_download(self):
        parser=Links();parser.feed(course_path(ROOT).read_text(encoding='utf-8'));self.assertIsNotNone(parser.href)
        with tempfile.TemporaryDirectory() as directory:
            with zipfile.ZipFile(io.BytesIO(download_bytes(parser.href)))as archive:archive.extractall(directory)
            project=Path(directory)/'capstone-principal-strategy'
            for name in ['lesson.html','rfc-example.md','review-rubric.json','case.json','migration_drill.py']:self.assertTrue((project/name).is_file(),name)
            def run(*args,expected=0):
                r=subprocess.run([sys.executable,'-B',*args],cwd=project,capture_output=True,text=True,encoding='utf-8',timeout=120)
                self.assertEqual(r.returncode,expected,r.stdout+r.stderr)
            run('test_project.py')
            shutil.copyfile(project/'reference.py',project/'learner.py')
            run('evaluate.py','--module','learner','--seed','9197','--report','result.json')
            report=json.loads((project/'result.json').read_text(encoding='utf-8'));self.assertTrue(report['passed']);self.assertEqual(report['implementation'],'learner');self.assertEqual(report['stage'],'decision-models');self.assertEqual(len(report['checks']),7)
            run('scenario.py','--module','learner','--output','scenario.json')
            result=json.loads((project/'scenario.json').read_text(encoding='utf-8'));self.assertEqual(result['portfolios'][0]['projects'],['ledger','observe','shard']);self.assertEqual(result['portfolios'][1]['projects'],['buy-platform','ledger'])
if __name__=='__main__':unittest.main(verbosity=2)
