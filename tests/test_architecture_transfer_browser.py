"""Regression tests for architecture transfer and precise cost feedback."""
from pathlib import Path
import argparse
import json
import os
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def source_fixture():
    source = ROOT / "source"
    styles = "\n".join((source / name).read_text(encoding="utf-8") for name in ["styles.css", "design-studio.css", "architecture-workbench.css"])
    scripts = "\n".join((source / name).read_text(encoding="utf-8") for name in ["design-scenarios.js", "architecture-workbench.js", "design-studio.js"])
    return '<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>' + styles + '</style><main id="studio"></main><script>' + scripts + '\nDesignStudio.mount(document.getElementById("studio"));</script></html>'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", action="store_true", help="Exercise source modules before rebuilding the reading editions")
    parser.add_argument("--width", type=int, action="append")
    args = parser.parse_args()
    with sync_playwright() as p:
        options = {"headless": True}
        if os.environ.get("CHROMIUM_PATH"):
            options["executable_path"] = os.environ["CHROMIUM_PATH"]
        browser = p.chromium.launch(**options)
        count = 0
        try:
            for edition in (["source"] if args.source else ["index.html", "offline.html"]):
                for width in (args.width or [1440, 390, 320]):
                    context = browser.new_context(viewport={"width": width, "height": 900}, accept_downloads=True, timezone_id="Asia/Taipei")
                    page = context.new_page()
                    errors = []
                    page.on("pageerror", lambda error: errors.append(str(error)))
                    if args.source:
                        fixture = source_fixture()
                        page.route("https://sd-transfer.test/**", lambda route: route.fulfill(content_type="text/html; charset=utf-8", body=fixture))
                        page.goto("https://sd-transfer.test/")
                    else:
                        page.goto((ROOT / edition).as_uri() + "#engineering-workshop")
                        page.locator('#workshop-content .gallery-catalog [data-gallery-choice="redirect"]').click()
                    expect(page.locator("#ds-scenario")).to_be_visible()
                    page.locator("#ds-scenario").select_option("rag")
                    page.locator(".ds-form button[type=submit]").click()
                    expect(page.locator(".ds-checks")).to_contain_text("$8.0046")
                    expect(page.locator(".ds-metrics")).to_contain_text("8.0046")
                    page.locator("#ds-scenario").select_option("redirect")
                    page.locator(".aw-reference summary").click()
                    page.locator("[data-aw-reference]").click()
                    page.locator("[data-aw-tab=challenge]").click()
                    page.locator("[data-aw-challenge-run]").click()
                    expect(page.locator("[data-aw-challenge-results]")).to_contain_text("新需求需要修改")
                    expect(page.locator(".aw-counterexample")).to_be_visible()
                    page.locator("[data-aw-tab=graph]").click()
                    page.locator(".aw-node").filter(has=page.locator('[data-aw-node=database]')).locator("summary").click()
                    replicas = page.locator('[data-aw-node=database][data-field=replicas]')
                    replicas.fill("24")
                    replicas.blur()
                    page.locator("[data-aw-tab=challenge]").click()
                    expect(page.locator("[data-aw-challenge-results]")).not_to_contain_text("新需求需要修改")
                    page.locator("[data-aw-challenge-run]").click()
                    expect(page.locator("[data-aw-challenge-results]")).to_contain_text("新需求數值通過")
                    expect(page.locator("[data-aw-challenge-results]")).to_contain_text("曾看參考架構")
                    page.locator(".aw-challenge-review summary").click()
                    answer = "增加讀取副本後，再比較每次請求少讀一次資料的成本。"
                    page.locator('[data-aw-challenge-answer=decision]').fill(answer)
                    page.locator('[data-aw-challenge-answer=evidence]').fill("15000 req/s 持續 120 秒，完成率至少 99%；拒絕率超過 1% 即回退。")
                    page.reload()
                    page.locator("[data-aw-tab=challenge]").click()
                    page.locator(".aw-challenge-review summary").click()
                    expect(page.locator('[data-aw-challenge-answer=decision]')).to_have_value(answer)
                    expect(page.locator("[data-aw-challenge-results]")).to_contain_text("新需求數值通過")
                    progress = page.evaluate("() => ArchitectureWorkbench.challengeProgress(DesignStudio.portfolio()[0].architecture)")
                    assert progress["attempted"] == 1 and progress["passed"] == 1 and progress["independent"] == 0 and progress["withRationale"] == 1, progress
                    with page.expect_download() as download:
                        page.locator("[data-aw-challenge-export]").click()
                    markdown = Path(download.value.path()).read_text(encoding="utf-8")
                    assert answer in markdown and '"demandFactor": 1.25' in markdown
                    assert "曾看參考架構" in markdown
                    page.locator("[data-aw-challenge-index]").select_option("1")
                    expect(page.locator("[data-aw-challenge-results]")).not_to_contain_text("新需求數值通過")
                    page.locator("[data-aw-challenge-run]").click()
                    expect(page.locator("[data-aw-challenge-results]")).to_contain_text("新需求數值通過")
                    page.locator("[data-aw-challenge-run]").click()
                    progress = page.evaluate("() => ArchitectureWorkbench.challengeProgress(DesignStudio.portfolio()[0].architecture)")
                    assert progress["attempted"] == 2 and progress["passed"] == 2, progress
                    assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), (edition, width, "horizontal overflow")
                    tops = page.locator(".ds-quick-nav button").evaluate_all("buttons => buttons.map(button => button.getBoundingClientRect().top)")
                    assert max(tops) - min(tops) < 1, (edition, width, "quick navigation uses one row")
                    artifacts = os.environ.get("COURSE_SCREENSHOTS")
                    if artifacts:
                        folder = Path(artifacts)
                        folder.mkdir(parents=True, exist_ok=True)
                        page.locator("[data-aw-tab=challenge]").scroll_into_view_if_needed()
                        page.screenshot(path=str(folder / ("sd-transfer-" + edition.replace(".", "-") + "-" + str(width) + ".png")))
                    page.locator("[data-aw-reset]").click()
                    progress = page.evaluate("() => ArchitectureWorkbench.challengeProgress(DesignStudio.portfolio()[0].architecture)")
                    assert progress["attempted"] == 2, "Reset must retain completed variant evidence"
                    assert errors == [], errors
                    count += 1
                    print(json.dumps({"edition": edition, "width": width, "passed": True}, ensure_ascii=False))
                    context.close()
        finally:
            browser.close()
    print(json.dumps({"suite": "architecture-transfer-browser", "contexts": count, "pageerrors": 0}))


if __name__ == "__main__":
    main()
