"""User journeys through visual chapter choices, exact reading resume and history."""
from pathlib import Path
import os
import tempfile

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
COURSE = 'dsa' if ROOT.name.startswith('data-structures') else 'sd'
ARTIFACTS = Path(os.environ.get('COURSE_TEST_ARTIFACT_DIR', str(Path(tempfile.gettempdir()) / 'course-gallery')))
ARTIFACTS.mkdir(parents=True, exist_ok=True)


def no_overflow(page):
    assert page.evaluate('() => document.documentElement.scrollWidth <= innerWidth + 1'), page.url


def workspace_history(browser, edition, width):
    context = browser.new_context(viewport={'width': width, 'height': 844}, offline=True)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto((ROOT / edition).as_uri() + '#professional-practice')
    professional = page.locator('#professional-content')
    roles = professional.locator('.gallery-catalog [data-gallery-choice="swe"]')
    stage = professional.locator('.gallery-catalog [data-gallery-choice="swe-contract"]')
    roles.click()
    expect(stage).to_be_visible()
    page.reload()
    expect(stage).to_be_visible()
    page.go_back()
    expect(roles).to_be_visible()
    page.go_forward()
    expect(stage).to_be_visible()
    stage.click()
    artifact = professional.locator('[data-prof-form] [name="artifact"]')
    artifact.fill('gallery-history.py')
    page.reload()
    expect(artifact).to_have_value('gallery-history.py')
    page.go_back()
    expect(stage).to_be_visible()
    page.go_forward()
    expect(artifact).to_be_visible()
    expect(artifact).to_have_value('gallery-history.py')
    professional.locator('[data-prof-career]').click()

    career = page.locator('#career-training')
    native = career.locator('.gallery-catalog [data-gallery-choice="native"]')
    milestone = career.locator('.gallery-catalog [data-gallery-choice="contract"]')
    native.click()
    expect(milestone).to_be_visible()
    heading = career.locator('.gallery-catalog-title')
    expect(heading).to_be_in_viewport()
    page.reload()
    expect(milestone).to_be_visible()
    page.go_back()
    expect(native).to_be_visible()
    page.go_forward()
    expect(milestone).to_be_visible()
    milestone.click()
    career_artifact = career.locator('[data-career-form] [name="artifact"]')
    career_artifact.fill('native-gallery-history/v1')
    page.reload()
    expect(career_artifact).to_have_value('native-gallery-history/v1')
    page.go_back()
    expect(milestone).to_be_visible()
    page.go_forward()
    expect(career_artifact).to_be_visible()
    expect(career_artifact).to_have_value('native-gallery-history/v1')
    page.locator('[data-career-back]').click()
    expect(artifact).to_be_visible()
    expect(artifact).to_have_value('gallery-history.py')
    no_overflow(page)
    assert not errors, errors
    context.close()
    print('PASS', COURSE, edition, width, 'nested professional/career browser Back/Forward, heading scroll, work drafts and native return', flush=True)


