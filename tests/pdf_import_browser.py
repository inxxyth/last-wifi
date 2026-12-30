import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import threading

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
CAPTURES = os.getenv("LAST_WIFI_CAPTURES")


def capture(page, name):
    if CAPTURES:
        path = Path(CAPTURES)
        path.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=path / f"{name}.png", animations="disabled")


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def run(origin):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("LAST_WIFI_CHROMIUM"))
        context = browser.new_context(viewport={"width": 1280, "height": 900})
        outside = []
        errors = []

        def local_only(route):
            if route.request.url.startswith(origin):
                route.continue_()
            else:
                outside.append(route.request.url)
                route.abort()

        context.route("http*/**", local_only)
        page = context.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(origin + "index.html")
        capture(page, "01-builder")
        picker = page.get_by_label("Worksheet PDF", exact=True)
        sample = ROOT / "public" / "cooling-worksheet.pdf"
        picker.set_input_files(sample)
        expect(page.get_by_role("status")).to_contain_text("1 worksheet page ready for review")
        question = page.get_by_role("textbox", name="Question 1", exact=True)
        expect(question).to_have_value("Calculate the temperature drop for each cup.")
        source = page.get_by_role("region", name="Worksheet pages")
        expect(source.get_by_text("https://example.org/class-results", exact=True)).to_be_visible()
        expect(source.get_by_text("https://example.org/worksheet", exact=True)).to_be_visible()

        question.fill("Calculate the drop for cotton.")
        page.get_by_role("textbox", name="Steps for when you reconnect").fill("Turn in the worksheet.")
        capture(page, "02-review")
        page.get_by_label("Is it needed?").first.select_option("required")
        page.get_by_role("checkbox", name="Question 1", exact=True).check()
        expect(page.get_by_text("Unlocks 1 of 1 linked question")).to_be_visible()
        page.get_by_text("Unlocks 1 of 1 linked question").scroll_into_view_if_needed()
        capture(page, "03-ranking")
        page.get_by_role("textbox", name="Offline notes or readings").first.fill("Cotton readings: 75 °C at start, 62 °C at the end.")
        expect(page.get_by_text("Unlocks 1 of 1 linked question")).to_have_count(0)
        page.get_by_role("button", name="Preview offline").click()
        frame = page.frame_locator('iframe[title="Offline pack rehearsal"]')
        expect(frame.get_by_role("heading", name="cooling-worksheet")).to_be_visible()
        expect(frame.get_by_text("Cotton readings: 75 °C at start, 62 °C at the end.")).to_be_visible()
        page.get_by_role("heading", name="Offline preview", exact=True).scroll_into_view_if_needed()
        capture(page, "04-preview")
        with page.expect_download() as pending:
            page.get_by_role("button", name="Download offline pack").click()
        pack = Path(pending.value.path()).read_text(encoding="utf-8")
        data = json.loads(re.search(r'<script id="pack" type="application/json">(.*?)</script>', pack).group(1))
        assert data["questions"][0]["prompt"] == "Calculate the drop for cotton."
        assert data["questions"][0]["sourcePage"] == 1
        assert data["pages"][0]["snapshot"].startswith("data:image/jpeg;base64,")
        assert "Cotton: 75 C to 62 C." in data["pages"][0]["text"]
        assert data["reconnect"] == ["Turn in the worksheet."]
        assert data["notes"][0]["text"].startswith("Cotton readings")
        assert "img-src data:" in pack and "default-src 'none'" in pack

        exported_url = origin + "test-export.html"
        context.route(exported_url, lambda route: route.fulfill(content_type="text/html", body=pack))
        reader = context.new_page()
        reader.on("pageerror", lambda error: errors.append(str(error)))
        reader.goto(exported_url)
        image = reader.get_by_role("img", name="Snapshot of worksheet page 1")
        expect(image).to_be_visible()
        assert image.evaluate("image => image.complete && image.naturalWidth > 0")
        answer = "13 °C\nCotton retained more heat."
        reader.locator("#answer-1").fill(answer)
        with reader.expect_download() as saved:
            reader.get_by_role("button", name="Save draft").click()
        draft = saved.value.path()
        capture(reader, "05-saved")
        reader.close()
        reader = context.new_page()
        reader.goto(exported_url)
        expect(reader.locator("#answer-1")).to_have_value("")
        capture(reader, "06-reopened")
        with reader.expect_file_chooser() as chooser:
            reader.get_by_role("button", name="Restore draft").click()
        chooser.value.set_files(draft)
        expect(reader.locator("#answer-1")).to_have_value(answer)
        capture(reader, "07-restore")

        textless = re.sub(rb"\([^()]*\) Tj", lambda match: b" " * len(match[0]), sample.read_bytes())
        picker.set_input_files({"name": "no-text.pdf", "mimeType": "application/pdf", "buffer": textless})
        expect(page.get_by_role("alert")).to_contain_text("No selectable text")
        expect(page.get_by_role("button", name="Download offline pack")).to_have_count(0)

        picker.set_input_files({"name": "invalid.pdf", "mimeType": "application/pdf", "buffer": b"not a PDF"})
        expect(page.get_by_role("alert")).to_contain_text("does not have a PDF header")
        page.set_viewport_size({"width": 360, "height": 800})
        page.get_by_text("Paste assignment instructions", exact=True).click()
        page.get_by_role("textbox", name="Assignment text").fill("1. Define insulation.\n2. Compare the materials.")
        page.get_by_role("button", name="Review pasted text").click()
        expect(page.get_by_role("textbox", name="Question 2", exact=True)).to_have_value("Compare the materials.")
        assert page.evaluate("document.documentElement.scrollWidth === window.innerWidth")
        capture(page, "08-mobile")
        assert not errors, errors
        assert not outside, outside
        browser.close()


if __name__ == "__main__":
    handler = functools.partial(QuietHandler, directory=ROOT / "dist")
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            run(f"http://127.0.0.1:{server.server_port}/")
        finally:
            server.shutdown()
            thread.join()
    print("Passed local PDF import, edit, offline pack export, and invalid input checks.")
