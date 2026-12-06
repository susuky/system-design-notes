"""Integrated learner journeys and independent-device synchronization via HTTP."""
from pathlib import Path
import importlib.util
import json
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
COURSE = 'dsa' if ROOT.name.startswith('data-') else 'sd'
spec = importlib.util.spec_from_file_location('study_server', ROOT / 'tools/study_server.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class Provider(BaseHTTPRequestHandler):
    calls = []
    def do_POST(self):
        payload = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        self.calls.append(payload)
        assert payload['messages'][-1]['role'] == 'user'
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps({'choices': [{'message': {'content': 'Which measured result would change your decision?'}}]}).encode())
    def log_message(self, *_):
        pass


def journey(browser, base, filename, width):
    context = browser.new_context(viewport={'width': width, 'height': 844})
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(f'{base}/{ROOT.name}/{filename}#learning-hub')
    expect(page.locator('#training-plan-title')).to_have_text('建立能力起點')
    expect(page.locator('#training-diagnostic')).to_be_hidden()
    page.locator('#training-minutes').select_option('5')
    page.locator('#training-start').click()
    expect(page.locator('#skill-assessment')).to_be_visible()
    expect(page.get_by_role('button', name='檢查推導', exact=True)).to_be_visible()
    page.locator('#skill-assessment-content input[type=text]').first.fill('123')
    page.get_by_role('button', name='給一個提示', exact=True).click()
    page.reload()
    expect(page.locator('#skill-assessment-content input[type=text]').first).to_have_value('123')
    expect(page.get_by_role('button', name='已使用提示', exact=True)).to_be_disabled()
    page.evaluate("location.hash='study-dialogue'")
    page.locator('#study-answer').fill('I would test the smallest failing input before changing the invariant.')
    page.locator('#study-send').click()
    expect(page.locator('.study-transcript')).to_contain_text('smallest failing input')
    page.reload()
    expect(page.locator('.study-transcript')).to_contain_text('smallest failing input')
    page.locator('#study-mode').select_option('ai')
    page.get_by_role('link',name='連接 AI 導師',exact=True).click()
    expect(page.locator('#study-service-dialog')).to_be_visible()
    expect(page.locator('#study-service-dialog')).to_contain_text('STUDY_AI_MODEL')
    page.keyboard.press('Escape')
    page.locator('#study-answer').fill('I measured the latency but need a counterexample.')
    page.locator('#study-send').click()
    expect(page.locator('.study-transcript')).to_contain_text('Which measured result would change your decision?', timeout=15000)
    exported = page.evaluate('() => CourseTraining.buildBundle()')
    assert COURSE+'-skill-assessment-v1' in exported['storage']
    assert COURSE+'-study-dialogue-v1' in exported['storage']
    assert COURSE+'-professional-practice-v1' in exported['storage']
    for route in ['learning-hub','professional-practice','learning-progress','study-dialogue']:
        page.evaluate('(route) => location.hash=route', route)
        expect(page.locator('#'+('learning-today' if route=='learning-hub' else route))).to_be_visible()
        assert not page.evaluate('document.documentElement.scrollWidth > innerWidth'), (COURSE, filename, width, route)
    assert not errors, errors
    context.close()
    print('PASS',COURSE,filename,width,'daily start, draft+hint reload, self reasoning, actual HTTP tutor, portable modules, all routes',flush=True)


