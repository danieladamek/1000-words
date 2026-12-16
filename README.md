# A Thousand Words Worth

Annotate any photo. Draw a box, ellipse, outline or point on an image and attach a note, a paragraph or an essay to it. Or have Claude, ChatGPT, Gemini or another vision model find the people, animals and objects for you, and import their answer as clickable zones.

**Live app:** https://1000wordsworth.com/ (also https://danieladamek.github.io/1000-words/, which redirects there)

(The project and repository are called 1000 Words; the app's public name is A Thousand Words Worth.)

## Private by design

Everything runs in your browser. Photos and notes are never uploaded anywhere; there is no server, no account and no tracking. Work is saved in your browser's local storage on that device. Use the export buttons to keep copies.

## What it does

- **Write** (the button at the top right, `W`, or `Enter` on a selected zone): the writing pad gives a zone's note a full, quiet window, formatted as you write. The Notes panel has the same editor in a smaller box. The text stays plain Markdown; its symbols show only on the word or line at the cursor. A table of contents at the left (it folds away) lists the sections; drag them to change their order. **Continuous** puts them all on one scrolling page. A formatting bar (hideable, `Ctrl+Shift+F`), zone details, appearance, and pictures you can show or pin from the menu: this zone, or The Big Picture (click anyone on it to go to their section), which also opens large over the page or in a tab of its own, with zoom and navigation you can turn off.
- **The Big Picture** is the photo's own section: the photo across the top of the page, then its name and its story. Both names, "The Big Picture" and the photo's, can be changed on the page; downloads take the photo's name. It shows whenever no zone is selected, and comes first in Read all, shared pages and every document.
- Draw boxes, ellipses, traced outlines and points; edit, move, resize and undo.
- **Magnetic lasso** (`L`): click on an edge and trace around a subject; the line snaps to edges in the photo, computed in your browser. The result is an ordinary outline you can edit.
- Write notes in Markdown. `[[3]]` links to zone 3.
- **Line-drawing map** (`M`): the zones as numbered silhouettes, like the key beside a group portrait, over the photo or on its own, and still clickable. A prompt asks an AI model to trace people and pets (other objects optional), including zones you already have; the app draws the map and can snap outlines to edges in the photo.
- **View mode** turns zones into clickable hotspots with a spotlight on the selected zone.
- **Read all** shows every note as its own numbered section, in marker order; click a section to highlight its zone.
- **Menus** for File, Edit, View, AI and Help. Hide the notes panel (`\`), or put the photo (`F`) or the notes full screen.
- **Export** (`Ctrl+E`) with the photo inside: a standalone `.html` page (see below), a clickable document `.html`, PDF via the print dialog (`Ctrl+P`), a Word `.docx`, Markdown, the line-drawing map as `.svg`/`.png`, an annotated `.png`/`.jpg`, or a project file. In the document formats the photo or map works as a table of contents: click a number to go to its section (for PDF, save from Chrome or Edge). Everything is built in the browser. `Ctrl+S` saves a project file you can reopen with File › Open.
- **Prompts tab** generates ready-to-paste prompts for Claude, ChatGPT, Gemini and open vision models (Qwen-VL and others), each asking for the coordinate format that model handles best, with an optional grid copy of the photo for precision.
- **AI packet** (AI menu, Prompts tab or Export): take the prompt and the photo to a model in one go. Three ways: one **PDF** with the prompt on the first page and the photo on its own page, to upload to Claude, ChatGPT or Gemini; **Copy prompt, then photo**, two clicks for pasting into a chat; or a ready-to-send **API request** `.json` (Anthropic, OpenAI, Gemini, or an OpenAI-compatible local server such as Ollama) with the photo inside, plus the `curl` command to send it with your own key. The app never calls any AI service itself. Import the saved API response as it is: the app reads the model's reply out of it.
- **Standalone page**: one `.html` file with the photo and notes in a slim viewer and editor: read, simple zones (box, outline, point) and the whole writing pad, which it opens in, without the AI, export and detailed zone tools. Anyone can open it offline in any browser. **Save** writes their changes into the file (Chrome and Edge keep updating the same file; other browsers download a new copy), and **Open in the full app** passes everything to the app in one click, window to window, without uploading it. It can also be made read-only.
- **Data tab** imports the model's reply (messy replies are fine) and exports zones as JSON, a project file with the image, Markdown, or a standalone page.

## Zone format (`photo-annotations/1`)

```json
{
  "schema": "photo-annotations/1",
  "coords": "normalized",
  "regions": [
    {"id": "r1", "label": "Red barn", "category": "object",
     "box": [0.517, 0.288, 0.283, 0.425], "note": "Markdown text"}
  ]
}
```

Geometry keys understood on import: `box` `[x,y,w,h]`, `box_xyxy`, `box_2d` (Gemini, 0 to 1000, y first), `polygon`, `ellipse`, `point`, and COCO `bbox` / `segmentation`. Coordinates are fractions of the image size, so zones survive swapping in a larger or smaller copy of the photo.

## Versions

- **v0.23** (2026-12-16): details stay put. The app opens in View when there are details to protect (a fresh photo opens in Edit). In Edit, a detail you already drew is locked: its smooth outline shows with no points, and a drag over it pans the photo instead of moving it. Reshape (`S`), at the top right of the photo, unlocks the selected detail: its points or handles appear, a red frame goes round the photo, and a drag moves or reshapes it; Done, `Esc` or a tap beside it locks it again. Undo sits beside it, and, for a traced outline, Snap to edges, which pulls its points onto the clear edges close by (a result that would change the size a lot is refused). Two fingers pinch to zoom and pan the photo in every mode and never move, reshape or add anything. On phones the View and Edit switch sits on the photo. Traced outlines are drawn on the photo as the same smooth curves as the map and Story. Fixed: a second mouse drag on the photo could be cancelled halfway by the browser's own text drag.
- **v0.22** (2026-12-16): the brand and a consistency sweep. A new wordmark in Caslon italic (Libre Caslon Text, SIL Open Font License), drawn into the page so it looks the same on every device and loads nothing, in the header, the writing pad and the welcome page; a new mark, the red tile with four photo corners, also as the tab icon. Headings in panels and dialogs use the book serif, labels are in sentence case, buttons and switches are rounded the same way in every view, and the writing pad's titles are always in the serif. Plain words: the pad's Details menu is More, Label is Back to the photo, and Write in full window is Full page.
- **v0.21** (2026-12-16): phones. The header is one row that scrolls sideways, with Write always at the right edge; menus open full width under it; the photo area is taller; dock buttons are finger-sized on touch screens.
- **v0.20** (2026-12-16): Story. The Story button in the header (or `R`, or View › Story) shows the whole story full width: the words on paper at the left, the photo at the right, and as you scroll the light moves to the detail you are reading. Click a number on the photo, or a [[n]] link, to go to its section; Write opens the writing pad there; `Esc` goes back to the photo. On a phone the photo sits on top. Read all stays in the panel.
- **v0.19** (2026-12-16): Share. The header's Export button is now Share, with three choices: send a page (the standalone page), print or PDF, or keep a backup (the project file), using the options last chosen. "All formats" and `Ctrl+E` still open the full Export dialog with every format and option.
- **v0.18** (2026-12-16): one dock. The drawing tools, zoom and full screen sit in a single dock at the foot of the photo ("Add a detail: Box, Ellipse, Outline, Lasso, Point"), and Outlines, Labels, Map and Spotlight move into its View menu, so nothing covers the top of the photo. On a phone the dock scrolls sideways. Shortcuts are unchanged; hints now show at the top left.
- **v0.17** (2026-12-16): a welcome page and new words. First visits open on a welcome page: choose or drop a photo, open a saved story or shared page, or try the sample; the privacy promise is on the page, and File › Welcome page brings it back with the photo you have open. On screen, zones are now called details ("Add a detail inside", "Delete detail", "Details only (.json)"); the file format and the prompts sent to AI models are unchanged. The album-page texture no longer shows seams.
- **v0.16** (2026-12-16): a warmer look, the first step of the redesign. A darkroom background behind the photo and warm paper for the words, a safelight red in place of the orange, the book serif for notes in the panel and Read all, and round white number markers (the selected one in red). View › Appearance (also in the writing pad's Appearance menu) sets the texture behind the photo (plain, film grain, book cloth or album page, the default), a paper texture (plain by default, fine, cotton rag or laid) and old-album photo corners; all drawn by the browser, nothing downloaded, kept on the device, left out of prints. A new zone now puts the cursor in its note, which comes first and asks what you remember, so typing or W no longer lands in the label. The file format is unchanged.
- **v0.15.1** (2026-12-13): editing a shared page on a phone. The reading copy starts with an Edit this page button that gives the steps, its link (`#edit`) has the app ask for the file and open it for writing, and the Open button now takes shared pages and projects as well as photos.
- **v0.15** (2026-12-13): shared pages can be read where scripts do not run, such as the file preview on an iPhone: each file now also holds a reading copy with the numbered photo, the names and every note, renewed on each save. To write in one on a phone, open the app in the browser and use File › Open a project or shared page. Also the app's name, in the device's own script typeface, in the middle of the writing pad's top bar. It steps aside for the buttons and is left out when there is no room.
- **v0.14** (2026-12-13): an Export menu in the writing pad: shareable page, clickable document, PDF, Word and Markdown in one click, with the options last used, or all formats and options. Standalone pages open in the writing pad, where a File menu has Open in the full app, Save as and PDF; read-only ones still open on Read all. The pad's Done button is now Label and goes to the photo with the zone tools ready; `Esc` still goes back to the photo as you left it.
- **v0.13.2** (2026-12-13): Photo sits beside Sections in the writing pad's top bar, with the other ways of getting around.
- **v0.13.1** (2026-12-13): the writing pad's top bar is grouped: Sections and Continuous (the document) at the left; Details and Photo (this section), then Format, Appearance and Full screen (the view), then Done at the right. Items that open a menu have an arrow.
- **v0.13** (2026-12-13): the writing pad's Sections menu is now a table of contents at the left that folds away. Drag sections there to reorder them (or Alt/Option with the up and down arrows): zones are renumbered, subzones move along, links in notes follow, and the move can be undone. Continuous shows every section on one scrolling page, each editable where it stands, or one section at a time as before. A group dragged below a zone has the new optional key `placed`.
- **v0.12.1** (2026-12-13): following a link, or any other way of moving to a section, opens it at the top instead of at the end of its note. Reopening a note you were writing keeps your place.
- **v0.12** (2026-12-13): in the writing pad The Big Picture opens with the photo at the top, full width and uncropped. Its section name and the photo's name are edited in place; the new name is used in the header, exported documents and download names (the original photo file is not renamed). Documents start with the picture. The `photo` key may also hold `section`.
- **v0.11** (2026-12-13): the photo's own section is called The Big Picture. It opens large, over three quarters of the page, or in a new tab (instead of a pop-up window): zoom, drag to move, and Navigation, which shows or hides the numbers, the clickable zones and the list of sections.
- **v0.10** (2026-12-13): a section for the whole photo (title and note), first in the notes list, the writing pad, Read all, shared pages, PDF, Word, Markdown and the clickable document. Write works before any zone is drawn. Files gain an optional `photo` key (`title`, `note`); older files open as before. A photo the browser cannot read no longer replaces your work.
- **v0.9** (2026-12-13): writing is the main action. Write is the header's main button and works from Edit, View and Read all; the Notes panel uses the same formatted editor as the writing pad, with the note above the details. The panel's Write/Preview switch is gone.
- **v0.8** (2026-12-13): the writing pad formats text as you write, with a hideable formatting bar, its own undo, links by name, the whole photo as a picture or in its own window, and Pin in the Photo menu; pictures no longer cover the text. Shared pages are now a slim viewer and editor that saves into itself, warns about and recovers unsaved changes, and opens in the full app with one click. Files gain an optional `viewer` key (`editable`, `id`, `saved`). Pages exported by earlier versions keep working as they were; open one in the app and export it again to get the new page.
- **v0.7** (2026-12-13): Writing pad; line-drawing map with a silhouettes prompt, Snap outlines to edges, and SVG/PNG export; documents whose numbers link to their sections (new clickable `.html` document, PDF, Word). Data is now the last tab, after Prompts. Replies that were cut off import the regions that are complete. The file format is unchanged.
- **v0.6.3** (2026-12-12): zones in a multi-selection get a moving dashed outline (still for people who turn off motion) and orange number markers.
- **v0.6.4** (2026-12-12): a group made from a multi-selection shows as a cluster: no box of its own, its zones take a colour of their own and its letter tag sits beside its first zone. Selecting the group highlights just its zones. Groups drawn around zones keep their box; existing multi-select groups are shown as clusters when opened. A tick box in the notes panel switches between the two (new optional key `cluster`).
- **v0.6.5** (2026-12-12): grouping no longer renumbers zones. A group made from a multi-selection lists its zones (new optional key `members`); they keep their own numbers and a zone can be in several groups (it gets a ring in each further group's colour). Shift-click a group and more zones, then Add to group, to add; the × beside a zone in the group's panel takes it out. Files saved by v0.6 to v0.6.4 open with their grouped zones given plain numbers again, and [[n]] links follow.
- **v0.6.2** (2026-12-12): while the Zone view is on (the Zone button shows as pressed), picking another zone from the list, the photo, Read all or the arrow keys refocuses on it.
- **v0.6.1** (2026-12-12): click a zone's number marker on the photo to select that zone, even where it sits inside or over another zone.
- **v0.6** (2026-12-12): groups. Shift- or Cmd-click several zones and press Group them (Ctrl+G), or draw a zone around existing zones; a top-level group is lettered A, B with its zones A.1, A.1.1, and a Group tick box changes that. Links like [[3]] in notes now follow zones when they are renumbered. Saved files add an optional `group` key.
- **v0.5.1** (2026-12-12): a zone drawn inside another becomes its subzone automatically (inside several, the smallest); Add subzone stays for zones that do not fit inside. Picking a zone on the photo now scrolls the zone list to it.
- **v0.5** (2026-12-11): subzones. A zone can sit inside another and is numbered under it (3.1, 3.2, deeper if needed) in the list, on the photo, in Read all and in every export; Add subzone button and an "Inside zone" picker; subzones move with their zone and move up a level when it is deleted. Saved files add an optional `parent` key, so older files open unchanged and older copies of the app show a flat list.
- **v0.4.1** (2026-12-11): Fit zone to screen: press Z, use the Zone button or View menu, or double-click a zone in the list (or on the photo in View mode) to zoom to it; press again for the whole photo.
- **v0.4** (2026-12-11): AI packet: prompt and photo as one PDF, a two-step copy (prompt, then photo), and ready-to-send API request files whose raw responses import straight back. Spotlight now works in Edit mode too.
- **v0.3.1** (2026-12-11): exported pictures and documents show only round numbered markers by default, with options for numbers and zone outlines.
- **v0.3** (2026-12-11): new public name A Thousand Words Worth; banner with menus; Read all tab with a section per marker; collapsible notes panel; full screen per pane; Export dialog with HTML, PDF, Word, Markdown, picture and project formats.
- **v0.2** (2026-12-11): magnetic lasso tool.
- **v0.1** (2026-12-11): first public release.

## Development

A single `index.html` with no build step and no dependencies. Open it in a browser, or serve the folder with any static server.

## License

MIT. A GrandsTech product.
