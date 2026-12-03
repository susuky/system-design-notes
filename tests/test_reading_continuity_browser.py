"""Read, bookmark and carry a real lesson draft between fresh browser contexts."""
from pathlib import Path
import os
import tempfile
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
COURSE = 'dsa' if ROOT.name.startswith('data-structures') else 'sd'
ARTIFACTS = Path(os.environ.get('COURSE_TEST_ARTIFACT_DIR', str(Path(tempfile.gettempdir())/'course-reading-continuity')))
ARTIFACTS.mkdir(parents=True, exist_ok=True)

def reveal(page, selector):
    for detail in page.locator(selector).locator('xpath=ancestor::details').all():
        if not detail.evaluate('(el) => el.open'):
            detail.locator(':scope > summary').click()

def bookmarks(page):
    if not page.locator('#show-bookmarks').is_visible():
        page.locator('#menu-button').click()
    page.locator('#show-bookmarks').click()
    expect(page.locator('#bookmark-dialog')).to_be_visible()

def import_progress(page, path):
    reveal(page, '#training-import-file')
    page.locator('#training-import-file').set_input_files(path)
    page.locator('#training-import-preview').get_by_role('button', name='合併兩份進度', exact=True).click()
    page.wait_for_load_state('load')
    expect(page.locator('#training-import-preview')).to_be_hidden()

def scenario(browser, edition, width):
    url=(ROOT/edition).as_uri()
    context=browser.new_context(viewport={'width':width,'height':900 if width>900 else 844}, offline=True)
    page=context.new_page(); errors=[]; page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(url)
    topics=page.locator('#course-meta').evaluate('(el) => JSON.parse(el.textContent)[0].topics')
    first,second=topics[1]['id'],topics[2]['id']
    for unit in [first,second]:
        page.goto(url+'#'+unit)
        expect(page.locator('#'+unit)).to_be_visible()
        page.locator('#bookmark-button').click()
        expect(page.locator('#bookmark-button')).to_have_attribute('aria-pressed','true')
    reveal(page,'#reader-note');page.locator('#reader-note').fill('先找反例，再驗證邊界。跨裝置續作。')
    expect(page.locator('#reader-note-status')).to_have_text('已保存')
    page.reload();expect(page.locator('#bookmark-button')).to_have_attribute('aria-pressed','true')
    reveal(page,'#reader-note');expect(page.locator('#reader-note')).to_have_value('先找反例，再驗證邊界。跨裝置續作。')
    if width<=650:
        box=page.locator('.reader-tools').bounding_box();assert box['height']<=64,box
        for selector in ['#bookmark-button','#complete-button','button[data-reading-view="unit"]','button[data-reading-view="chapter"]']:
            target=page.locator(selector).bounding_box();assert target['height']>=44 and target['width']>=43.5,(selector,target)
    bookmarks(page)
    expect(page.locator('#bookmark-list .bookmark-result')).to_have_count(2)
    expect(page.locator('#bookmark-list a[href="#'+first+'"]')).to_be_visible()
    page.locator('#bookmark-list a[href="#'+first+'"]').click()
    expect(page.locator('#'+first)).to_be_visible()
    page.goto(url+'#learning-progress')
    reveal(page,'#training-export')
    with page.expect_download() as download:
        page.locator('#training-export').click()
    saved=ARTIFACTS/(COURSE+'-'+edition+'-'+str(width)+'-progress.json')
    download.value.save_as(saved)
    # Import through the real controls on a separate phone context.
    phone=browser.new_context(viewport={'width':390,'height':844},offline=True)
    mobile=phone.new_page(); mobile.on('pageerror',lambda error:errors.append(str(error)))
    mobile.goto(url+'#learning-progress');import_progress(mobile,saved)
    mobile.goto(url+'#'+second);expect(mobile.locator('#bookmark-button')).to_have_attribute('aria-pressed','true')
    reveal(mobile,'#reader-note');expect(mobile.locator('#reader-note')).to_have_value('先找反例，再驗證邊界。跨裝置續作。')
    # A later removal survives reimporting the older two-bookmark file.
    mobile.locator('#bookmark-button').click()
    mobile.goto(url+'#learning-progress');import_progress(mobile,saved)
    mobile.goto(url+'#'+second);expect(mobile.locator('#bookmark-button')).to_have_attribute('aria-pressed','false')
    bookmarks(mobile);expect(mobile.locator('#bookmark-list .bookmark-result')).to_have_count(1)
    mobile.locator('#bookmark-list .bookmark-remove').click()
    expect(mobile.locator('#empty-bookmarks')).to_be_visible()
    mobile.locator('#close-bookmarks').click()
    assert not mobile.evaluate('() => document.documentElement.scrollWidth > innerWidth')
    page.goto(url+'#'+second)
    page.screenshot(path=str(ARTIFACTS/(COURSE+'-'+edition+'-'+str(width)+'-reader.jpg')),type='jpeg',quality=85)
    assert not errors,errors
    phone.close();context.close()
    print('PASS',COURSE,edition,width,'exact bookmarks, note, mobile toolbar, real export/import and removal merge',flush=True)

if __name__=='__main__':
    with sync_playwright() as p:
        options={'headless':True}
        if os.environ.get('CHROMIUM_PATH'):options['executable_path']=os.environ['CHROMIUM_PATH']
        browser=p.chromium.launch(**options)
        for edition in ['index.html','offline.html']:
            for width in [1440,390,320]:scenario(browser,edition,width)
        browser.close()
