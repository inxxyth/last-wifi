# Cosmo Hacks submission

- **Project** Last Wi-Fi
- **Division** Middle/High School
- **Team** Solo
- **Theme** Tech for Student & Community Life

## Devpost description

A downloaded worksheet can open perfectly and still be unusable when the class data or linked instructions are missing. Last Wi-Fi helps students use their last connected minutes to collect what each question depends on. It reads a worksheet PDF or pasted instructions locally, lets the student review linked resources and mark which questions need them, and ranks required resources by how many questions each one would immediately unlock.

The resulting standalone HTML pack contains the worksheet, any notes or readings the student captured, the answer workspace, and a separate list of what still needs a connection. Students can save a draft, close the file, reopen it offline, and restore their answers from the downloaded JSON. Turning in the assignment remains a separate step.

The builder uses React, TypeScript, Vite, and a bundled PDF.js worker. The offline reader uses plain HTML, CSS and JavaScript. Codex helped research and plan the project, implement and test the prototype, and prepare the submission materials. Impeccable guided the frontend refinement and visual review. The app has no runtime AI.

The project grew from a controlled cooling-lab prototype made during the event. The pack supports text-based PDFs of up to 10 pages and 10 MB. Link review is manual and there is no OCR. A draft round trip was verified by the entrant in Chrome with Wi-Fi off. Additional automated Chromium tests ran with only localhost available. A classroom adoption pilot is planned after the event.

## Handoff checklist

- Review the description, identify the entrant by name in Devpost, and verify the disclosure reflects actual work. Be prepared to explain the resource ranking, the standalone reader, and how draft validation prevents the wrong file from overwriting answers.
- The submission is tagged `cosmo-hacks-2027` in the [public GitHub repository](https://github.com/inxxyth/last-wifi). The first commit records the actual source snapshot at publication. Earlier local development was unversioned.
- Upload the 2:27 captioned demo to a Devpost-supported video host and confirm playback while logged out. The first screen states the division. The walkthrough uses screenshots taken during the Chromium test. A backup MP4 is available from the [GitHub release](https://github.com/inxxyth/last-wifi/releases/tag/cosmo-hacks-2027). [Devpost video hosting instructions](https://help.devpost.com/article/85-uploading-a-demo-video)
- Submit on Devpost by January 18, 2027 at 4 PM CST (January 19 at 2 AM Dubai time). Check registration and any other organizer instructions before submitting. [Devpost checklist](https://cosmohacks.devpost.com/) · [Official rules](https://www.cosmohacks.com/rules.html)

## Judge reproduction

Open the builder, import the sample PDF, mark a resource required, and associate it with a question. Check the Last five minutes list. Enter readings, preview the pack, and download it. Disable Wi-Fi and open the downloaded HTML from disk. Answer a question, save the draft, close and reopen the pack, and restore the same JSON file. Check that the answers return and that submission still appears as a separate online action.
