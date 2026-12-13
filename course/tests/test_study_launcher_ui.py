"""Real Windows Tk controls start the server used by two browser contexts and an AI stub."""
from pathlib import Path
import json
import tempfile
import threading
import tkinter as tk
from unittest.mock import patch
from http.server import ThreadingHTTPServer
from urllib.error import URLError
from urllib.request import urlopen

from playwright.sync_api import sync_playwright, expect
from test_study_launcher import launcher, Provider, ROOT
from test_study_launcher_preferences import MemoryCredentials


def main():
    with tempfile.TemporaryDirectory() as temporary:
        provider = ThreadingHTTPServer(('127.0.0.1', 0), Provider)
        threading.Thread(target=provider.serve_forever, daemon=True).start()
        controller = launcher.ServiceController(ROOT.parent, Path(temporary) / 'progress', port=0)
        window = tk.Tk()
        opened = []
        app = launcher.LauncherApp(window, controller, opened.append, credentials=MemoryCredentials())
        key = 'gui-stub-key-only-in-memory'
        try:
            app.ai_check.invoke()
            app.lan_check.invoke()
            window.update()
            assert app.ai_frame.winfo_ismapped() and app.lan_frame.winfo_ismapped()
            app.api_key.set(key)
            app.model.set('gui-stub-model')
            app.endpoint.set(f'http://127.0.0.1:{provider.server_port}/chat/completions')
            assert app.ai_entries[0].cget('show')
            with patch.object(launcher, 'lan_addresses', return_value=['127.0.0.1']):
                app.start_button.invoke()
            window.update()
            assert controller.running and opened == [controller.paired_url('dsa')]
            assert app.action.get() == '停止服務'
            assert app.ai_entries[0].instate(['disabled'])
            assert app.connection_code.get() == controller.token
            assert app.device_url.get() == controller.paired_url('dsa')
            app.course_buttons['sd'].invoke()
            assert opened[-1] == controller.paired_url('sd')
            app.copy_code.invoke()
            assert window.clipboard_get() == controller.token
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(headless=True)
                contexts = [browser.new_context(), browser.new_context()]
                pages = [context.new_page() for context in contexts]
                course = 'dsa' if ROOT.name.startswith('data-') else 'sd'
                for index, page in enumerate(pages):
                    page.goto(controller.paired_url(course))
                    page.wait_for_function("document.getElementById('service-auto-sync')?.checked")
                    expect(page.locator('.course-service [role=status]')).to_contain_text('已同步', timeout=15000)
                    page.evaluate("location.hash='learning-progress'")
                    page.evaluate("i => {const b=CourseTraining.buildBundle();b.training.notes['launcher-device-'+i]='note '+i;CourseTraining.applyBundle(b,{reload:false});}", index)
                    page.locator('.training-sync > summary').click()
                    page.get_by_role('button', name='立即同步', exact=True).click()
                    expect(page.locator('.course-service [role=status]')).to_contain_text('已', timeout=15000)
                    assert page.locator('#service-auto-sync').is_checked()
                pages[0].get_by_role('button', name='立即同步', exact=True).click()
                for page in pages:
                    page.wait_for_function("() => CourseTraining.snapshot().notes['launcher-device-0']==='note 0' && CourseTraining.snapshot().notes['launcher-device-1']==='note 1'")
                pages[0].evaluate("location.hash='study-dialogue'")
                pages[0].locator('#study-mode').select_option('ai')
                pages[0].locator('#study-answer').fill('I measured the bounded queue length before changing capacity.')
                pages[0].locator('#study-send').click()
                expect(pages[0].locator('.study-transcript')).to_contain_text('Which measured result changes your decision?', timeout=15000)
                assert Provider.calls[-1][1] == 'Bearer ' + key
                assert Provider.calls[-1][0]['model'] == 'gui-stub-model'
                for page in pages:
                    assert key not in page.evaluate("JSON.stringify({local:{...localStorage},session:{...sessionStorage},bundle:CourseTraining.buildBundle()})")
                assert key not in str(opened)
                browser.close()
            for file in Path(temporary).rglob('*'):
                if file.is_file():
                    assert key not in file.read_text(encoding='utf-8')
            url = controller.url()
            app.start_button.invoke()
            window.update()
            assert not controller.running
            assert app.ai_entries[0].instate(['!disabled'])
            assert app.connection_code.get() == ''
            try:
                urlopen(url, timeout=1)
                raise AssertionError('Stopped launcher still serves HTTP')
            except (URLError, TimeoutError, ConnectionError):
                pass
            print('PASS', ROOT.name, 'native Tk start/stop, course buttons, token copy, two real browser contexts, actual HTTP AI stub, no key in browser/files', flush=True)
        finally:
            app.close()
            provider.shutdown()
            provider.server_close()


if __name__ == '__main__':
    main()
