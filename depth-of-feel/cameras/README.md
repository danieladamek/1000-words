# How cameras are stored, and how to add one

The 3D places, exposure, focus, photo drawing, lessons and guide are shared. Everything about one camera is in this folder and is fetched only when someone picks that camera.

| File | What it is |
|---|---|
| `catalog.js` | Every model the simulator knows about. Small, and always loaded. `BUILT_IN` is the standard selector, `READY` lists the cameras that are built, `PLANNED` the models that are not built yet |
| `index.js` | Loads a camera when it is picked, checks it, and refuses one with missing parts |
| `<brand>-<model>.js` | One camera |
| `shared/` | Pieces that several cameras build on: `kit.js` (speeds, lenses, drawing parts), `canon-dslr.js`, `mirrorless.js`, `film-slr.js` |

Every ready camera that is not in `BUILT_IN` is offered on the Camera catalog page, where a visitor can add it to their own selector. The visitor's browser remembers added cameras, and each camera's settings.

**To change the standard set,** edit `BUILT_IN`. The first one is what a new visitor gets. Nothing else needs changing.

## Adding a camera

1. Write `cameras/<brand>-<model>.js`. Start from the closest camera that exists. With `extends`, a file holds only what differs: `extends: 'canon-dslr'`, `'mirrorless'`, `'film-slr'`, or another camera's id. Objects are merged key by key; lists are replaced whole. `pentax-k1000.js` is the shortest example.
2. In `catalog.js`, take the model out of `PLANNED` and add a line to `READY`. The last item lists the files it builds on, in order. There is no script line to add to `index.html`.
3. Run `check-profile`, `press-everything` and `run-lessons` with the camera's id (see the `README.md` one folder up).
4. Look at every view of the camera, and at two photos, on a computer and at phone width.

Take buttons, defaults and limits from the maker's manual, and say in `real` how closely the camera follows it.

## Parts every camera needs

| Part | What it holds |
|---|---|
| `sensor` | Size in mm, crop factor and pixels. Drives angle of view, depth of field, shake and the photo's shape |
| `shutters`, `isos` | Every step in order, with its label |
| `modes`, `scenes`, `release`, `meters`, `afModes`, `afAreas`, `wbs`, `pics`, `flashModes`, `bkt` | The choices, in the order the dials step through them. Keep the ids `P S A M auto`; labels can differ (Canon: `Av` for `A`) |
| `af` | Focus points as [x, y, cross-type], 0 to 1 from the top left |
| `dials`, `combos` | What each dial changes in each mode, and while a button is held |
| `lenses`, `defaults`, `noise` | Lenses with range, widest aperture and nearest focus; starting settings; grain by ISO |
| `menus`, `infoKeys` | The menu tree, and the lines that also appear in quick settings |
| `body.views` | SVG drawings of each side, with the position and type of every control |
| `help` | For every control: name, what it does, when to use it |

## Optional parts

| Part | What it does |
|---|---|
| `film` | Makes it a film camera: `length`, `stocks`, `wind`, and `fixed` or `instant` where they apply. Photos stay hidden until the roll is developed |
| `mf`, `aid`, `finder` | Focusing by hand; the focusing aid (split image, microprism); the finder: `evf` electronic, `rf` rangefinder window, `wl` waist level |
| `noMeter`, `meterSwitch`, `meterWake`, `meterArt()` | No meter; how the meter is turned on; how it is drawn |
| `knobs` | Dials with marked positions. Merged from the base, so override `turn` as well as `opts` |
| `ringModes` | Cameras with A positions instead of a mode dial (X-T1). Index is the shutter dial plus 2 for the aperture ring |
| `quick` | Settings reached only from quick settings, not the menus |
| `afNames`, `picName`, `wbName`, `words`, `path` | The maker's own names, and where a setting is in its menus, for lessons and the guide |
| `lessons(K)`, `noShared` | Lessons of its own; leave out the shared ones |
| `act`, `sws`, `padKeys`, `okKey`, `infoKey` | What unusual buttons and switches do |

The control types a drawing can use are in `core/body.js`. A lesson that uses a control the camera doesn't have is left out by itself. The engine recognizes some menu names (for example `f9  Reverse indicators`); a camera without that setting uses the default behavior.
