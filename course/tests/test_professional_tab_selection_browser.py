"""Keep professional stage selection and drafts local to each real browser tab."""
from pathlib import Path
import argparse
import json
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
COURSE = "sd" if ROOT.name == "system-design-notes" else "dsa"
STORAGE_KEY = COURSE + "-professional-practice-v1"

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--integrated", action="store_true")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as directory:
        folder = Path(directory)
        if args.integrated:
            served, route = ROOT, "/index.html#professional-practice"
        else:
            script = (ROOT / "source/professional-tracks.js").read_text(encoding="utf-8")
            css = (ROOT / "source/professional-tracks.css").read_text(encoding="utf-8")
            html = '<!doctype html><meta charset="utf-8"><style>body{font:16px system-ui;margin:16px}*{box-sizing:border-box}' + css + '</style><div id="app"></div><script>' + script + '</script><script>window.course=CourseProfessionalTracks.mount(document.getElementById("app"),{course:' + json.dumps(COURSE) + '});</script>'
            (folder / "index.html").write_text(html, encoding="utf-8")
            served, route = folder, "/index.html"
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(served)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch()
                context = browser.new_context(viewport={"width": 1440, "height": 1000})
                a, b = context.new_page(), context.new_page()
                errors = []
                for page in (a, b):
                    page.on("pageerror", lambda error: errors.append(str(error)))
                    page.goto(f"http://127.0.0.1:{server.server_port}{route}")
                    expect(page.locator("[data-prof-form]")).to_be_visible()
                def stage(page, value):
                    expect(page.locator('[data-prof-stage][aria-current="step"]')).to_have_attribute("data-prof-stage", value)
                def shared(page):
                    return page.evaluate("(key) => JSON.parse(localStorage.getItem(key))", STORAGE_KEY)
                stage(a, "swe-contract")
                a.locator('[data-prof-form] [name="artifact"]').fill("A-own-service")
                a.locator('[data-prof-form] [name="decision"]').fill("A keeps a versioned request contract")
                a.locator('[data-prof-form] [name="decision"]').focus()
                b.locator('[data-prof-stage="swe-queue"]').click()
                # Same-origin storage messages arrive asynchronously; observe the actual event.
                a.wait_for_function("(key) => JSON.parse(localStorage.getItem(key)).selected === 'swe-queue'", arg=STORAGE_KEY)
                a.wait_for_timeout(100)
                print("Observed after tab B navigation:", a.locator('[data-prof-stage][aria-current="step"]').get_attribute("data-prof-stage"), flush=True)
                stage(a, "swe-contract")
                stage(b, "swe-queue")
                expect(a.locator('[data-prof-form] [name="artifact"]')).to_have_value("A-own-service")
                expect(a.locator('[data-prof-form] [name="decision"]')).to_be_focused()
                b.locator('[data-prof-form] [name="artifact"]').fill("B-bounded-queue")
                b.locator('[data-prof-form] [name="result"]').fill("Capacity one rejected a second push")
                stage(a, "swe-contract")
                b.locator("[data-prof-track]").select_option("ml")
                stage(b, "ml-baseline")
                b.locator('[data-prof-form] [name="artifact"]').fill("B-model-baseline")
                stage(a, "swe-contract")
                expect(a.locator("[data-prof-track]")).to_have_value("swe")
                a.locator('[data-prof-form] [name="result"]').fill("A validates empty and duplicate inputs")
                stage(b, "ml-baseline")
                expect(b.locator("[data-prof-track]")).to_have_value("ml")
                # A reload must use A's stage, although B most recently navigated to another track.
                a.reload()
                stage(a, "swe-contract")
                expect(a.locator('[data-prof-form] [name="result"]')).to_have_value("A validates empty and duplicate inputs")
                b.reload()
                stage(b, "ml-baseline")
                expect(b.locator('[data-prof-form] [name="artifact"]')).to_have_value("B-model-baseline")
                # Return through the real controls and check shared work survived all reloads.
                b.locator("[data-prof-track]").select_option("swe")
                b.locator('[data-prof-stage="swe-queue"]').click()
                expect(b.locator('[data-prof-form] [name="artifact"]')).to_have_value("B-bounded-queue")
                expect(b.locator('[data-prof-form] [name="result"]')).to_have_value("Capacity one rejected a second push")
                stage(a, "swe-contract")
                state = shared(a)
                assert state["rows"]["swe-contract"]["work"]["artifact"] == "A-own-service"
                assert state["rows"]["swe-queue"]["work"]["artifact"] == "B-bounded-queue"
                assert state["rows"]["ml-baseline"]["work"]["artifact"] == "B-model-baseline"
                assert not errors, errors
                context.close()
                browser.close()
                print("PASS professional tab selection: same-track and cross-track navigation, editor focus, separate drafts, each tab reload, shared work preserved", flush=True)
        finally:
            server.shutdown()
            server.server_close()

if __name__ == "__main__":
    main()
