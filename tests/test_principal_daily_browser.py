"""End-to-end Principal daily route and cross-course goal regression.
Run: python tests/test_principal_daily_browser.py
Requires Python Playwright and Chrome, with both courses in sibling folders.
"""
from pathlib import Path
import os
import re
from urllib.parse import urljoin

def main():
    from playwright.sync_api import sync_playwright, expect
    root = Path(__file__).resolve().parents[1]
    base = os.environ.get("COURSE_BASE_URL", "")
    url = urljoin(base.rstrip("/") + "/", root.name + "/index.html") if base else (root / "index.html").as_uri()
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, executable_path=os.environ.get("CHROMIUM_PATH"))
        for width, height in [(1440,900),(390,844)]:
            context = browser.new_context(viewport={"width":width,"height":height}, offline=not bool(base))
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(url)
            expect(page.locator("#course-home")).to_be_visible()
            if page.locator("#menu-button").is_visible():
                page.locator("#menu-button").click()
            page.locator("#sidebar a[href='#learning-hub']").click()
            page.locator("#training-start").click()
            page.locator(".practice-form").wait_for()
            assert not errors, errors
            context.close()
            context = browser.new_context(viewport={"width":width,"height":height}, offline=not bool(base))
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(url + "#learning-path")
            page.locator("#growth-role").select_option("research")
            page.locator("#growth-level").select_option("4")
            page.locator(".training-nav a[href='#learning-hub']").click()
            expect(page.locator("#training-plan-title")).to_have_text(re.compile("^Principal"))
            page.locator("#training-start").click()
            page.locator('[data-eng-checkpoint="listen"]').wait_for(state="visible")
            assert "system-design-notes" in page.url
            assert page.evaluate("GrowthPath.snapshot().level") == 4
            assert page.evaluate("GrowthPath.snapshot().role") == "research"
            assert not errors, errors
            print(root.name, width, "PASS Junior practice, Principal daily project, goal continuity", flush=True)
            context.close()
        browser.close()

if __name__ == "__main__":
    main()
