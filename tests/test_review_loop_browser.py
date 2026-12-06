"""Exercise the actual reader, private HTTP tutor contract, free path and exports."""
import importlib.util
import json
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('study_server', ROOT / 'tools/study_server.py')
server_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(server_module)


class FixtureProvider(BaseHTTPRequestHandler):
    calls = []
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        self.calls.append(body)
        context = body['messages'][0]['content'].split('Problem context:\n', 1)[1]
        packet = json.loads(context)
        latest = body['messages'][-1]['content']
        if latest == 'MISSING':
            answer = {'status': 'needs_evidence', 'verdict': 'needs_evidence', 'summary': 'Please attach the failing test output.'}
        else:
            answered = latest.startswith('DEFENSE:')
            answer = {'status': 'reviewed', 'verdict': 'ready', 'summary': 'The supplied failing input and repair are reviewable.',
                      'criteria': [{'id': f'c{i+1}', 'score': 2, 'evidence': 'assert len(queue) <= 3; PASS bounded',
                                    'feedback': 'Repeat with eight producers and cancellation.'} for i, _ in enumerate(packet['criteria'])],
                      'challenge': 'Double producers while retaining the memory bound.',
                      'defense': {'status': 'passed' if answered else 'pending',
                                  'evidence': latest if answered else '', 'feedback': 'The new run retains max_active=3.' if answered else 'State the measurement and rejected alternative.'}}
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps({'choices': [{'message': {'content': json.dumps(answer)}}]}).encode())
    def log_message(self, *_):
        pass


def fill_work(page):
    values = {'artifact': 'learner.py', 'command': 'python -m unittest test_queue',
              'result': 'Before: accepted 4 jobs into capacity 3. After: PASS bounded.',
              'decision': 'Reject admission at capacity to keep memory bounded.',
              'english': 'I rejected an unbounded queue because overload would exhaust memory.'}
    for key, value in values.items():
        page.locator(f'[data-prof-form] [name="{key}"]').fill(value)
    page.locator('.professional-attachments summary').click()
    page.locator('[data-prof-evidence]').set_input_files({'name': 'learner.py', 'mimeType': 'text/plain',
                                                          'buffer': b'assert len(queue) <= 3\n# raw output: PASS bounded'})
    page.wait_for_function("() => document.querySelector('[name=evidence]').value.includes('PASS bounded')")
    page.locator('[data-prof-form] button[type=submit]').click()


def run_case(browser, repo, width, paid):
    with tempfile.TemporaryDirectory() as tmp:
        provider = ThreadingHTTPServer(('127.0.0.1', 0), FixtureProvider)
        service = server_module.StudyServer(('127.0.0.1', 0), ROOT.parent, Path(tmp) / 'progress',
                                           api_key='fixture-key', endpoint=f'http://127.0.0.1:{provider.server_port}/chat/completions', model='fixture-reviewer')
        for server in [provider, service]:
            threading.Thread(target=server.serve_forever, daemon=True).start()
        context = browser.new_context(viewport={'width': width, 'height': 900})
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        try:
            page.goto(f'http://127.0.0.1:{service.server_port}/{repo}/index.html#professional-practice')
            page.wait_for_function('() => window.ProfessionalPractice && window.CareerTraining && window.StudyDialogue')
            page.locator('.gallery-catalog [data-gallery-choice="swe"]').click()
            page.locator('.gallery-catalog [data-gallery-choice="swe-contract"]').click()
            fill_work(page)
            if paid:
                page.locator('[data-prof-ai-review]').click()
                page.locator('#study-answer').fill('MISSING')
                page.locator('#study-send').click()
                page.wait_for_function("() => window.StudyDialogue.snapshot().sessions.some(s=>s.turns.some(t=>t.assessment?.status==='needs_evidence'))")
                assert page.evaluate('ProfessionalPractice.progress().aiFeedback') == 0
                page.locator('#study-answer').fill('Review the selected code and raw output against every criterion.')
                page.locator('#study-send').click()
                page.wait_for_function('() => ProfessionalPractice.progress().aiFeedback===1')
                assert page.evaluate('ProfessionalPractice.progress().completed') == 0
                assert 'PASS bounded' in FixtureProvider.calls[-1]['messages'][0]['content']
                page.locator('#study-answer').fill('DEFENSE: I used eight producers; max_active=3 and pending=0 after cancellation. I rejected unbounded admission because the memory limit is fixed.')
                page.locator('#study-send').click()
                page.wait_for_function('() => ProfessionalPractice.progress().completed===1')
                page.get_by_role('button', name='回到作品修訂').click()
                assert page.locator('.professional-feedback').count() >= 1
                page.locator('[data-prof-form] [name=decision]').fill('Revised: measure cancellation while the producer is blocked.')
                assert page.evaluate('ProfessionalPractice.progress().aiFeedback') == 0
                assert page.evaluate("ProfessionalPractice.snapshot().rows['swe-contract'].history.length") >= 1
            else:
                rehearsal = page.locator('[data-prof-rehearsal]')
                rehearsal.locator('[name=c1]').fill('Saved counterexample: capacity 3, fourth admission rejected.')
                page.reload()
                rehearsal = page.locator('[data-prof-rehearsal]')
                assert rehearsal.locator('[name=c1]').input_value().startswith('Saved counterexample')
                if not rehearsal.is_visible():
                    page.locator('details.professional-rehearsal > summary').click()
                for textarea in rehearsal.locator('textarea').all():
                    textarea.fill('Eight producers; max_active=3, pending=0; python -m unittest. I rejected unbounded admission to preserve memory.')
                rehearsal.locator('button[type=submit]').click()
                page.wait_for_function("() => ProfessionalPractice.snapshot().selected==='swe-queue'")
                assert page.evaluate('ProfessionalPractice.progress().independent') == 1
                assert page.evaluate('ProfessionalPractice.progress().aiFeedback') == 0
            page.locator('[data-prof-career]').click()
            assert page.locator('#career-training-panel').is_visible()
            assert page.locator('#professional-content').is_hidden()
            page.reload()
            assert page.locator('#career-training-panel').is_visible()
            bundle = page.evaluate('CourseTraining.buildBundle()')
            course = 'sd' if repo.startswith('system') else 'dsa'
            assert course + '-career-training-v1' in bundle['storage']
            assert course + '-professional-practice-v1' in bundle['storage']
            assert not page.evaluate('document.documentElement.scrollWidth > innerWidth + 1')
            page.locator('[data-career-back]').click()
            assert page.locator('#professional-content').is_visible()
            evidence = ROOT.parent / '.review-20261206-iteration'
            evidence.mkdir(exist_ok=True)
            page.screenshot(path=str(evidence / f'{course}-{width}-review-loop.png'), full_page=True)
            assert errors == [], errors
            print(json.dumps({'course': course, 'width': width, 'path': 'AI' if paid else 'free', 'passed': True}), flush=True)
        finally:
            context.close()
            for server in [service, provider]:
                server.shutdown()
                server.server_close()


if __name__ == '__main__':
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            for repo in ['system-design-notes', 'data-structures-algorithms-notes']:
                for width, paid in [(320, False), (1440, True)]:
                    run_case(browser, repo, width, paid)
        finally:
            browser.close()
    print('PASS actual HTTP review loop, source attachments, refusal, defense, free progression, drafts, career entry and export')
