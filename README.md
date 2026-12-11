# 1000 Words

Annotate any photo. Draw a box, ellipse, outline or point on an image and attach a note, a paragraph or an essay to it. Or have Claude, ChatGPT, Gemini or another vision model find the people, animals and objects for you, and import their answer as clickable zones.

**Live app:** https://danieladamek.github.io/1000-words/

## Private by design

Everything runs in your browser. Photos and notes are never uploaded anywhere; there is no server, no account and no tracking. Work is saved in your browser's local storage on that device. Use the export buttons to keep copies.

## What it does

- Draw boxes, ellipses, traced outlines and points; edit, move, resize and undo.
- **Magnetic lasso** (`L`): click on an edge and trace around a subject; the line snaps to edges in the photo, computed in your browser. The result is an ordinary outline you can edit.
- Write notes in Markdown. `[[3]]` links to zone 3.
- **View mode** turns zones into clickable hotspots with a spotlight on the selected zone.
- **Prompts tab** generates ready-to-paste prompts for Claude, ChatGPT, Gemini and open vision models (Qwen-VL and others), each asking for the coordinate format that model handles best, with an optional grid copy of the photo for precision.
- **Data tab** imports the model's reply (messy replies are fine) and exports zones as JSON, a project file with the image, Markdown, or a standalone `.html` viewer you can send to anyone.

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

- **v0.2** (2026-12-11): magnetic lasso tool.
- **v0.1** (2026-12-11): first public release.

## Development

A single `index.html` with no build step and no dependencies. Open it in a browser, or serve the folder with any static server.

## License

MIT. A GrandsTech product.
