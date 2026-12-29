# Depth of Feel

A camera simulator with lessons and a photography guide around it, at https://1000wordsworth.com/depth-of-feel/. 15 cameras are built: 13 in the standard selector, and two more (Nikon D7000, Canon EOS 80D) in the catalog.

- `index.html`, `style.css`: the page. `website.css`: only what the website adds, the typefaces, and the way home and the site’s links inside the header
- `welcome.css`, `welcome.js`: the welcome page and How it works, whose text is in `index.html`. It matches the photo app’s welcome page, so change the look of both together. It shows when the address has no `#section`, or `#welcome`; `#practice` opens the camera
- `cameras/`: one file per camera, fetched only when picked. `cameras/README.md` explains the catalog and how to add one
- `core/render.js`: turns lens, aperture, shutter and focus into a picture by averaging many renders
- `core/places.js`: the six 3D places
- `core/engine.js`: settings, metering, focus; `body.js`, `screens.js`, `finder.js`: drawing the camera, its screens and its viewfinder; `film.js`: rolls, winding and developing
- `core/picker.js`: the camera selector and the catalog page
- `core/lessons.js`, `core/guide.js`: lessons, chapters, starting settings, projects and example photos
- `core/sections.js`: the tabs (one section shows at a time, chosen by its `#address`), your photo in place of the viewfinder, and bringing controls into view. A new section needs a line in `SECTIONS` and a link in `#tabs` or a `.subnav`
- `core/match.js`: Match a photo, an extension beside the simulator: the last tab, with its own paper colour (`--paper` in `style.css`). Reads the camera data in a phone photo, recommends settings for the camera in hand, and sets the simulator to them. Its opening screen (`.fresh`) has the comparison and the `EXAMPLES`. It borrows a place's brightness (`place.ev`, the original kept in `place.ev0`)
- `core/preview.js`: the preview on the person's own photo in Match a photo. `core/depth-worker.js` runs the depth model beside the page; both files it needs are in `vendor/depth/` and are fetched only when someone presses the button, then kept in the browser's cache storage. Replacing `model.bin` or `ort.bin` needs a new name in `KEEP` there and the new total size in `LOOK.BYTES`
- `core/app.js`: buttons, switching cameras, taking photos, notes on photos

It asks nothing of any other site. The typefaces (Archivo and Archivo Narrow, SIL Open Font License) are in `fonts/`; three.js (MIT) is in `vendor/`. In `vendor/depth/`: `model.bin` is Depth Anything V2 Small (Apache 2.0; the 8-bit ONNX file `model_quantized.onnx` from huggingface.co/onnx-community/depth-anything-v2-small, packed with gzip), `ort.mjs` and `ort.bin` are ONNX Runtime Web 1.31.1 (MIT; the `.bin` is its `ort-wasm-simd-threaded.wasm`, packed with gzip). Only the Small model may be used here: the larger ones don't allow commercial use. The 3D models are credited in the page's footer, and the CC BY 4.0 ones must stay credited there.

## The private page

The simulator began as a private page on claude.ai, and that page still exists. `style.css`, `core/`, `cameras/`, `assets/`, `guide/` and `vendor/` are identical in both, so a change to one of those files can be copied across as it is. Only `index.html`, `website.css`, `welcome.css`, `welcome.js` and `fonts/` belong to the website alone.

## Checking it

These need Node and Playwright. They look for Playwright in `/opt/node22/lib/node_modules/`; to use another place, set `PLAYWRIGHT_ROOT`, ending in a slash.

| Command, from this folder | What it checks |
|---|---|
| `node ../tests/depth-test.js` | The page on the website: every camera loads, nothing is asked of another site, a photo can be taken, and the way home. Needs the server in the main README |
| `node tools/check-profile.mjs [camera ids]` | Every camera file has what it needs |
| `node tools/press-everything.mjs <camera ids>` | Presses every control, opens every menu line and takes two photos. Up to 4 cameras at once |
| `node tools/run-lessons.mjs [camera id] [lesson ids]` | Every lesson can be finished. About 2 minutes for a camera |
| `node tools/picker-test.mjs [film, catalog or phone]` | A new visitor, the selector, the catalog, film, reloads and phone width |
| `node tools/match-test.mjs [panel, or camera ids]` | Match a photo: reading photos, settings that add up on every camera, the panel. All at once takes several minutes; name four cameras at a time to split it |
| `node tools/look-test.mjs` | The preview on a photo: the model loads from this site alone, and blur, brightness and black and white follow the settings |
| `node tools/input-test.mjs` | Real mouse and keyboard on the page |
| `node tools/make-shots.mjs [names]` | Not a check. Retakes the guide's example photos |

After changing a place, retake the example photos in `SHOTS` (`core/guide.js`) that use it. The garden terrace's id in the code is `portrait`.
