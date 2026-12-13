"""Rebuild the downloaded source archive in an unrelated directory."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from package_source import source_name

class SourcePackageTests(unittest.TestCase):
    def test_source_download_rebuilds_both_reading_editions(self):
        with TemporaryDirectory(prefix='renamed-course-') as temporary:
            target = Path(temporary)
            with ZipFile(ROOT / source_name(ROOT)) as archive:
                names = set(archive.namelist())
                self.assertIn('tools/course_assets.py', names)
                for required in ('tools/gallery_visuals.py','tools/gallery_pages.py','source/gallery.js','source/gallery.css','tests/test_gallery_browser.py','tests/test_assessment_feedback.js'):
                    self.assertIn(required, names)
                self.assertIn('source/capstone-visuals.js', names)
                self.assertNotIn('index.html', names)
                self.assertNotIn('offline.html', names)
                self.assertNotIn(source_name(ROOT), names)
                self.assertFalse(any(n.startswith(('assets/', 'downloads/', 'docs/review/')) for n in names))
                archive.extractall(target)
            result = subprocess.run([sys.executable, 'build.py'], cwd=target, capture_output=True,
                                    text=True, encoding='utf-8', timeout=180)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertTrue((target / 'index.html').is_file())
            self.assertTrue((target / 'offline.html').is_file())
            self.assertTrue((target / 'assets/course.css').is_file())
            self.assertTrue(list((target / 'downloads/projects').glob('*.zip')))
            self.assertLess((target / 'index.html').stat().st_size, (target / 'offline.html').stat().st_size)
            if (target / 'vendor/pyodide').is_dir():
                self.assertTrue((target / 'assets/python-runtime.js').is_file())

if __name__ == '__main__':
    unittest.main()
