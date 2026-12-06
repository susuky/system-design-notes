"""Yesterday's blocker and this week's evidence on the built desktop/mobile pages."""
from pathlib import Path
import tempfile
from playwright.sync_api import sync_playwright, expect
from test_study_launcher import launcher, ROOT

COURSE = 'dsa' if ROOT.name.startswith('data-') else 'sd'


def main():
    with tempfile.TemporaryDirectory() as temporary:
        controller = launcher.ServiceController(ROOT.parent, Path(temporary), port=0)
        controller.start()
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True)
            try:
                for width in [1280, 320]:
                    context = browser.new_context(viewport={'width': width, 'height': 844})
                    context.add_init_script("localStorage.setItem('" + COURSE + "-service-sync','off')")
                    page = context.new_page()
                    errors = []
                    page.on('pageerror', lambda error: errors.append(str(error)))
                    page.goto(controller.url(COURSE) + '#learning-hub')
                    family = page.evaluate("""() => {
                        const course=CoursePractice.course,now=Date.now(),day=86400000,meta=CourseSkillAssessment.families[course][0];
                        const state=CourseSkillAssessment.initial(course);
                        state.attempts=[
                          {id:'earlier-failure',family:meta.id,seed:0,at:now-8*day,when:now-8*day,passed:false,assisted:false,answers:{},score:0,correct:0,total:2,firstAttempt:true},
                          {id:'new-independent',family:meta.id,seed:1,at:now-2*day,when:now-2*day,passed:true,assisted:false,answers:{},score:1,correct:2,total:2,firstAttempt:true},
                          {id:'yesterday-blocker',family:meta.id,seed:2,at:now-day,when:now-day,passed:false,assisted:false,answers:{},score:0,correct:0,total:2,firstAttempt:true}
                        ];
                        state.nextSeeds[meta.id]=3;state.updatedAt=now-day;
                        const bundle=CourseTraining.buildBundle();
                        bundle.storage[course+'-skill-assessment-v1']=state;
                        CourseTraining.applyBundle(bundle,{reload:false});return meta;
                    }""")
                    page.reload()
                    blocker = page.locator('#training-plan-copy .daily-continuity')
                    expect(blocker).to_contain_text('昨天卡在')
                    expect(blocker).to_contain_text(family['skill'])
                    assert not page.evaluate('document.documentElement.scrollWidth > innerWidth')
                    blocker.click()
                    page.wait_for_function("SkillAssessment.snapshot().session !== null")
                    assert page.evaluate("SkillAssessment.snapshot().session.tasks[0].family") == family['id']
                    page.evaluate("location.hash='learning-progress'")
                    page.locator('.gallery-progress-tools > summary').click()
                    page.locator('.gallery-progress-records > summary').click()
                    expect(page.locator('#learning-retention')).to_contain_text('這週有什麼改變')
                    expect(page.locator('#learning-retention')).to_contain_text('1 個新變體獨立通過')
                    expect(page.locator('.weekly-changes')).to_contain_text('從需要補強到首次獨立通過')
                    expect(page.locator('#learning-retention table')).not_to_be_visible()
                    page.locator('#learning-retention > details > summary').click()
                    expect(page.locator('#learning-retention table')).to_be_visible()
                    if width == 320:
                        page.locator('#theme-select').select_option('dark')
                    assert not page.evaluate('document.documentElement.scrollWidth > innerWidth')
                    assert not errors, errors
                    context.close()
                print('PASS', COURSE, 'yesterday blocker opens exact fresh family, measured weekly changes, collapsed history, 1280/320px and dark theme', flush=True)
            finally:
                browser.close()
                controller.stop()


if __name__ == '__main__':
    main()
