"""Follow each native-language entry on desktop, mobile and a disconnected file."""
from pathlib import Path
import tempfile
import threading
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
STAGES={'swe-queue':('cpp-ring','C++'),'swe-lease':('rust-lease','Rust'),'swe-worker':('go-workers','Go'),'ml-kernel':('cuda-reduction','CUDA')}
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def main():
    script=(ROOT/'source/professional-tracks.js').read_text(encoding='utf-8')
    css=(ROOT/'source/professional-tracks.css').read_text(encoding='utf-8')
    with tempfile.TemporaryDirectory() as directory:
        root=Path(directory)
        for course in ['dsa','sd']:
            html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; connect-src \'none\'"><style>body{font:16px system-ui;margin:16px}*{box-sizing:border-box}'+css+'</style><div id="app"></div><script>'+script+'</script><script>window.practice=CourseProfessionalTracks.mount(document.getElementById("app"),{course:"'+course+'"});</script>'
            (root/f'{course}.html').write_text(html,encoding='utf-8')
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=directory))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch();errors=[]
                for course in ['dsa','sd']:
                    for offline in [False,True]:
                        context=browser.new_context(viewport={'width':320 if offline else 1440,'height':900})
                        if offline:context.set_offline(True)
                        page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
                        page.goto((root/f'{course}.html').as_uri() if offline else f'http://127.0.0.1:{server.server_port}/{course}.html')
                        for width in ([320] if offline else [1440,320]):
                            page.set_viewport_size({'width':width,'height':900})
                            for stage,(lab,language) in STAGES.items():
                                page.evaluate('(id)=>practice.open(id)',stage)
                                before=page.evaluate('JSON.stringify(practice.snapshot().rows)')
                                primary=page.locator('[data-prof-bridge-open]')
                                expect(primary).to_contain_text(language)
                                primary.click()
                                assert page.locator('[data-prof-bridge]').get_attribute('open') is not None
                                expect(page.locator('[data-prof-warmup-command]')).to_have_text(f'python warmup.py --lab {lab}')
                                expect(page.locator('[data-prof-native-command]')).to_contain_text(f'--lab {lab} --implementation learner')
                                assert page.locator('[data-prof-native-starter]').inner_text().startswith(lab+'/learner.')
                                assert page.locator('[data-prof-bridge] table tbody tr').count()==4
                                assert page.locator('[data-prof-bridge] ol li').count()==3
                                expect(page.locator('[data-prof-extension]')).to_contain_text('延伸閱讀：Python')
                                assert page.locator('.professional-links a').filter(has_text='開啟對應專題').count()==0
                                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(course,offline,width,stage)
                                assert page.evaluate('JSON.stringify(practice.snapshot().rows)')==before
                                assert page.evaluate('practice.progress().reviewed')==0
                                warmup=page.locator('[data-prof-warmup-file]').inner_text()
                                assert (ROOT/'practice/professional'/warmup).is_file()
                        context.close()
                        print('PASS native bridge UI',course,'offline file' if offline else 'desktop/mobile',flush=True)
                assert not errors,errors
                browser.close()
        finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
