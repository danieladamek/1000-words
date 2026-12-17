# 1000 Words — product rules for Claude Code

Launched inside the vault, you also work under the root `CLAUDE.md` contract (backlog items `state: inwork`, scrum note after a session). This file adds the product rules.

- **One file.** The app is `index.html`. No build step, no npm dependencies in the app, no frameworks.
- **No third-party requests.** No CDNs, web fonts, analytics or APIs. The public promise is: photos and notes never leave the browser. Do not add anything that breaks it.
- **Self-export.** The script captures its own source on its first line (`SRC_HTML`) so it can export a standalone viewer. Keep that capture first, keep the `<script type="application/json" id="embedded-data">` tag exactly as is, and never write a literal closing script tag inside the JavaScript (write `<\/script>`).
- **Schema stability.** `photo-annotations/1` stays backward compatible: add keys, never rename or remove. The importer stays tolerant (prose around JSON, trailing commas, several coordinate systems).
- **Tests before pushing.** Run the Playwright smoke test in `tests/` (item W7) before every push to `main`. Until it exists, load the page, draw a zone, import a sample reply, export the standalone viewer and reopen it.
- **Deploy.** GitHub Pages serves `main` at the repo root. Push to `main` only with passing tests. Note the version in the README when behaviour changes.
- **Site Editor.** `_editor/` and `edit.command` are Daniel's local editor for the app's wording; the app never uses them. It works on the `staging` branch and its Go live button, pressed by Daniel, copies `staging` to `main`. Before changing app code in his checkout, check `git status` and the branch. After changing how text is written in the script, or the markup's ids, run `python3 _editor/test_editor.py`. Never put editor markup in `index.html`.
- **Git hygiene.** `notes/`, the `🚀` hub note and `.claude/` are git-ignored. Account: `danieladamek`.
- **People.** Prompts and sample data never name real people. The app must not try to identify anyone.