def devices(browser, base):
    contexts = [browser.new_context(),browser.new_context()]
    pages = [c.new_page() for c in contexts]
    for index,page in enumerate(pages):
        page.goto(f'{base}/{ROOT.name}/index.html#learning-progress')
        page.evaluate("index => {const bundle=CourseTraining.buildBundle();bundle.training.notes['device-'+index]='independent note '+index;CourseTraining.applyBundle(bundle,{reload:false});}",index)
        page.locator('.training-sync > summary').click()
        page.get_by_role('button',name='連接學習服務',exact=True).click()
        expect(page.locator('.course-service [role=status]')).to_contain_text('已',timeout=10000)
        assert page.locator('#service-auto-sync').is_checked()
    pages[0].get_by_role('button',name='立即同步',exact=True).click()
    pages[0].wait_for_function("() => CourseTraining.snapshot().notes['device-1']==='independent note 1'")
    pages[1].wait_for_function("() => CourseTraining.snapshot().notes['device-0']==='independent note 0'")
    # Cross-device updates must not prevent subsequent local saves.
    pages[0].evaluate("() => {const b=CourseTraining.buildBundle();b.training.notes['after-sync']='kept';CourseTraining.applyBundle(b,{reload:false});dispatchEvent(new CustomEvent('course:saved'));}")
    pages[0].wait_for_timeout(2000)
    pages[1].get_by_role('button',name='立即同步',exact=True).click()
    pages[1].wait_for_function("() => CourseTraining.snapshot().notes['after-sync']==='kept'")
    # A newly opened device must resume the synced conversation, not its empty boot placeholder.
    pages[0].evaluate("location.hash='study-dialogue'")
    pages[0].locator('#study-answer').fill('An invariant from the first device.')
    pages[0].locator('#study-send').click()
    pages[0].locator('#study-answer').fill('Continue this unfinished reasoning on the second device.')
    pages[0].evaluate("location.hash='learning-progress'")
    pages[0].get_by_role('button',name='立即同步',exact=True).click()
    pages[0].wait_for_function("async () => JSON.stringify(await (await fetch('/api/progress/"+COURSE+"')).json()).includes('Continue this unfinished reasoning on the second device.')")
    pages[1].get_by_role('button',name='立即同步',exact=True).click()
    pages[1].wait_for_function("() => JSON.stringify(StudyDialogue.snapshot()).includes('Continue this unfinished reasoning on the second device.')")
    pages[1].evaluate("location.hash='study-dialogue'")
    expect(pages[1].locator('#study-answer')).to_have_value('Continue this unfinished reasoning on the second device.')
    expect(pages[1].locator('.study-transcript')).to_contain_text('An invariant from the first device.')
    pages[1].reload()
    expect(pages[1].locator('#study-answer')).to_have_value('Continue this unfinished reasoning on the second device.')
    pages[1].evaluate("location.hash='learning-progress'")
    pages[1].locator('.training-sync > summary').click()
    # With no learner edits, automatic hydration must converge without repeated writes.
    pages[0].wait_for_timeout(2000)
    revision=pages[0].request.get(base+'/api/progress/'+COURSE).json()['revision']
    pages[0].wait_for_timeout(4000)
    assert pages[0].request.get(base+'/api/progress/'+COURSE).json()['revision']==revision
    # An unavailable service leaves the actual learner state intact.
    pages[0].route('**/api/progress/**',lambda route:route.abort())
    pages[0].get_by_role('button',name='立即同步',exact=True).click()
    expect(pages[0].locator('.course-service [role=status]')).to_contain_text('本機進度已保留')
    assert pages[0].evaluate("CourseTraining.snapshot().notes['after-sync']")=='kept'
    pages[0].unroute('**/api/progress/**')
    pages[0].get_by_role('button',name='立即同步',exact=True).click()
    expect(pages[0].locator('.course-service [role=status]')).to_contain_text('已同步')
    for c in contexts:
        c.close()
    print('PASS',COURSE,'two independent devices, automatic save, merged notes, live apply, offline retry',flush=True)


