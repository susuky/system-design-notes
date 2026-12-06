"""Two independent browser stores, real JSON downloads/imports and refused writes."""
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
    html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:16px system-ui;margin:16px}*{box-sizing:border-box}'+css+'</style><div id="app"></div><script>'+script+'</script><script>window.course=CourseProfessionalTracks.mount(document.getElementById("app"),{course:"dsa"});course.open("swe-queue");</script>'
    with tempfile.TemporaryDirectory() as directory:
        folder=Path(directory);(folder/'index.html').write_text(html,encoding='utf-8')
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=directory))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch()
                contexts=[browser.new_context() for _ in range(3)]
                a,b,q=[c.new_page() for c in contexts]
                errors=[]
                for page in [a,b,q]:
                    page.on('pageerror',lambda e:errors.append(str(e)))
                    page.goto(f'http://127.0.0.1:{server.server_port}/')
                def export(page,name):
                    if page.locator('.professional-tools').get_attribute('open') is None:
                        page.locator('.professional-tools summary').click()
                    with page.expect_download() as d:
                        page.locator('[data-prof-export]').click()
                    target=folder/name;d.value.save_as(target);return target
                def import_file(page,path):
                    page.locator('[data-prof-import]').set_input_files(path)
                    expect(page.locator('[data-prof-status]')).to_contain_text('檔案已匯入')
                values={'artifact':'repo/queue','command':'python run.py --lab cpp-ring','result':'base result','decision':'base decision','english':'base English'}
                for key,value in values.items():a.locator(f'[name={key}]').fill(value)
                import_file(b,export(a,'base.json'))
                a.locator('[name=result]').fill('Device A measured bounded memory')
                b.locator('[name=english]').fill('Device B explained the invariant')
                import_file(a,export(b,'b-independent.json'))
                expect(a.locator('[name=result]')).to_have_value('Device A measured bounded memory')
                expect(a.locator('[name=english]')).to_have_value('Device B explained the invariant')
                a.reload()
                expect(a.locator('[name=result]')).to_have_value('Device A measured bounded memory')
                expect(a.locator('[name=english]')).to_have_value('Device B explained the invariant')
                assert a.locator('[data-prof-conflicts]').count()==0
                # Fork from the same merged version, then edit the same field in two stores.
                import_file(b,export(a,'shared.json'))
                a.locator('[name=result]').fill('A concurrent result that must remain recoverable')
                b.locator('[name=result]').fill('B concurrent result with a different observation')
                fork=export(b,'b-conflicting.json');import_file(a,fork)
                expect(a.locator('[data-prof-conflicts]')).to_contain_text('A concurrent result')
                expect(a.locator('[data-prof-conflicts]')).to_contain_text('B concurrent result')
                a.set_viewport_size({'width':320,'height':900})
                a.locator('[data-prof-conflicts] summary').click()
                assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
                a.locator('.professional-conflict-choice').filter(has_text='A concurrent result').locator('button').click()
                expect(a.locator('[name=result]')).to_have_value('A concurrent result that must remain recoverable')
                assert a.locator('[data-prof-conflicts]').count()==0
                import_file(a,fork)
                assert a.locator('[data-prof-conflicts]').count()==0
                expect(a.locator('[name=result]')).to_have_value('A concurrent result that must remain recoverable')
                a.reload()
                expect(a.locator('[name=result]')).to_have_value('A concurrent result that must remain recoverable')
                # Refuse actual Storage writes. Input, submit, navigation and import retain an actionable failure.
                q.evaluate("() => { Storage.prototype.setItem=function(){throw new DOMException('quota','QuotaExceededError')}; return true; }")
                for key,value in values.items():q.locator(f'[name={key}]').fill('UNSAVED '+value)
                expect(q.locator('[data-prof-status]')).to_contain_text('瀏覽器未能保存')
                assert '草稿已保存' not in q.locator('[data-prof-status]').inner_text()
                q.locator('button[type=submit]').click()
                expect(q.locator('[data-prof-status]')).to_contain_text('瀏覽器未能保存')
                q.locator('[data-prof-stage="swe-contract"]').click()
                expect(q.locator('[data-prof-status]')).to_contain_text('瀏覽器未能保存')
                q.locator('[data-prof-stage="swe-queue"]').click()
                expect(q.locator('[name=result]')).to_have_value('UNSAVED base result')
                expect(q.locator('[data-prof-status]')).to_contain_text('匯出進度')
                recovery=export(q,'quota-recovery.json')
                packet=json.loads(recovery.read_text(encoding='utf-8'))
                assert packet['state']['rows']['swe-queue']['work']['result']=='UNSAVED base result'
                import_packet=json.loads((folder/'base.json').read_text(encoding='utf-8'))
                import_packet['state']['rows']['swe-contract']=json.loads(json.dumps(import_packet['state']['rows']['swe-queue']))
                import_packet['state']['rows']['swe-contract']['work']['result']='quota import marker'
                import_path=folder/'quota-import.json';import_path.write_text(json.dumps(import_packet),encoding='utf-8')
                q.locator('[data-prof-import]').set_input_files(import_path)
                q.wait_for_function("course.snapshot().rows['swe-contract']?.work.result==='quota import marker'")
                expect(q.locator('[data-prof-status]')).to_contain_text('瀏覽器未能保存')
                assert '檔案已匯入' not in q.locator('[data-prof-status]').inner_text()
                assert not errors,errors
                browser.close()
                print('PASS professional real-browser sync: separate-device JSON field merge, conflicting text recovery, 320px, stale reimport, reload, quota input/submit/navigation/import and exported unsaved work')
        finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
