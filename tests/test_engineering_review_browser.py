"""Exercise the real offline reviewer form; --integrated also imports into index.html."""
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import json
import os
import shutil
from urllib.parse import parse_qs, urlsplit
import subprocess

from playwright.sync_api import sync_playwright, expect


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--integrated', action='store_true')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    course = 'dsa' if root.name.startswith('data-structures') else 'sd'
    project = 'autograd-engine' if course == 'dsa' else 'principal-strategy'
    module = json.loads((root / 'practice' / 'capstones' / project / 'metadata.json').read_text(encoding='utf-8'))
    definition = module['checkpoints'][-1]
    row = {'artifact': '作品 v1：完成獨立接手與試點。\n<script>globalThis.reviewInjection=true</script>',
           'checks': [True] * len(definition['criteria']), 'completedAt': 1700000000000,
           'practice': {'round': 2, 'choices': ['listen'], 'messages': ['先問採用成本。']}, 'practiceAt': 1700000001000}
    payload = {'course': course, 'module': module, 'definition': definition, 'row': row}
    code = "const E=require('./source/engineering-path.js');let s='';process.stdin.setEncoding('utf8');process.stdin.on('data',v=>s+=v);process.stdin.on('end',()=>{const p=JSON.parse(s);process.stdout.write(E.reviewPage(p.course,p.module,p.definition,p.row));});"
    output = subprocess.run(['node', '-e', code], cwd=str(root), input=json.dumps(payload, ensure_ascii=False),
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE, encoding='utf-8', check=True)
    with TemporaryDirectory(prefix='course-review-') as directory, sync_playwright() as playwright:
        temp = Path(directory)
        review = temp / 'review.html'
        review.write_bytes(output.stdout.encode('utf-8'))
        if args.integrated:
            portable = temp / (root.name + '-source')
            (portable / 'docs').mkdir(parents=True)
            shutil.copyfile(root / 'index.html', portable / 'index.html')
            shutil.copytree(root / 'assets', portable / 'assets')
            shutil.copytree(root / 'downloads', portable / 'downloads')
            shutil.copyfile(root / 'docs' / 'career-specializations.html',
                            portable / 'docs' / 'career-specializations.html')
            guide_markdown = (root / 'docs' / 'career-specializations.md').read_text(encoding='utf-8')
        browser = playwright.chromium.launch(headless=True, executable_path=os.environ.get('CHROMIUM_PATH'))
        for width, height in [(1440, 900), (390, 844), (320, 640)]:
            context = browser.new_context(viewport={'width': width, 'height': height}, offline=True,
                                          is_mobile=width < 600, has_touch=width < 600, accept_downloads=True)
            page = context.new_page()
            errors = []
            downloads = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('download', lambda download: downloads.append(download))
            page.goto(review.as_uri())
            assert page.evaluate('typeof globalThis.reviewInjection') == 'undefined'
            page.locator('#name').fill('同儕評審')
            for i in range(len(definition['criteria'])):
                page.locator('#level-' + str(i)).select_option('1' if i == 0 else '2')
                page.locator('#evidence-' + str(i)).fill('對方依操作說明完成試點，並解釋停止門檻。')
            page.locator('#defense-response').fill('先維持試點，讓接班人核對高風險條件再決定。')
            page.locator('#defense-observation').fill('能解釋延後的代價，且修正了原先過寬的決策權。')
            if page.locator('#application-observation').count():
                page.locator('#application-setting').select_option('project')
                page.locator('#application-observation').fill('接手者自行發現退款 cohort 未完成驗證。')
                page.locator('#application-next').fill('週五由接手者重演一次擴大試點。')
            page.locator('#comment').fill('保留清楚的停止條件，補上接手者的決策界限。')
            page.locator('#verdict').select_option('ready')
            page.get_by_role('button', name='下載回饋 JSON').click()
            expect(page.locator('#status')).to_contain_text('仍有項目需要提示')
            assert not downloads
            page.locator('#level-0').select_option('2')
            with page.expect_download() as download:
                page.get_by_role('button', name='下載回饋 JSON').click()
            packet_path = temp / ('feedback-' + str(width) + '.json')
            download.value.save_as(str(packet_path))
            packet = json.loads(packet_path.read_text(encoding='utf-8'))
            assert packet['version'] == 2
            assert packet['evaluation'][0]['level'] == 2
            assert packet['defense']['response'].startswith('先維持試點')
            assert packet['application']['setting'] == 'project'
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
            if args.integrated:
                url = (root / 'index.html').as_uri() + '?project=' + module['id'] + '&projectTab=build&projectStep=' + definition['id'] + '#engineering-path'
                page.goto(url)
                state = {'version': 1, 'course': course, 'selected': module['id'], 'tab': 'build',
                         'projects': {module['id']: {'checkpoints': {definition['id']: row}, 'exercises': {}}}}
                page.evaluate('p => localStorage.setItem(p.key, JSON.stringify(p.state))',
                              {'key': course + '-engineering-path-v1', 'state': state})
                page.reload()
                checkpoint = page.locator('[data-eng-checkpoint="' + definition['id'] + '"]')
                expect(checkpoint.locator('summary').first).to_be_focused()
                heading = checkpoint.locator('summary').first.bounding_box()
                assert heading and 60 <= heading['y'] and heading['y'] + heading['height'] <= height
                legacy = {key: value for key, value in packet.items() if key not in {'evaluation', 'defense', 'application', 'submissionEvidence'}}
                legacy.update(version=1, comment='Earlier textual review remains readable.', at=packet['at'] - 1)
                legacy_path = temp / ('legacy-feedback-' + str(width) + '.json')
                legacy_path.write_text(json.dumps(legacy, ensure_ascii=False), encoding='utf-8')
                checkpoint.locator('input[type=file]').set_input_files(str(legacy_path))
                expect(checkpoint.locator('summary').first).to_contain_text('待補逐項評審')
                expect(checkpoint.locator('.eng-feedback')).to_contain_text(legacy['comment'])
                assert page.evaluate('EngineeringPath.summary().reviewPassed') == 0
                checkpoint.locator('input[type=file]').set_input_files(str(packet_path))
                expect(checkpoint.locator('.eng-evaluation li')).to_have_count(len(definition['criteria']))
                expect(checkpoint.locator('summary').first).to_contain_text('評審通過')
                assert page.evaluate('EngineeringPath.summary().reviewPassed') == 1
                expect(checkpoint.locator('.eng-application')).to_contain_text('共同專案')
                assert page.evaluate('p => EngineeringPath.snapshot().projects[p.project].checkpoints[p.checkpoint].practice',
                                     {'project': module['id'], 'checkpoint': definition['id']}) == row['practice']
                checkpoint.locator('[data-eng-artifact]').fill('作品 v2：縮小擴張範圍，先完成高風險驗證。')
                expect(checkpoint.locator('summary').first).to_contain_text('進行中')
                expect(checkpoint.locator('.eng-feedback h4')).to_have_count(2)
                assert all('較早版本' in text for text in checkpoint.locator('.eng-feedback h4').all_text_contents())
                page.reload()
                expect(checkpoint.locator('[data-eng-artifact]')).to_have_value('作品 v2：縮小擴張範圍，先完成高風險驗證。')
                expect(checkpoint.locator('.eng-feedback h4')).to_have_count(2)
                assert all('較早版本' in text for text in checkpoint.locator('.eng-feedback h4').all_text_contents())
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
            if args.integrated:
                guide_url = (portable / 'docs' / 'career-specializations.html').as_uri()
                page.goto(guide_url)
                own_links = page.locator('a[href^="../index.html?project="]').evaluate_all(
                    "(links) => links.map(link => link.getAttribute('href'))")
                assert len(own_links) == (1 if course == 'dsa' else 5), own_links
                for href in own_links:
                    assert href in guide_markdown
                    page.goto(guide_url)
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
                    page.locator('a[href="' + href + '"]').click()
                    target = parse_qs(urlsplit(href).query)['project'][0]
                    expect(page.locator('[data-eng-project="' + target + '"]')).to_have_attribute('aria-pressed', 'true')
                    assert page.url.startswith((portable / 'index.html').as_uri() + '?'), page.url
                print(course, width, 'PASS isolated renamed source guide:', len(own_links), 'own-course links')
            assert not errors, errors
            context.close()
            print(course, width, 'PASS rubric gate, changed-condition defense, download' + (', import and revision' if args.integrated else ''))
        browser.close()


if __name__ == '__main__':
    main()