def dialogue_race(browser, base):
    for fail in [False,True]:
        context=browser.new_context()
        a=context.new_page();a.goto(f'{base}/{ROOT.name}/index.html#study-dialogue')
        a.locator('#study-mode').select_option('ai')
        held=[]
        a.route('**/api/study-tutor',lambda route:held.append(route))
        a.locator('#study-answer').fill('My original reasoning before another tab updates.')
        a.locator('#study-send').click()
        a.wait_for_timeout(100)
        assert held
        b=context.new_page();b.goto(f'{base}/{ROOT.name}/index.html#study-dialogue')
        if not fail:
            b.get_by_role('button',name='另開練習',exact=True).click()
        b.locator('#study-answer').fill('A later draft from another tab must survive.')
        b.wait_for_timeout(100)
        held[0].fulfill(status=502 if fail else 200,content_type='application/json',body=json.dumps({'error':'temporary provider failure'} if fail else {'reply':'A delayed tutor response that must be retained.'}))
        if fail:
            expect(a.locator('.study-status')).to_contain_text('temporary provider failure')
            expect(a.locator('#study-answer')).to_have_value('A later draft from another tab must survive.')
        else:
            expect(a.locator('.study-transcript')).to_contain_text('A delayed tutor response that must be retained.')
            assert 'A delayed tutor response that must be retained.' in a.evaluate("JSON.stringify(StudyDialogue.snapshot())")
            b.reload()
            expect(b.locator('#study-answer')).to_have_value('A later draft from another tab must survive.')
            a.reload()
            expect(a.locator('.study-transcript')).to_contain_text('A delayed tutor response that must be retained.')
        context.close()
    print('PASS',COURSE,'delayed tutor success/failure retain both sessions and newer cross-tab drafts',flush=True)


def dialogue_storage_failure(browser, base):
    context=browser.new_context()
    page=context.new_page();page.goto(f'{base}/{ROOT.name}/index.html#study-dialogue')
    page.evaluate("key => {const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException('quota full','QuotaExceededError');return set.call(this,k,v);};}",COURSE+'-study-dialogue-v1')
    page.locator('#study-answer').fill('My unsaved invariant must remain exportable.')
    page.locator('#study-send').click()
    expect(page.locator('.study-status')).to_contain_text('此瀏覽器無法保存')
    exported=page.evaluate('() => CourseTraining.buildBundle()')
    assert 'My unsaved invariant must remain exportable.' in json.dumps(exported)
    context.close()
    print('PASS',COURSE,'storage refusal stays visible and unsaved reasoning remains exportable',flush=True)


