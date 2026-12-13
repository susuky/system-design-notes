"""Exercise actual HTTP sync conflicts and the real tutor proxy contract."""
import importlib.util
import json
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('study_server', ROOT / 'tools/study_server.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class Provider(BaseHTTPRequestHandler):
    calls = []
    answer = 'Which input breaks your invariant?'
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        self.calls.append((body, self.headers.get('Authorization')))
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps({'choices': [{'message': {'content': self.answer}}]}).encode())
    def log_message(self, *_):
        pass


class StudyServiceTest(unittest.TestCase):
    def setUp(self):
        Provider.answer = 'Which input breaks your invariant?'
        self.tmp = tempfile.TemporaryDirectory()
        base = Path(self.tmp.name)
        self.root = base / 'public'
        self.root.mkdir()
        (self.root / 'index.html').write_text('course')
        (self.root / '.env').write_text('private')
        self.provider = ThreadingHTTPServer(('127.0.0.1', 0), Provider)
        self.server = module.StudyServer(('127.0.0.1', 0), self.root, base / 'progress', token='test-connection-code', api_key='test-provider-key', endpoint=f'http://127.0.0.1:{self.provider.server_port}/chat/completions', model='test-model')
        for server in [self.provider, self.server]:
            threading.Thread(target=server.serve_forever, daemon=True).start()
        self.url = f'http://127.0.0.1:{self.server.server_port}'
    def tearDown(self):
        for server in [self.server, self.provider]:
            server.shutdown()
            server.server_close()
        self.tmp.cleanup()
    def call(self, path, payload=None, token='test-connection-code', origin=None):
        headers = {'Content-Type': 'application/json', 'X-Study-Token': token}
        if origin:
            headers['Origin'] = origin
        request = Request(self.url + path, data=json.dumps(payload).encode() if payload is not None else None, headers=headers)
        try:
            with urlopen(request, timeout=5) as result:
                return result.status, json.load(result)
        except HTTPError as error:
            return error.code, json.load(error)
    def bundle(self, course='dsa', attempts=None):
        return {'format': 'course-learning-progress', 'version': 1, 'course': course, 'training': {'course': course, 'history': attempts or []}, 'storage': {}}
    def test_two_devices_must_merge_before_overwrite(self):
        code, empty = self.call('/api/progress/dsa')
        self.assertEqual((code, empty['revision'], empty['bundle']), (200, 0, None))
        first = self.bundle(attempts=[{'id': 'a', 'when': 1}])
        self.assertEqual(self.call('/api/progress/dsa', {'revision': 0, 'bundle': first})[0], 200)
        code, latest = self.call('/api/progress/dsa', {'revision': 0, 'bundle': self.bundle()})
        self.assertEqual(code, 409)
        self.assertEqual(latest['bundle'], first)
        merged = self.bundle(attempts=first['training']['history'] + [{'id': 'b', 'when': 2}])
        self.assertEqual(self.call('/api/progress/dsa', {'revision': latest['revision'], 'bundle': merged})[0], 200)
        self.assertEqual(self.call('/api/progress/dsa')[1]['bundle'], merged)
        self.assertEqual(self.call('/api/progress/sd')[1]['bundle'], None)
    def test_wrong_course_and_connection_do_not_replace_progress(self):
        self.assertEqual(self.call('/api/progress/dsa', {'revision': 0, 'bundle': self.bundle('sd')})[0], 400)
        self.assertEqual(self.call('/api/progress/dsa', token='wrong')[0], 401)
        self.assertEqual(self.call('/api/study-status', origin='http://unrelated.example')[0], 403)
        self.assertEqual(self.call('/api/progress/dsa')[1]['revision'], 0)
        with self.assertRaises(HTTPError) as denied:
            urlopen(self.url + '/.env')
        self.assertEqual(denied.exception.code, 404)
    def test_tutor_sends_actual_reasoning_and_receives_actual_http_reply(self):
        payload = {'course': 'dsa', 'context': 'Find the smallest failing input.', 'messages': [{'role': 'user', 'content': 'I assume all numbers are positive.'}]}
        code, response = self.call('/api/study-tutor', payload)
        self.assertEqual(code, 200)
        self.assertEqual(response['reply'], 'Which input breaks your invariant?')
        sent, auth = Provider.calls[-1]
        self.assertEqual(sent['model'], 'test-model')
        self.assertEqual(sent['messages'][-1]['content'], payload['messages'][0]['content'])
        self.assertIn(payload['context'], sent['messages'][0]['content'])
        self.assertEqual(auth, 'Bearer test-provider-key')
        self.assertNotIn('test-provider-key', json.dumps(response))
    def test_unconfigured_tutor_reports_actionable_state(self):
        self.server.api_key = ''
        code, result = self.call('/api/study-tutor', {'course': 'dsa', 'messages': [{'role': 'user', 'content': 'Help'}]})
        self.assertEqual(code, 400)
        self.assertIn('自問練習', result['error'])
        self.assertFalse(self.call('/api/study-status')[1]['tutor'])
    def test_review_sends_version_and_criteria_to_actual_provider(self):
        packet = {'stage': 'swe-queue', 'revision': 3, 'submittedAt': 1234, 'criteria': ['Explain the invariant'], 'work': {'artifact': 'queue.py', 'result': 'bounded at 3 workers'}, 'challenge': 'Double the load'}
        code, result = self.call('/api/study-tutor', {'course': 'dsa', 'purpose': 'review', 'context': json.dumps(packet), 'messages': [{'role': 'user', 'content': 'Review this revision.'}]})
        self.assertEqual(code, 200)
        self.assertEqual((result['source'], result['model']), ('ai', 'test-model'))
        sent, _ = Provider.calls[-1]
        self.assertIn('AI engineering work reviewer', sent['messages'][0]['content'])
        self.assertIn(json.dumps(packet), sent['messages'][0]['content'])
        self.assertIn('no automatic file access', sent['messages'][0]['content'])
        self.assertEqual(result['assessment']['status'], 'needs_evidence')

    def test_review_rubric_and_changed_constraint_defense(self):
        packet = {'stage': 'swe-contract', 'revision': 1, 'submittedAt': 12,
                  'criteria': ['Bound admission'], 'criterionIds': ['c1'],
                  'work': {'evidence': 'assert max_active == 3; PASS 20/20'}}
        rubric = {'status': 'reviewed', 'verdict': 'ready', 'summary': 'The bound is measured.',
                  'criteria': [{'id': 'c1', 'score': 2, 'evidence': 'max_active == 3',
                                'feedback': 'Measure cancellation under backpressure.'}],
                  'challenge': 'Double producers without changing the memory bound.',
                  'defense': {'status': 'passed', 'evidence': '8 producers, max_active=3', 'feedback': 'The revised run supports the bound.'}}
        Provider.answer = json.dumps(rubric)
        payload = {'course': 'dsa', 'purpose': 'review', 'review': packet,
                   'context': json.dumps(packet), 'messages': [{'role': 'user', 'content': 'Review this work.'}]}
        code, first = self.call('/api/study-tutor', payload)
        self.assertEqual(code, 200)
        self.assertEqual(first['assessment']['status'], 'reviewed')
        self.assertEqual(first['assessment']['defense']['status'], 'pending')
        self.assertIn('max_active == 3', first['reply'])
        payload['messages'].extend([{'role': 'assistant', 'content': first['reply']},
                                    {'role': 'user', 'content': 'I kept capacity=3 and ran 8 producers; max_active=3. I rejected unbounded admission.'}])
        self.assertEqual(self.call('/api/study-tutor', payload)[1]['assessment']['defense']['status'], 'passed')
        rubric['criteria'][0]['score'] = 1
        Provider.answer = json.dumps(rubric)
        self.assertEqual(self.call('/api/study-tutor', payload)[1]['assessment']['verdict'], 'revise')
        rubric['criteria'][0]['evidence'] = ''
        Provider.answer = json.dumps(rubric)
        self.assertEqual(self.call('/api/study-tutor', payload)[1]['assessment']['status'], 'needs_evidence')

    def test_review_keeps_selected_source_and_output_without_silent_truncation(self):
        context = 'start\n' + 'line of selected source\n' * 1800 + 'FINAL RAW OUTPUT: PASS 20/20'
        code, _ = self.call('/api/study-tutor', {'course': 'dsa', 'purpose': 'review', 'context': context,
                                                'messages': [{'role': 'user', 'content': 'Review the attached source and output.'}]})
        self.assertEqual(code, 200)
        self.assertIn('FINAL RAW OUTPUT: PASS 20/20', Provider.calls[-1][0]['messages'][0]['content'])
        calls = len(Provider.calls)
        code, error = self.call('/api/study-tutor', {'course': 'dsa', 'purpose': 'review', 'context': 'x' * 120001,
                                                    'messages': [{'role': 'user', 'content': 'Review'}]})
        self.assertEqual(code, 400)
        self.assertEqual(len(Provider.calls), calls)
        self.assertIn('120,000', error['error'])


if __name__ == '__main__':
    unittest.main()

