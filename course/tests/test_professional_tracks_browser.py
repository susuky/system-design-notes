"""Exercise the real professional-practice UI without depending on course build order."""
from pathlib import Path
import json
import tempfile
import threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def main():
    script=(ROOT/'source/professional-tracks.js').read_text(encoding='utf-8')
    css=(ROOT/'source/professional-tracks.css').read_text(encoding='utf-8')
    html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:16px system-ui;margin:16px}*{box-sizing:border-box}'+css+'</style><div id="app"></div><script id="professional-download-data" type="application/json">{"href":"data:application/zip;base64,UEs="}</script><script>'+script+'</script><script>window.course=CourseProfessionalTracks.mount(document.getElementById("app"),{course:"dsa"});</script>'
    with tempfile.TemporaryDirectory() as directory:
        path=Path(directory);(path/'index.html').write_text(html,encoding='utf-8')
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=directory))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch()
                page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
                page.goto(f'http://127.0.0.1:{server.server_port}/')
                page.evaluate("course.open('swe-queue')")
                for width in [1440,390,320]:
                    page.set_viewport_size({'width':width,'height':900})
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),f'overflow at {width}'
                    assert page.locator('[data-prof-form] input[name=artifact]').is_visible()
                page.locator('[name=artifact]').fill('https://example.org/queue')
                page.locator('[name=command]').fill('python run.py --lab cpp-ring --implementation learner')
                page.locator('[name=result]').fill('capacity one: second push rejected; first value retained')
                page.locator('[name=decision]').fill('Use head and size to maintain constant space.')
                page.locator('[name=english]').fill('A failed push leaves the queue unchanged.')
                page.reload()
                assert page.locator('[name=result]').input_value().startswith('capacity one')
                page.locator('button[type=submit]').click()
                assert '已送出待評審' in page.locator('[data-prof-meta]').inner_text()
                with page.expect_download() as download:
                    page.locator('[data-prof-review]').click()
                review_path=path/'review.html';download.value.save_as(review_path)
                reviewer=browser.new_page();reviewer.goto(review_path.as_uri())
                reviewer.locator('[name=reviewer]').fill('Independent reviewer')
                for i in [0,1]:
                    reviewer.locator(f'[name=level{i}]').select_option('2')
                    reviewer.locator(f'[name=evidence{i}]').fill('capacity-one output and code line 12')
                reviewer.locator('[name=observed]').fill('The author predicted rejection and reproduced it.')
                reviewer.locator('[name=comment]').fill('Passed changed workload and explained the invariant.')
                reviewer.locator('[name=verdict]').select_option('ready')
                with reviewer.expect_download() as feedback:
                    reviewer.locator('button').click()
                feedback_path=path/'feedback.json';feedback.value.save_as(feedback_path)
                page.locator('[data-prof-import]').set_input_files(feedback_path)
                expect(page.locator('[data-prof-meta]')).to_contain_text('評審已通過')
                page.locator('[name=decision]').fill('New input exposed a different boundary; revise the design.')
                assert '版本 2' in page.locator('[data-prof-meta]').inner_text()
                assert '進行中' in page.locator('[data-prof-meta]').inner_text()
                assert page.locator('.professional-feedback').count()==0
                assert page.locator('[data-prof-review]').is_disabled()
                page.locator('button[type=submit]').click()
                page.locator('[data-prof-import]').set_input_files(feedback_path)
                expect(page.locator('[data-prof-status]')).to_contain_text('目前已送出的作品版本')
                assert page.locator('a[download]').first.get_attribute('href').startswith('data:application/zip;')
                assert not errors,errors
                browser.close()
                print('PASS professional browser: 1440/390/320 layout, persisted draft, submission, real reviewer HTML round-trip, invalidation, stale feedback rejection, offline download')
        finally: server.shutdown();server.server_close()

if __name__=='__main__':main()
