"""Execute the actual offline textbook download, including the learner module path."""
import base64
from html.parser import HTMLParser
import io,json,os,shutil,subprocess,sys,tempfile,unittest,zipfile
from pathlib import Path
from download_support import course_path, download_bytes
ROOT=Path(__file__).resolve().parents[1]
PROJECT='research-reproduction'

class Download(HTMLParser):
    def __init__(self):super().__init__();self.href=None
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs)
        if tag=='a' and attrs.get('id')=='eng-download-capstone-'+PROJECT:self.href=attrs.get('href')

class DownloadTests(unittest.TestCase):
    def test_actual_download_and_learner_reports(self):
        parser=Download();parser.feed(course_path(ROOT).read_text(encoding='utf-8'))
        prefix='data:application/zip;base64,'
        self.assertTrue(parser.href and parser.href.startswith((prefix, 'downloads/projects/')),'Rebuild index.html before testing downloads')
        with tempfile.TemporaryDirectory() as directory:
            with zipfile.ZipFile(io.BytesIO(download_bytes(parser.href))) as package:package.extractall(directory)
            project=Path(directory)/('capstone-'+PROJECT)
            def run(*args,expected=0):
                result=subprocess.run([sys.executable,'-B',*args],cwd=project,env=dict(os.environ,PYTHONUTF8='1'),capture_output=True,text=True,encoding='utf-8',timeout=120)
                self.assertEqual(result.returncode,expected,result.stdout+result.stderr)
            run('test_project.py')
            run('evaluate.py','--module','starter','--report','starter.json',expected=1)
            self.assertFalse(json.loads((project/'starter.json').read_text())['passed'])
            shutil.copyfile(project/'reference.py',project/'learner.py')
            run('evaluate.py','--module','learner','--seed','997','--report','learner.json')
            report=json.loads((project/'learner.json').read_text())
            self.assertTrue(report['passed']);self.assertEqual(report['implementation'],'learner');self.assertEqual(report['project'],PROJECT)
            run('study.py','--module','learner','--seeds','11','23','37','--steps','8','--output','study')
            run('finalize.py','--study','study','--report','heldout.json')
            trained=json.loads((project/'study/results.json').read_text());self.assertTrue(trained['passed']);self.assertEqual(trained['stage'],'paired-study')
            self.assertEqual(len(trained['results']),12)
            final=json.loads((project/'heldout.json').read_text());self.assertTrue(final['passed']);self.assertEqual(final['stage'],'heldout-test')

if __name__=='__main__':unittest.main(verbosity=2)
