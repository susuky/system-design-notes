"""Exercise the launcher against actual HTTP servers, including windowed logging."""
import importlib.machinery
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import threading
import unittest
from unittest.mock import patch
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
loader = importlib.machinery.SourceFileLoader('study_launcher', str(ROOT / 'tools/start_study.pyw'))
spec = importlib.util.spec_from_loader(loader.name, loader)
launcher = importlib.util.module_from_spec(spec)
loader.exec_module(launcher)


class Provider(BaseHTTPRequestHandler):
    calls = []

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        self.calls.append((body, self.headers.get('Authorization')))
        response = json.dumps({'choices': [{'message': {'content': 'Which measured result changes your decision?'}}]}).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(response)))
        self.end_headers()
        self.wfile.write(response)

    def log_message(self, *_):
        pass


class LauncherTest(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.base = Path(self.temporary.name)
        self.courses = self.base / 'courses'
        for folder, label in launcher.COURSES.values():
            (self.courses / folder).mkdir(parents=True)
            (self.courses / folder / 'index.html').write_text(label, encoding='utf-8')
        self.controller = launcher.ServiceController(self.courses, self.base / 'progress', port=0)

    def tearDown(self):
        self.controller.stop()
        self.temporary.cleanup()

    def request(self, path, payload=None, token=None):
        base = self.controller.url().split('/data-structures-algorithms-notes')[0]
        headers = {'Content-Type': 'application/json'}
        if token is not None:
            headers['X-Study-Token'] = token
        request = Request(base + path, headers=headers,
                          data=json.dumps(payload).encode() if payload is not None else None)
        try:
            with urlopen(request, timeout=4) as response:
                return response.status, json.load(response)
        except HTTPError as error:
            return error.code, json.load(error)

    def bundle(self, notes):
        return {'format': 'course-learning-progress', 'version': 1, 'course': 'dsa',
                'training': {'course': 'dsa', 'notes': notes}, 'storage': {}}

    def test_finds_extracted_bundle_source_and_frozen_executable(self):
        self.assertEqual(launcher.find_course_root(self.courses), self.courses)
        tools = self.courses / 'data-structures-algorithms-notes' / 'tools'
        tools.mkdir()
        self.assertEqual(launcher.find_course_root(tools), self.courses)
        with patch.object(sys, 'frozen', True, create=True), patch.object(sys, 'executable', str(self.courses / 'study-launcher.exe')):
            self.assertEqual(launcher.find_course_root(), self.courses)
        self.assertIsNone(launcher.find_course_root(self.base / 'unrelated' / 'nested' / 'folder'))

    def test_isolated_run_arguments_keep_double_click_defaults(self):
        defaults = launcher.parse_args([])
        self.assertEqual(defaults.port, 8765)
        self.assertFalse(defaults.no_browser)
        self.assertIsNone(defaults.data_dir)
        isolated = launcher.parse_args(['--port', '0', '--data-dir', str(self.base / 'isolated-progress'), '--no-browser'])
        self.assertEqual(isolated.port, 0)
        self.assertTrue(isolated.no_browser)
        self.assertEqual(isolated.data_dir, self.base / 'isolated-progress')

    def test_default_loopback_and_windowed_get_without_stderr(self):
        self.controller.start(api_key='ignored-because-ai-not-selected', model='also-ignored')
        self.assertEqual(self.controller.server.server_address[0], '127.0.0.1')
        self.assertEqual(self.controller.token, '')
        self.assertEqual(self.request('/api/study-status'), (200, {'sync': True, 'tutor': False}))
        with patch.object(sys, 'stderr', None):
            for course in ('dsa', 'sd'):
                with urlopen(self.controller.url(course), timeout=4) as response:
                    self.assertEqual(response.status, 200)
                    self.assertIn(launcher.COURSES[course][1], response.read().decode())

    def test_lan_token_actual_tutor_and_two_independent_clients(self):
        provider = ThreadingHTTPServer(('127.0.0.1', 0), Provider)
        threading.Thread(target=provider.serve_forever, daemon=True).start()
        key = 'launcher-test-key-not-to-persist'
        try:
            self.controller.start(lan=True, use_ai=True, api_key=key, model='stub-model',
                                  endpoint=f'http://127.0.0.1:{provider.server_port}/chat/completions')
            self.assertEqual(self.controller.server.server_address[0], '0.0.0.0')
            token = self.controller.token
            self.assertTrue(token)
            self.assertEqual(self.request('/api/study-status')[0], 401)
            self.assertEqual(self.request('/api/study-status', token=token)[1]['tutor'], True)
            payload = {'course': 'dsa', 'context': 'Bounded workers', 'messages': [{'role': 'user', 'content': 'I will measure the running count.'}]}
            code, reply = self.request('/api/study-tutor', payload, token)
            self.assertEqual((code, reply['reply']), (200, 'Which measured result changes your decision?'))
            self.assertEqual(Provider.calls[-1][1], 'Bearer ' + key)
            self.assertEqual(Provider.calls[-1][0]['model'], 'stub-model')
            self.assertEqual(Provider.calls[-1][0]['messages'][-1], payload['messages'][0])
            # Two clients both begin at revision 0. A stale second write gets the actual first note.
            initial_a = self.request('/api/progress/dsa', token=token)[1]
            initial_b = self.request('/api/progress/dsa', token=token)[1]
            self.assertEqual(self.request('/api/progress/dsa', {'revision': initial_a['revision'], 'bundle': self.bundle({'a': 'first device'})}, token)[0], 200)
            code, current = self.request('/api/progress/dsa', {'revision': initial_b['revision'], 'bundle': self.bundle({'b': 'second device'})}, token)
            self.assertEqual(code, 409)
            notes = dict(current['bundle']['training']['notes'], b='second device')
            self.assertEqual(self.request('/api/progress/dsa', {'revision': current['revision'], 'bundle': self.bundle(notes)}, token)[0], 200)
            self.assertEqual(self.request('/api/progress/dsa', token=token)[1]['bundle']['training']['notes'], {'a': 'first device', 'b': 'second device'})
            for path in self.base.rglob('*'):
                if path.is_file():
                    self.assertNotIn(key, path.read_text(encoding='utf-8'))
            self.assertNotIn(key, self.controller.url())
        finally:
            provider.shutdown()
            provider.server_close()

    def test_stop_releases_port_and_progress_resumes(self):
        self.controller.start()
        address = self.controller.url()
        port = self.controller.server.server_port
        old_server = self.controller.server
        self.request('/api/progress/dsa', {'revision': 0, 'bundle': self.bundle({'saved': 'continue tomorrow'})})
        self.controller.stop()
        self.assertEqual(old_server.api_key, '')
        with self.assertRaises((URLError, TimeoutError, ConnectionError)):
            urlopen(address, timeout=1)
        self.controller.port = port
        self.controller.start()
        self.assertEqual(self.request('/api/progress/dsa')[1]['bundle']['training']['notes']['saved'], 'continue tomorrow')

    def test_incomplete_ai_configuration_is_actionable_and_not_started(self):
        for values, expected in (({'api_key': 'x'}, '模型名稱'), ({'model': 'x'}, 'API key'), ({'api_key': 'x', 'model': 'x', 'endpoint': 'missing-url'}, 'API URL')):
            with self.assertRaisesRegex(ValueError, expected):
                self.controller.start(use_ai=True, **values)
            self.assertFalse(self.controller.running)


if __name__ == '__main__':
    unittest.main()
