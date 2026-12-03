"""Exercise the actual downloadable offline post-training project."""
import base64
from html.parser import HTMLParser
import io
import json
import os
from pathlib import Path
from download_support import course_path, download_bytes
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]


class Download(HTMLParser):
    def __init__(self):
        super().__init__()
        self.href = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'a' and attrs.get('id') == 'eng-download-capstone-post-training':
            self.href = attrs.get('href')


class PostTrainingDownloadTests(unittest.TestCase):
    def test_reference_and_mutation_regressions(self):
        result = subprocess.run([sys.executable, '-B', 'test_project.py'],
                                cwd=ROOT / 'practice/capstones/post-training',
                                capture_output=True, text=True, encoding='utf-8', timeout=90)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_download_learner_and_full_cpu_study(self):
        parser = Download()
        parser.feed(course_path(ROOT).read_text(encoding='utf-8'))
        prefix = 'data:application/zip;base64,'
        self.assertTrue(parser.href and parser.href.startswith((prefix, 'downloads/projects/')), 'Rebuild index.html before testing downloads')
        with tempfile.TemporaryDirectory() as directory:
            with zipfile.ZipFile(io.BytesIO(download_bytes(parser.href))) as package:
                package.extractall(directory)
            project = Path(directory) / 'capstone-post-training'
            def run(*args, expected=0):
                result = subprocess.run([sys.executable, '-B', *args], cwd=project,
                                        env=dict(os.environ, PYTHONUTF8='1'), capture_output=True,
                                        text=True, encoding='utf-8', timeout=90)
                self.assertEqual(result.returncode, expected, result.stdout + result.stderr)
            run('evaluate.py', '--module', 'starter', '--report', 'starter.json', expected=1)
            self.assertFalse(json.loads((project / 'starter.json').read_text(encoding='utf-8'))['passed'])
            shutil.copyfile(project / 'reference.py', project / 'learner.py')
            run('evaluate.py', '--module', 'learner', '--seed', '6271', '--report', 'implementation.json')
            self.assertTrue(json.loads((project / 'implementation.json').read_text(encoding='utf-8'))['passed'])
            run('study.py', '--module', 'learner', '--seed', '6271', '--steps', '30', '--output', 'runs/demo')
            report = json.loads((project / 'runs/demo/results.json').read_text(encoding='utf-8'))
            self.assertTrue(report['passed'])
            self.assertEqual(report['project'], 'post-training')
            self.assertEqual(report['implementation'], 'learner')
            self.assertEqual(report['heldout']['overall']['groups'], 18)
            self.assertEqual(report['reward_hacking']['decision']['action'], 'reject')
            self.assertEqual(report['decision']['action'], 'reject')
            self.assertFalse(report['release_ready'])


if __name__ == '__main__':
    unittest.main(verbosity=2)
