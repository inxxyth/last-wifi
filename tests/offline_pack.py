import json
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
FIRST_ANSWER = "Bare: 23 °C\nFoil: 18 °C\nCotton: 13 °C"
SECOND_ANSWER = "Cotton kept the most heat. مثال · café · 🧪\nLiteral </textarea>."


def open_pack(context, path, failures):
    page = context.new_page()
    page.on("request", lambda request: failures.append(request.url)
            if request.url.startswith(("http:", "https:")) else None)
    page.on("pageerror", lambda error: failures.append(str(error)))
    page.on("console", lambda message: failures.append(message.text)
            if message.type == "error" else None)
    page.goto(path.as_uri())
    expect(page.get_by_role("heading", name="The cooling lab")).to_be_visible()
    expect(page.get_by_role("row", name="Cotton 75 70 66 62")).to_be_visible()
    expect(page.get_by_text("Needs internet:", exact=False)).to_be_visible()
    expect(page.get_by_text("Turn in your work using the class submission form.")).to_be_visible()
    assert not page.evaluate("navigator.onLine")
    return page


def download(page, button, path):
    with page.expect_download() as pending:
        page.get_by_role("button", name=button).click()
    pending.value.save_as(path)


def restore(page, path):
    with page.expect_file_chooser() as pending:
        page.get_by_role("button", name="Restore draft").click()
    pending.value.set_files(path)


def main():
    with TemporaryDirectory(prefix="last-wifi-test-") as directory, sync_playwright() as playwright:
        directory = Path(directory)
        pack = directory / "cooling-lab.html"
        subprocess.run(["node", "src/pack/build.mts", str(pack)], cwd=ROOT, check=True)
        draft = directory / "answers.last-wifi-draft.json"

        failures = []
        browser = playwright.chromium.launch(executable_path=os.getenv("LAST_WIFI_CHROMIUM"))
        first_session = browser.new_context(offline=True, viewport={"width": 1040, "height": 900})
        page = open_pack(first_session, pack, failures)
        page.locator("#answer-1").fill(FIRST_ANSWER)
        page.locator("#answer-2").fill(SECOND_ANSWER)
        expect(page.get_by_role("status")).to_contain_text("Unsaved changes")
        download(page, "Save draft", draft)
        expect(page.get_by_role("status")).to_contain_text("Draft download requested")
        expect(page.get_by_role("status")).not_to_contain_text("submitted")
        first_session.close()

        moved = directory / "moved"
        moved.mkdir()
        pack = Path(shutil.move(pack, moved / "renamed-pack.html"))
        draft = Path(shutil.move(draft, moved / "renamed-draft.json"))
        second_session = browser.new_context(offline=True, viewport={"width": 360, "height": 800})
        page = open_pack(second_session, pack, failures)
        expect(page.locator("#answer-1")).to_have_value("")
        assert page.evaluate("document.documentElement.scrollWidth === window.innerWidth")
        restore(page, draft)
        expect(page.get_by_role("status")).to_have_text("Draft restored.")
        expect(page.locator("#answer-1")).to_have_value(FIRST_ANSWER)
        expect(page.locator("#answer-2")).to_have_value(SECOND_ANSWER)
        expect(page.locator("#answer-3")).to_have_value("")
        text_copy = moved / "answers.txt"
        download(page, "Export text", text_copy)
        assert SECOND_ANSWER in text_copy.read_text(encoding="utf-8")

        page.locator("#answer-1").fill("Unsaved edit")
        invalid = moved / "invalid.json"
        invalid.write_text("{broken", encoding="utf-8")
        restore(page, invalid)
        expect(page.get_by_role("status")).to_contain_text("Could not read")
        expect(page.locator("#answer-1")).to_have_value("Unsaved edit")

        valid = json.loads(draft.read_text(encoding="utf-8"))
        for field, value, message in [
            ("assignmentId", "other", "different assignment"),
            ("revision", "old", "different assignment or pack revision"),
            ("version", 10, "version is unsupported"),
            ("answers", {"drops": "incomplete"}, "expected answers"),
        ]:
            invalid.write_text(json.dumps({**valid, field: value}), encoding="utf-8")
            restore(page, invalid)
            expect(page.get_by_role("status")).to_contain_text(message)
            expect(page.locator("#answer-1")).to_have_value("Unsaved edit")

        page.once("dialog", lambda dialog: dialog.dismiss())
        restore(page, draft)
        expect(page.get_by_role("status")).to_contain_text("Restore cancelled")
        expect(page.locator("#answer-1")).to_have_value("Unsaved edit")
        page.once("dialog", lambda dialog: dialog.accept())
        restore(page, draft)
        expect(page.get_by_role("status")).to_have_text("Draft restored.")
        expect(page.locator("#answer-1")).to_have_value(FIRST_ANSWER)
        second_session.close()
        browser.close()
        assert not failures, failures
    print("Passed offline open, save, cold reopen, restore, export and draft validation.")


if __name__ == "__main__":
    main()