def versioned_ai_review(browser, base):
    context=browser.new_context(viewport={'width':320,'height':844})
    page=context.new_page();page.goto(f'{base}/{ROOT.name}/index.html#professional-practice')
    page.evaluate("ProfessionalPractice.open('swe-queue')")
    expect(page.locator('[data-prof-ai-review]')).to_be_disabled()
    work={'artifact':'src/queue.py','command':'python -m unittest tests.queue','result':'Peak workers=3; cancellation returns within 50ms.','decision':'Bound the queue to cap memory; propagate the first worker error.','english':'I would reduce admission before increasing concurrency.'}
    for field,value in work.items():
        page.locator(f'[data-prof-form] [name={field}]').fill(value)
    page.get_by_role('button',name='送出作品',exact=True).click()
    row=page.evaluate("ProfessionalPractice.snapshot().rows['swe-queue']")
    page.locator('.professional-tools > summary').click()
    page.locator('[data-prof-booking]').click()
    booking=page.locator('#professional-booking-dialog')
    expect(booking).to_be_visible()
    expect(booking).to_contain_text('版本 '+str(row['revision']))
    expect(booking).to_contain_text('取得服務商的預約確認')
    assert booking.get_by_role('link',name='MentorCruise · Work Review',exact=True).get_attribute('href')=='https://mentorcruise.com/sessions/work-review/'
    assert 'q=code+review' in booking.get_by_role('link',name='Codementor · 尋找程式評審',exact=True).get_attribute('href')
    with page.expect_download() as download:
        booking.locator('[data-booking-brief]').click()
    with tempfile.TemporaryDirectory() as directory:
        path=Path(directory)/'request.txt';download.value.save_as(path)
        brief=path.read_text(encoding='utf-8')
        assert 'swe-queue' in brief and 'Revision: '+str(row['revision']) in brief
        assert work['decision'] in brief and 'Changed constraint:' in brief and 'as JSON' in brief
    assert not page.evaluate('document.documentElement.scrollWidth > innerWidth')
    booking.locator('[data-booking-close]').click()
    page.locator('.professional-tools > summary').click()
    before=len(Provider.calls)
    page.locator('[data-prof-ai-review]').click()
    expect(page.locator('.study-review-version')).to_contain_text('版本 '+str(row['revision']))
    assert len(Provider.calls)==before
    assert page.locator('#study-context').evaluate('(n)=>n.readOnly')
    page.locator('#study-send').click()
    expect(page.locator('.study-transcript')).to_contain_text('Which measured result would change your decision?',timeout=15000)
    expect(page.locator('.study-transcript')).to_contain_text('AI 導師 · test-model')
    sent=Provider.calls[-1]['messages'][0]['content']
    assert 'AI engineering work reviewer' in sent
    for value in work.values():
        assert value in sent
    assert page.evaluate("ProfessionalPractice.snapshot().rows['swe-queue'].review") is None
    assert not page.evaluate('document.documentElement.scrollWidth > innerWidth')
    page.reload()
    expect(page.locator('.study-review-version')).to_contain_text('版本 '+str(row['revision']))
    expect(page.locator('.study-transcript')).to_contain_text('test-model')
    page.get_by_role('button',name='回到作品修訂',exact=True).click()
    expect(page.locator('[data-prof-form] [name=artifact]')).to_have_value(work['artifact'])
    expect(page.locator('.professional-progress')).to_contain_text('本版 AI 回饋 1/')
    expect(page.locator('[data-prof-ai-review]')).to_have_text('接續 AI 回饋')
    page.locator('[data-prof-ai-review]').click()
    expect(page.locator('.study-transcript')).to_contain_text('test-model')
    assert len([s for s in page.evaluate('StudyDialogue.snapshot().sessions') if s.get('review')])==1
    page.get_by_role('button',name='回到作品修訂',exact=True).click()
    page.locator('[data-prof-form] [name=decision]').fill('Revised: reduce admission when p99 exceeds the target.')
    expect(page.locator('[data-prof-ai-review]')).to_be_disabled()
    expect(page.locator('[data-prof-booking]')).to_be_disabled()
    page.get_by_role('button',name='送出作品',exact=True).click()
    expect(page.locator('.professional-progress')).to_contain_text('本版 AI 回饋 0/')
    page.locator('[data-prof-ai-review]').click()
    expect(page.locator('.study-review-version')).to_contain_text('版本 '+str(row['revision']+1))
    sessions=page.evaluate('StudyDialogue.snapshot().sessions')
    reviews=[s for s in sessions if s.get('review')]
    assert len(reviews)==2
    assert reviews[0]['review']['work']['decision']==work['decision']
    assert reviews[0]['turns'][-1]['model']=='test-model'
    assert reviews[1]['review']['revision']==row['revision']+1
    context.close()
    print('PASS',COURSE,'AI review uses actual submitted version, explicit request, saved model and transcript; revisions retain prior feedback',flush=True)


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as temporary:
        provider=ThreadingHTTPServer(('127.0.0.1',0),Provider)
        server=module.StudyServer(('127.0.0.1',0),ROOT.parent,Path(temporary)/'progress',api_key='test-key',endpoint=f'http://127.0.0.1:{provider.server_port}/chat/completions',model='test-model')
        for service in [provider,server]:
            threading.Thread(target=service.serve_forever,daemon=True).start()
        base=f'http://127.0.0.1:{server.server_port}'
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(headless=True)
                for filename in ['index.html','offline.html']:
                    for width in [1440,390,320]:
                        journey(browser,base,filename,width)
                devices(browser,base)
                dialogue_race(browser,base)
                dialogue_storage_failure(browser,base)
                versioned_ai_review(browser,base)
                browser.close()
        finally:
            for service in [server,provider]:
                service.shutdown()
                service.server_close()
