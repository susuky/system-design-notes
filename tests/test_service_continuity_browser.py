"""Actual course pages: automatic pairing, explicit pause and cross-device continuation."""
from pathlib import Path
import tempfile
from playwright.sync_api import sync_playwright, expect
from test_study_launcher import launcher, ROOT

COURSE = 'dsa' if ROOT.name.startswith('data-') else 'sd'


def main():
    with tempfile.TemporaryDirectory() as temporary:
        controller = launcher.ServiceController(ROOT.parent, Path(temporary) / 'progress', port=0)
        controller.start()
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True)
            contexts = []
            try:
                pages = []
                errors = []
                for width in [1280, 320]:
                    context = browser.new_context(viewport={'width': width, 'height': 844})
                    contexts.append(context)
                    page = context.new_page()
                    page.on('pageerror', lambda error: errors.append(str(error)))
                    page.goto(controller.paired_url(COURSE))
                    page.wait_for_function("() => document.getElementById('service-auto-sync')?.checked")
                    expect(page.locator('.course-service [role=status]')).to_contain_text('已同步')
                    assert page.evaluate('location.hash') == '#learning-hub'
                    pages.append(page)

                # An empty device entering a reading deep link must hydrate immediately.
                unit='c01-contract' if COURSE=='dsa' else 'ch02-high-availability'
                pages[0].goto(controller.url(COURSE)+'#'+unit)
                expect(pages[0].locator('#bookmark-button')).to_have_attribute('aria-pressed','false')
                pages[0].locator('#bookmark-button').click()
                pages[0].locator('#complete-button').click()
                pages[0].wait_for_function('''async unit => JSON.stringify(await (await fetch('/api/progress/'+CoursePractice.course)).json()).includes('"'+unit+'"')''',arg=unit)
                reading_context=browser.new_context(viewport={'width':390,'height':844})
                contexts.append(reading_context)
                reading_page=reading_context.new_page()
                reading_page.goto(controller.url(COURSE)+'#'+unit)
                expect(reading_page.locator('#bookmark-button')).to_have_attribute('aria-pressed','true',timeout=15000)
                expect(reading_page.locator('#complete-button')).to_have_attribute('aria-pressed','true')
                assert reading_page.evaluate('location.hash')=='#'+unit
                reading_page.reload()
                expect(reading_page.locator('#bookmark-button')).to_have_attribute('aria-pressed','true')
                expect(reading_page.locator('#complete-button')).to_have_attribute('aria-pressed','true')
                reading_context.close()
                contexts.remove(reading_context)
                pages[0].goto(controller.url(COURSE)+'#learning-hub')
                print('PASS',COURSE,'fresh device deep-link immediately receives bookmark and completion',flush=True)

                pages[0].evaluate("""() => {const b=CourseTraining.buildBundle();b.training.notes.continuity='from device one';CourseTraining.applyBundle(b,{reload:false});}""")
                pages[0].wait_for_function("""async () => JSON.stringify(await (await fetch('/api/progress/'+CoursePractice.course)).json()).includes('from device one')""")
                pages[1].evaluate("CourseService.sync()")
                pages[1].wait_for_function("() => CourseTraining.snapshot().notes.continuity === 'from device one'")
                page = pages[1]
                page.evaluate("location.hash='learning-progress'")
                page.locator('.training-sync > summary').click()
                page.locator('#service-auto-sync').uncheck()
                posts = []
                page.on('request', lambda request: posts.append(request.url) if request.method == 'POST' and '/api/progress/' in request.url else None)
                page.evaluate("""() => {const b=CourseTraining.buildBundle();b.training.notes.paused='saved while paused';CourseTraining.applyBundle(b,{reload:false});}""")
                page.reload()
                expect(page.locator('#service-auto-sync')).not_to_be_checked()
                page.wait_for_timeout(1800)
                assert not posts, 'A paused service uploaded after reload'
                assert page.evaluate("CourseTraining.snapshot().notes.paused") == 'saved while paused'
                page.locator('.training-sync > summary').click()
                page.get_by_role('button', name='立即同步', exact=True).click()
                expect(page.locator('.course-service [role=status]')).to_contain_text('已同步')
                assert posts
                expect(page.locator('#service-auto-sync')).not_to_be_checked()
                assert not page.evaluate('document.documentElement.scrollWidth > innerWidth')
                for context in contexts:
                    context.close()
                contexts.clear()
                controller.stop()
                controller.start(lan=True)
                context = browser.new_context(viewport={'width': 320, 'height': 844})
                contexts.append(context)
                page = context.new_page()
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto(controller.paired_url(COURSE))
                page.wait_for_function("() => document.getElementById('service-auto-sync')?.checked")
                page.wait_for_function("() => CourseTraining.snapshot().notes.paused === 'saved while paused'")
                assert 'study-connect=' not in page.url
                assert page.evaluate("sessionStorage.getItem('study-service-token')") == controller.token
                assert controller.token not in page.evaluate("JSON.stringify(CourseTraining.buildBundle())")
                expect(page.locator('.course-service [role=status]')).to_contain_text('已同步')
                page.evaluate("location.hash='learning-progress'")
                page.locator('.training-sync > summary').click()
                assert not page.locator('.service-manual').evaluate('(node) => node.open')
                assert not page.evaluate('document.documentElement.scrollWidth > innerWidth')
                static_context = browser.new_context()
                contexts.append(static_context)
                static_page = static_context.new_page()
                static_page.route('**/api/**', lambda route: route.fulfill(status=200, content_type='text/html', body='<html>Static site fallback</html>'))
                static_page.goto(controller.url(COURSE))
                static_page.evaluate("CourseService.sync(true)")
                expect(static_page.locator('.course-service [role=status]')).to_contain_text('本機進度已保留')
                expect(static_page.locator('#service-auto-sync')).not_to_be_checked()
                assert '已同步' not in static_page.locator('.course-service [role=status]').inner_text()
                assert errors == [], errors
                print('PASS', COURSE, 'automatic local and LAN pairing, clean URL, two-device resume, pause survives reload, manual sync keeps pause, 320px layout', flush=True)
            finally:
                for context in contexts:
                    context.close()
                browser.close()
                controller.stop()


if __name__ == '__main__':
    main()
