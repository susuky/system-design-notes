from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import os

ROOT = Path(__file__).resolve().parents[1]
CASES = (
    {'Dijkstra': '#c13-dijkstra', 'KMP': '#c16-string-matching', 'segment tree': '#c18-segment-tree'}
    if ROOT.name == 'data-structures-algorithms-notes' else
    {'Raft': '#c09-consensus-quorum', 'KV cache': '#c19-kv-cache', 'CAP': '#c09-consensus-quorum', 'PACELC': '#c09-consensus-quorum'}
)

def test_search():
    with sync_playwright() as p:
        path = os.environ.get('CHROMIUM_PATH')
        browser = p.chromium.launch(headless=True, **({'executable_path': path} if path else {}))
        for filename in ('index.html', 'offline.html'):
            for width in (1440, 390):
                ctx = browser.new_context(viewport={'width': width, 'height': 844}, offline=True)
                page = ctx.new_page()
                page.goto((ROOT / filename).as_uri())
                for query, expected in CASES.items():
                    page.locator('#search-button').click()
                    page.locator('#search-input').fill(query)
                    first = page.locator('#search-results a').first
                    expect(first).to_have_attribute('href', expected)
                    first.click()
                    expect(page.locator(expected)).to_be_visible()
                    print(filename, width, query, expected, 'PASS', flush=True)
                ctx.close()
        browser.close()

if __name__ == '__main__':
    test_search()