def scenario(browser, edition, width):
    context = browser.new_context(viewport={'width': width, 'height': 900 if width >= 768 else 844}, offline=True)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    url = (ROOT / edition).as_uri()
    page.goto(url)
    chapters = page.locator('#course-meta').evaluate('(node) => JSON.parse(node.textContent)')
    expect(page.locator('.chapter-map .gallery-card')).to_have_count(len(chapters))
    expect(page.locator('.chapter-map .gallery-cover svg')).to_have_count(len(chapters))
    no_overflow(page)

    # Inspect all destinations in one browser read, then exercise navigation below.
    catalogues = page.locator('[data-chapter-gallery]').evaluate_all("""nodes => nodes.map(node => ({
        chapter: node.closest('article').id,
        cards: Array.from(node.querySelectorAll('[data-gallery-topic]'), card => ({
            id: card.dataset.galleryTopic, href: card.getAttribute('href'),
            svgs: card.querySelectorAll('.gallery-cover svg').length,
            target: document.querySelectorAll('[id="' + card.dataset.galleryTopic + '"]').length
        }))
    }))""")
    by_chapter = {row['chapter']: row['cards'] for row in catalogues}
    for chapter in chapters:
        cards = by_chapter[chapter['id']]
        assert len(cards) == len(chapter['topics']), chapter['id']
        for card, topic in zip(cards, chapter['topics']):
            assert card == {'id': topic['id'], 'href': '#' + topic['id'], 'svgs': 1, 'target': 1}, card

    first, next_chapter = chapters[:2]
    topic = first['topics'][1]
    first_card = page.locator('.chapter-map [href="#' + first['id'] + '"]')
    first_card.focus()
    page.keyboard.press('Enter')
    directory = page.locator('#' + first['id'] + ' [data-chapter-gallery]')
    expect(directory).to_be_visible()
    expect(page.locator('#' + first['id'] + ' > .lesson-unit:visible')).to_have_count(0)
    expect(page.locator('#reader-practice')).to_be_hidden()
    expect(page.locator('#bookmark-button')).to_be_hidden()
    no_overflow(page)
    page.reload()
    expect(directory).to_be_visible()

    # Browsing a catalogue is not an opened lesson and must not replace the reading position.
    page.locator('.back-to-map').click()
    expect(page.locator('#resume-link')).to_have_attribute('href', '#chapter-01')
    first_card.click()
    directory.locator('[data-gallery-topic="' + topic['id'] + '"]').click()
    expect(page.locator('#' + topic['id'])).to_be_visible()
    expect(directory).to_be_hidden()
    expect(page.locator('#reader-practice')).to_be_visible()
    expect(page.locator('.back-to-map')).to_have_attribute('href', '#' + first['id'])
    page.locator('#complete-button').click()
    expect(page.locator('#complete-button')).to_have_attribute('aria-pressed', 'true')
    page.locator('#bookmark-button').click()
    expect(page.locator('#bookmark-button')).to_have_attribute('aria-pressed', 'true')

    page.locator('.back-to-map').click()
    expect(directory).to_be_visible()
    completed_card = directory.locator('[data-gallery-topic="' + topic['id'] + '"]')
    expect(completed_card.locator('.gallery-topic-state')).to_contain_text('已讀')
    page.mouse.wheel(0, 450)
    page.go_back()
    expect(page.locator('#' + topic['id'])).to_be_visible()
    expect(page.locator('#complete-button')).to_have_attribute('aria-pressed', 'true')
    page.go_forward()
    expect(directory).to_be_visible()
    page.reload()
    expect(directory).to_be_visible()
    page.locator('.brand').click()
    expect(page.locator('#resume-link')).to_have_attribute('href', '#' + topic['id'])
    page.locator('.chapter-map [href="#' + next_chapter['id'] + '"]').click()
    expect(page.locator('#' + next_chapter['id'] + ' [data-chapter-gallery]')).to_be_visible()
    page.locator('.brand').click()
    expect(page.locator('#resume-link')).to_have_attribute('href', '#' + topic['id'])
    page.locator('#resume-link').click()
    expect(page.locator('#' + topic['id'])).to_be_visible()
    expect(page.locator('#complete-button')).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('#bookmark-button')).to_have_attribute('aria-pressed', 'true')

    # The full-chapter reader must not reveal a second catalogue inside the lesson.
    page.locator('[data-reading-view="chapter"][type="button"]').click()
    expect(directory).to_be_hidden()
    expect(page.locator('#' + first['id'] + ' > .lesson-unit:visible')).to_have_count(len(first['topics']))
    page.locator('[data-reading-view="unit"][type="button"]').click()
    page.locator('.back-to-map').click()
    expect(directory).to_be_visible()
    page.locator('#theme-select').select_option('dark')
    no_overflow(page)
    page.screenshot(path=str(ARTIFACTS / f'{COURSE}-{edition}-{width}-gallery.jpg'), type='jpeg', quality=85)
    assert not errors, errors
    context.close()
    print('PASS', COURSE, edition, width, 'all chapter/topic targets, keyboard, history, exact resume, read/bookmark state and theme', flush=True)


if __name__ == '__main__':
    with sync_playwright() as p:
        options = {'headless': True}
        if os.environ.get('CHROMIUM_PATH'):
            options['executable_path'] = os.environ['CHROMIUM_PATH']
        browser = p.chromium.launch(**options)
        try:
            for edition in ['index.html', 'offline.html']:
                for width in [1440, 768, 390, 320]:
                    scenario(browser, edition, width)
                    if width in (1440, 320):
                        workspace_history(browser, edition, width)
        finally:
            browser.close()
