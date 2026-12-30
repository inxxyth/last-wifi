# Contributing to Last Wi-Fi

Last Wi-Fi packages worksheet instructions, local notes, and an answer editor into a standalone HTML file. Keep the pack usable from disk with Wi-Fi off.

## Report a problem

Include the Last Wi-Fi release, browser and operating system, the steps to reproduce the issue, and what you expected to happen. For a worksheet or draft problem, make a small synthetic example and reproduce the failure with it. Keep actual student work, names, grades, screenshots, school links and private materials out of issues.

For an offline problem, say whether Wi-Fi was already off when you opened the pack and where it stopped working. Separating download, cold open, draft save and draft restore helps narrow the cause.

## Submit a change

Use the setup steps in the [README](README.md). Run `npm run build` and `npm test`. For changes to PDF import, export, or drafts, run the browser checks in the README and mention the browser and checks you ran in the pull request.

Changes to the pack format should explain how older drafts behave. Attach only original or redistributable test fixtures. The project uses the [MIT license](LICENSE).
