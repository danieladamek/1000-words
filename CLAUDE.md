# 1000 Words — product rules for Claude Code

Launched inside the vault, you also work under the root `CLAUDE.md` contract (backlog items `state: inwork`, scrum note after a session). This file adds the product rules.

- **One file.** The app is `app/index.html`, served at /app/. No build step, no npm dependencies in the app, no frameworks.
- **No third-party requests.** No CDNs, web fonts, analytics or APIs. The public promise is: photos and notes never leave the browser. Do not add anything that breaks it.
- **The website around it.** The front page (`index.html`), `instructions/` and `moments/` are plain pages that share `assets/site.css` and `assets/site.js`; the app loads neither. The no-third-party rule covers them too. The header and footer are repeated on every page: change all of them together. The script in the front page's head passes `/#open` and `/#edit` to the app: shared pages made before the move depend on it, so keep it. Another application gets a folder like `app/`, a tile under Apps on the front page, and its own instructions.
- **Moments.** Make a post from a page or backup saved in the app with `python3 _tools/moment.py FILE --about "…"`; it also strips location and camera data from the photo. Only Daniel decides what is posted. The post may name people because he chooses to; samples may not.
- **Self-export.** The script captures its own source on its first line (`SRC_HTML`) so it can export a standalone viewer. Keep that capture first, keep the `<script type="application/json" id="embedded-data">` tag exactly as is, and never write a literal closing script tag inside the JavaScript (write `<\/script>`).
- **Schema stability.** `photo-annotations/1` stays backward compatible: add keys, never rename or remove. The importer stays tolerant (prose around JSON, trailing commas, several coordinate systems).
- **Tests before pushing.** Run `tests/site-test.js` (pages and old links) and `tests/test_moment.py` before every push to `main`. The app's own smoke test (item W7) is still to come; until then, load the app, draw a zone, import a sample reply, export the standalone viewer and reopen it.
- **Deploy.** GitHub Pages serves `main` at the repo root. Push to `main` only with passing tests. Note the version in the README when behaviour changes.
- **Site Editor.** `_editor/` and `edit.command` are Daniel's local editor for the wording of the app and the pages; neither uses them. It works on the `staging` branch and its Go live button, pressed by Daniel, copies `staging` to `main`. Before changing app code in his checkout, check `git status` and the branch. After changing how text is written in the script, or the markup's ids, run `python3 _editor/test_editor.py`. Never put editor markup in `index.html`.
- **Git hygiene.** `notes/`, the `🚀` hub note and `.claude/` are git-ignored. Account: `danieladamek`.
- **People.** Prompts and sample data never name real people. The app must not try to identify anyone.
