"""An accepted answer counts immediately, including after pause and reload."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright, expect


def main():
    root = Path(__file__).resolve().parents[1]
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={'width': 390, 'height': 844})
            page.goto(f'http://127.0.0.1:{server.server_port}/index.html#learning-progress')
            row = page.locator('#training-chapter-progress .training-chapter-row').first
            row.get_by_role('button', name='開始', exact=True).click()
            expect(page.locator('.practice-form')).to_be_visible()
            question = page.evaluate('''() => CoursePractice.questions.find(q => q.prompt === document.getElementById('practice-prompt').textContent)''')
            if question['type'] == 'choice':
                page.locator(f'.practice-form input[name="answer"][value="{question["answer"]}"]').check()
            else:
                page.locator('.practice-form input[name="answer"]').fill(str(question['answer']))
            page.locator('#practice-confidence').select_option('sure')
            page.locator('.practice-form button[type=submit]').click()
            expect(page.locator('.practice-feedback')).to_contain_text('答對了')
            assert page.locator('#practice-content progress').evaluate('(p) => p.value') == 1
            page.locator('#practice-pause').click()
            expect(page.locator('#training-plan-copy')).to_contain_text('已作答 1 /')
            page.reload()
            expect(page.locator('#training-plan-copy')).to_contain_text('已作答 1 /')
            resume = page.locator('#training-start')
            if not resume.is_visible():
                resume = page.locator('[data-daily-kind="resume"]').first
            resume.click()
            expect(page.locator('.practice-feedback')).to_contain_text('答對了')
            assert page.locator('#practice-content progress').evaluate('(p) => p.value') == 1
            browser.close()
        print('Accepted answer: progress=1 before Next; paused count=1; reload and feedback preserved.')
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
