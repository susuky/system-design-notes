"""Exercise the standalone source module before/after the full course build."""
from pathlib import Path
import json
import os
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
COURSE='dsa' if ROOT.name.startswith('data-') else 'sd'

def scenario(browser,width):
    context=browser.new_context(viewport={'width':width,'height':844},offline=True)
    source=(ROOT/'source/skill-assessment.js').read_text(encoding='utf-8')
    css=(ROOT/'source/skill-assessment.css').read_text(encoding='utf-8')
    html='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;font-family:system-ui;max-width:900px}*{box-sizing:border-box}'+css+'</style><body><main id="test"></main><script>'+source+'</script><script>window.Assessment=CourseSkillAssessment.mount(document.querySelector("#test"),{course:"'+COURSE+'"});</script></body></html>'
    context.route('https://skill-assessment.test/**',lambda route:route.fulfill(content_type='text/html; charset=utf-8',body=html))
    page=context.new_page();errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto('https://skill-assessment.test/')
    expect(page.get_by_role('button',name='開始診斷',exact=True)).to_be_visible()
    page.locator('[data-sa-minutes]').select_option('5')
    page.get_by_role('button',name='開始診斷',exact=True).click()
    page.get_by_role('button',name='檢查推導',exact=True).click()
    expect(page.locator('.sa-form-error')).to_contain_text('請先完成每個步驟')
    expect(page.locator('.sa-result h4')).to_have_count(0)
    p=page.evaluate('() => {const s=Assessment.snapshot(),t=s.session.tasks[0];return CourseSkillAssessment.generate(s.course,t.family,t.seed)}')
    field=p['fields'][0]
    page.locator('input[name="'+field['id']+'"]').fill('123')
    page.get_by_role('button',name='給一個提示',exact=True).click()
    page.wait_for_function('() => JSON.parse(localStorage.getItem(Assessment.storageKey)).session.hinted[0]')
    page.reload()
    expect(page.locator('input[name="'+field['id']+'"]')).to_have_value('123')
    expect(page.get_by_role('button',name='已使用提示',exact=True)).to_be_disabled()
    for field in p['fields']:
        if field['type']!='choice':page.locator('input[name="'+field['id']+'"]').fill(str(field['answer']))
        else:page.locator('input[name="'+field['id']+'"][value="'+field['answer']+'"]').check()
    page.get_by_role('button',name='檢查推導',exact=True).click()
    expect(page.locator('.sa-result h4')).to_contain_text('所有步驟正確')
    expect(page.locator('.sa-result')).to_contain_text('輔助完成')
    state=page.evaluate('() => Assessment.snapshot()');assert state['attempts'][0]['assisted'] and state['attempts'][0]['passed']
    assert page.evaluate('() => Assessment.summary().retained')==0
    page.get_by_role('button',name='查看本回合成果',exact=True).click()
    expect(page.locator('.sa-finished')).to_contain_text('首次無提示全對')
    page.get_by_role('button',name='開始新情境',exact=True).click()
    page.locator('input[type="text"]').first.fill('42')
    page.wait_for_function('() => Object.values(JSON.parse(localStorage.getItem(Assessment.storageKey)).session.drafts[0] || {}).includes("42")')
    page.get_by_role('button',name='結束這回合',exact=True).click()
    expect(page.get_by_role('button',name='開始新情境',exact=True)).to_be_visible()
    with page.expect_download() as download:
        page.get_by_role('button',name='匯出',exact=True).click()
    assert download.value.suggested_filename==COURSE+'-skill-assessment.json'
    if width==390:
        page.locator('[data-sa-scope]').select_option('level:advanced')
        page.reload()
        expect(page.locator('[data-sa-scope]')).to_have_value('level:advanced')
        page.get_by_role('button',name='開始新情境',exact=True).click()
        assert page.evaluate('() => {const s=Assessment.snapshot(),t=s.session.tasks[s.session.cursor];return CourseSkillAssessment.generate(s.course,t.family,t.seed).level}')=='advanced'
        page.get_by_role('button',name='結束這回合',exact=True).click()
        page.locator('[data-sa-scope]').select_option('all')
        page.locator('.sa-map summary').click()
        family='differential-witness' if COURSE=='dsa' else 'durable-accept'
        page.locator('[data-sa-family="'+family+'"]').click()
        problem=page.evaluate('() => {const s=Assessment.snapshot(),t=s.session.tasks[0];return CourseSkillAssessment.generate(s.course,t.family,t.seed)}')
        solution={field['id']:str(field['answer']) for field in problem['fields']}
        if COURSE=='dsa':
            mode=problem['data']['mode'];target=problem['data']['target']
            solution['witness']='-2, -1' if mode==0 else '3, 3, 4' if mode==1 else str(target+1)+', -1'
        else:
            pending=list(problem['data']['nodes']);ordered=[];edges=problem['data']['edges']
            while pending:
                ready=[node for node in pending if all(a in ordered for a,b in edges if b==node)]
                selected=ready[-1];pending.remove(selected);ordered.append(selected)
            solution['order']=', '.join(ordered)
        for field in problem['fields']:
            if field['type']=='choice':page.locator('input[name="'+field['id']+'"][value="'+solution[field['id']]+'"]').check()
            else:page.locator('input[name="'+field['id']+'"]').fill(solution[field['id']])
        page.get_by_role('button',name='檢查推導',exact=True).click()
        expect(page.locator('.sa-result h4')).to_contain_text('所有步驟正確')
        assert not page.evaluate('() => Assessment.snapshot().attempts.at(-1).assisted')
        page.get_by_role('button',name='查看本回合成果',exact=True).click()
        page.get_by_role('button',name='開始新情境',exact=True).click()
        page.locator('[data-sa-study]').click()
        problem=page.evaluate('() => {const s=Assessment.snapshot(),t=s.session.tasks[0];return CourseSkillAssessment.generate(s.course,t.family,t.seed)}')
        for field in problem['fields']:
            if field['type']=='choice':page.locator('input[name="'+field['id']+'"][value="'+str(field['answer'])+'"]').check()
            else:page.locator('input[name="'+field['id']+'"]').fill(str(field['answer']))
        page.get_by_role('button',name='檢查推導',exact=True).click()
        expect(page.locator('.sa-result')).to_contain_text('輔助完成')
        assert page.evaluate('() => Assessment.snapshot().attempts.at(-1).assisted')
        print('PASS',COURSE,'scoped practice persists, alternative constructions, chapter remediation counts as assisted',flush=True)
    assert not page.evaluate('() => document.documentElement.scrollWidth > innerWidth'),(COURSE,width)
    assert not errors,errors
    context.close();print('PASS',COURSE,width,'blind answers, invalid input, hint, constructed draft reload, graded feedback, finish after autosave, export, no overflow',flush=True)

if __name__=='__main__':
    with sync_playwright() as p:
        options={'headless':True}
        if os.environ.get('CHROMIUM_PATH'):options['executable_path']=os.environ['CHROMIUM_PATH']
        browser=p.chromium.launch(**options)
        for width in [1440,390,320]:scenario(browser,width)
        browser.close()

