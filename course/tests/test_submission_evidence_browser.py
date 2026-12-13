"""Offline evidence entry, persistence, versioning and report-import regression."""
from pathlib import Path
import json
import os
from playwright.sync_api import sync_playwright, expect


def main():
    root = Path(__file__).resolve().parents[1]
    course = 'dsa' if root.name.startswith('data-structures') else 'sd'
    count = 0
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, executable_path=os.environ.get('CHROMIUM_PATH'))
        for document in ['index.html', 'offline.html']:
            for width, height in [(1440, 900), (390, 844), (320, 640)]:
                context = browser.new_context(viewport={'width': width, 'height': height}, offline=True)
                page = context.new_page()
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto((root / document).as_uri())
                page.wait_for_function('window.EngineeringPath && window.CourseTraining && window.GrowthPath')
                target = page.evaluate("""() => {
                    const m = EngineeringData.modules[0], c = m.checkpoints[0];
                    EngineeringPath.open(m.id, 'build', c.id);
                    return {project:m.id,step:c.id};
                }""")
                section = page.locator('[data-eng-checkpoint="' + target['step'] + '"]')
                artifact = section.locator('[data-eng-artifact]')
                artifact.fill('x')
                for check in section.locator('[data-eng-check]').all():
                    check.check()
                section.get_by_role('button', name='完成自查', exact=True).click()
                expect(section.locator('.eng-save')).to_contain_text('佔位文字')
                assert page.evaluate('EngineeringPath.summary().completed') == 0
                artifact.fill('worker.py: use a lease token to fence stale writers; output in run-17.log')
                section.get_by_role('button', name='完成自查', exact=True).click()
                expect(section.locator('.eng-save')).to_contain_text('重現方式')
                expect(section.locator('[data-eng-evidence="procedure"]')).to_be_focused()
                evidence = {
                    'procedure': 'python test_worker.py --seed 17 --workers 2; kill the lease owner before commit.',
                    'observation': 'The stale writer was rejected; the current owner committed exactly one row.',
                    'decision': 'Keep fencing tokens; if storage rejects compare-and-swap, test a single-writer alternative.',
                }
                for key, value in evidence.items():
                    section.locator('[data-eng-evidence="' + key + '"]').fill(value)
                section.get_by_role('button', name='完成自查', exact=True).click()
                assert page.evaluate('EngineeringPath.summary().completed') == 1
                page.reload()
                page.wait_for_function('window.EngineeringPath')
                panel = section.locator('[data-eng-evidence-panel]')
                if not panel.evaluate('(el) => el.open'):
                    panel.locator('summary').click()
                for key, value in evidence.items():
                    expect(section.locator('[data-eng-evidence="' + key + '"]')).to_have_value(value)
                section.locator('[data-eng-evidence="observation"]').fill('Four writers exposed a duplicate commit; investigate the missing storage predicate.')
                assert page.evaluate('EngineeringPath.summary().completed') == 0
                assert 'Four writers' in page.evaluate('EngineeringPath.exportMarkdown()')
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')

                page.locator(".training-nav a[href='#learning-progress']").click()
                report_project = 'mixed-systems' if course == 'dsa' else 'reliable-worker'
                report = {'format': 'course-capstone-result', 'version': 1, 'course': course,
                          'project': report_project, 'implementation': 'reference', 'seed': 17,
                          'passed': True, 'checks': [{'name': 'UI regression fixture', 'passed': True}]}
                def import_report(value):
                    page.locator('#growth-report-file').set_input_files({
                        'name': 'result.json', 'mimeType': 'application/json',
                        'buffer': json.dumps(value).encode('utf-8'),
                    })
                import_report(report)
                expect(page.locator('#growth-status')).to_contain_text('已匯入 ' + report_project)
                expect(page.locator('#growth-reports summary')).to_contain_text('參考實作')
                import_report({**report, 'passed': False})
                expect(page.locator('#growth-status')).to_contain_text('不一致')
                import_report(report)
                expect(page.locator('#growth-status')).to_contain_text('已匯入 ' + report_project)
                assert page.locator('#growth-reports summary').count() == 1
                assert page.evaluate('GrowthPath.stageEvidence().testsPassed') == 0
                assert not errors, errors
                context.close()
                count += 1
                print(root.name, document, width, 'PASS evidence workflow and repeated report import', flush=True)
        browser.close()
    print(str(count) + ' offline submission browser journeys passed', flush=True)


if __name__ == '__main__':
    main()
