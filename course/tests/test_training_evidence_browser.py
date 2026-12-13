"""Stage briefs, report provenance and mobile evidence navigation."""
from pathlib import Path
import json
import argparse
import os
import tempfile
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
COURSE='dsa' if ROOT.name.startswith('data-') else 'sd'
OUT=Path(os.environ.get('COURSE_TEST_ARTIFACT_DIR',str(Path(tempfile.gettempdir())/'course-training-evidence')))
OUT.mkdir(parents=True,exist_ok=True)


def source_overlay():
    html=(ROOT/'offline.html').read_text(encoding='utf-8')
    for name,marker in [('training-evidence.js','/* Evidence derives from actual attempts'),('growth-path.js','/* Adaptive next steps and a portable')]:
        start=html.index(marker)
        end=html.index('\n});',start)+len('\n});')
        html=html[:start]+(ROOT/'source'/name).read_text(encoding='utf-8')+html[end:]
    return html.replace('</head>','<style>'+(ROOT/'source/growth-path.css').read_text(encoding='utf-8')+'</style></head>')


def scenario(browser,edition,width):
    context=browser.new_context(viewport={'width':width,'height':900 if width>900 else 844},offline=True)
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    if edition=='source':
        content=source_overlay();page.route('https://evidence-source.test/**',lambda route:route.fulfill(content_type='text/html; charset=utf-8',body=content));url='https://evidence-source.test/'
    else:url=(ROOT/edition).as_uri()
    page.goto(url+'#learning-path')
    for role in ['swe','ml','research']:
        page.locator('#growth-role').select_option(role)
        for level in range(5):
            page.locator('#growth-level').select_option(str(level))
            summary=page.locator('[data-stage-evidence] > summary')
            expect(summary).to_contain_text('階段驗收')
            result=page.evaluate('() => GrowthPath.stageEvidence()')
            assert result['total']>0 and not result['ready'],(role,level,result)
    page.locator('#growth-role').select_option('research');page.locator('#growth-level').select_option('2')
    page.locator('[data-stage-evidence] > summary').click()
    expect(page.locator('[data-evidence-stage="training"]')).to_have_attribute('data-evidence-passed','false')
    with page.expect_download() as dl:
        page.get_by_role('button',name='下載階段任務',exact=True).click()
    saved=OUT/(COURSE+'-'+edition+'-'+str(width)+'-stage.md');dl.value.save_as(saved)
    text=saved.read_text(encoding='utf-8');assert 'Senior' in text and 'research-stack' in text and '隔週重做' in text
    page.screenshot(path=str(OUT/(COURSE+'-'+edition+'-'+str(width)+'-stage.jpg')),type='jpeg',quality=85)
    page.goto(url+'#learning-progress')
    expect(page.locator('[data-retention="'+COURSE+'"]')).to_be_visible()
    # Report import uses a known valid result shape; reference remains separate from own work.
    if COURSE=='sd':
        page.get_by_text('匯入實作測試結果',exact=True).click()
        report={'format':'course-capstone-result','version':1,'course':'sd','project':'research-stack','stage':'training','implementation':'reference','passed':True,'seed':17,'generatedAt':'2026-01-01T00:00:00Z','checks':[{'name':'held-out validation improves','passed':True}]}
        page.locator('#growth-report-file').set_input_files({'name':'reference-result.json','mimeType':'application/json','buffer':json.dumps(report).encode()})
        expect(page.locator('#growth-status')).to_contain_text('已匯入')
        page.goto(url+'#learning-path');page.locator('[data-stage-evidence] > summary').click()
        expect(page.locator('[data-evidence-stage="training"]')).to_have_attribute('data-evidence-passed','false')

        page.goto(url+'#learning-progress')
        page.get_by_text('匯入實作測試結果',exact=True).click()
        partial={**report,'stage':'primitives','implementation':'learner','checks':[{'name':'source groups and leakage','passed':True}]}
        page.locator('#growth-report-file').set_input_files({'name':'partial-primitives.json','mimeType':'application/json','buffer':json.dumps(partial).encode()})
        expect(page.locator('#growth-status')).to_contain_text('已匯入')
        page.goto(url+'#learning-path')
        page.locator('#growth-role').select_option('research');page.locator('#growth-level').select_option('1')
        page.locator('[data-stage-evidence] > summary').click()
        row=page.locator('[data-evidence-stage="primitives"]')
        expect(row).to_have_attribute('data-evidence-passed','false')
        missing=row.locator('.growth-evidence-missing')
        expect(missing.locator('summary')).to_have_text('缺少 7 項測試')
        expect(missing.get_by_text('BPE and UTF-8',exact=True)).not_to_be_visible()
        missing.locator('summary').click()
        expect(missing.locator('li')).to_have_count(7)
        expect(missing.get_by_text('BPE and UTF-8',exact=True)).to_be_visible()
        expect(missing.get_by_text('source groups and leakage',exact=True)).to_have_count(0)
        expect(page.locator('[data-evidence-stage="kernel"] .growth-evidence-missing')).to_have_count(0)
        with page.expect_download() as partial_download:
            page.get_by_role('button',name='下載階段任務',exact=True).click()
        partial_file=OUT/(COURSE+'-'+edition+'-'+str(width)+'-partial-stage.md');partial_download.value.save_as(partial_file)
        partial_text=partial_file.read_text(encoding='utf-8')
        assert '缺少 7 項測試' in partial_text and '  - BPE and UTF-8' in partial_text
        row.scroll_into_view_if_needed()
        page.screenshot(path=str(OUT/(COURSE+'-'+edition+'-'+str(width)+'-partial-stage.jpg')),type='jpeg',quality=85)

    assert not page.evaluate('() => document.documentElement.scrollWidth > innerWidth'),(COURSE,edition,width)
    assert not errors,errors
    context.close();print('PASS',COURSE,edition,width,'15 paths, stage brief, evidence provenance and responsive progress',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--source',action='store_true');parser.add_argument('--width',type=int,action='append');args=parser.parse_args()
    with sync_playwright() as p:
        options={'headless':True}
        if os.environ.get('CHROMIUM_PATH'):options['executable_path']=os.environ['CHROMIUM_PATH']
        browser=p.chromium.launch(**options)
        for edition in (['source'] if args.source else ['index.html','offline.html']):
            for width in (args.width or [1440,390,320]):scenario(browser,edition,width)
        browser.close()
