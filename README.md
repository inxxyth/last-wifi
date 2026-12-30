# Last Wi-Fi

Last Wi-Fi keeps the parts of an assignment you can do offline in one HTML file, with a separate list of steps that need a connection.

[Download the Cosmo Hacks demo and sample offline pack](https://github.com/inxxyth/last-wifi/releases/tag/cosmo-hacks-2027).

[Download the classroom pilot kit and local builder](https://github.com/inxxyth/last-wifi/releases/tag/v0.1.0). See the [pilot guide](pilot/README.md) for a school-device rehearsal and an anonymous tally sheet.

## Import a PDF and build a pack

1. With Node 24.2 or newer, run `npm ci`, `npm run build`, and `npm run preview`. The dependency install needs a connection the first time. The built preview runs from localhost with Wi-Fi off.
2. Open `http://127.0.0.1:4173` in your browser. Choose a text-based worksheet PDF, or use the included [sample worksheet](public/cooling-worksheet.pdf). The parser and worker are bundled locally. Files are never uploaded.
3. Check the suggested questions and their source pages. Mark resources as required or optional and choose the questions they affect. The Last five minutes list ranks unresolved resources by the number of linked questions that each would immediately unlock. Save any permitted readings or notes and record work that still needs a connection. Pasted assignments follow the same review flow.
4. Select **Preview offline** to inspect the isolated reader, then choose **Download offline pack** to save the previewed file. Close the builder and open the downloaded HTML directly in your browser. The pack contains snapshots and the extracted text. Save and restore a JSON draft as described below.

The first importer supports text-based PDFs of up to 10 pages and 10 MB. It flags pages with no selectable text, and rejects fully scanned and locked PDFs. The question suggestions are a starting point and may miss instructions, images that contain text, or unusual question formatting.

## Try the offline pack

1. Run `node src/pack/build.mts` with Node 24.2 or newer. The build has no dependencies to install. It creates `dist/cooling-lab.last-wifi.html`.
2. Turn off Wi-Fi and open the HTML file directly in Chrome or Edge. Enter answers and choose **Save draft**. Confirm the JSON file appears in Downloads before closing the tab.
3. Reopen the same HTML pack and choose **Restore draft**. Select the JSON file and check that your answers return. **Export text** creates a readable copy for turning in later. Keep the HTML pack and the JSON draft to resume work.

Draft files match the assignment and revision that created them. Moving or renaming either file is fine. Keep the original HTML pack if you want to reopen a draft later. The CSP disallows remote assets and connections. The pack reader uses no browser storage, accounts or AI.

## Run the checks

`node tests/reader.test.mjs` runs the generated script against a small DOM test harness. It checks the embedded content policy hashes, saves a JSON file and restores it in a fresh reader context. It also checks validation and overwrite behavior.

For the browser test, install the Python Playwright package in your development environment, then run `python -m playwright install chromium` and `python tests/offline_pack.py`. The test generates a pack, opens it from disk in an offline browser, downloads a draft, closes the context, and restores the draft in a fresh offline context. It flags any HTTP requests or browser errors seen by the page. An existing compatible Chromium binary can be selected with the `LAST_WIFI_CHROMIUM` environment variable.

Run `npm run build` and `python tests/pdf_import_browser.py` to test the production PDF builder over loopback. The test blocks off-device browser requests and covers import, link detection, edits, export, draft restoration in an exported pack, and textless and malformed input.

The [submission handoff](submission/README.md) includes the Devpost description, AI disclosure, and judge reproduction steps.

## Contributing

See the [contribution guide](CONTRIBUTING.md) for reporting reproducible offline issues and testing changes.

## License

Last Wi-Fi is available under the [MIT License](LICENSE). See the [third-party notices](THIRD-PARTY-NOTICES.md) for bundled dependencies and fonts.
