# RidgePostmark

[简体中文](README.zh-CN.md)  ·  [Mail two versions of the same place ↗](https://lttlin.github.io/RidgePostmark/)

Write a name in the mountains. Change a letter and the sun moves.

![Seeded mountain postcards](docs/preview.png)

<details>
<summary>View the worked example</summary>

![Project preview showing an aurora over the new mountain card and a sunset over the reference card](docs/practice.png)

</details>

## Mail two versions of the same place

1. Open `index.html` directly in your browser. Start with **North Cascades**, **Apricot** and **6** ridges.
2. Choose **Pin this view**. The reference card keeps a thumbnail, the exact text, light, ridge count and seeded composition.
3. Change the capital C to a lowercase c, try **Arctic** or move the slider. **Swap** puts the reference on the canvas and pins the version you were editing. Swap again to go back.
4. **Restore** returns to the pinned view and discards the current edits. **Replace** pins the current version over the reference. **Clear** removes just the reference.

Restore, swap and replace become available when the two versions differ. Save a project before closing or refreshing the page to keep both versions editable.

Use touch or press Tab to move between controls. Arrow keys adjust the ridge count. Enter or Space activates a focused button.

## Save a project and pick it up later

1. Choose **Save project** to download `ridge-postmark.json`. It includes the current card and the pinned reference, if present.
2. Choose **Open project** and select a local JSON file. Try the [two-card example](docs/two-cards.json) from this repository. The preview shows **山の朝 · Amanecer** in Arctic light with 8 ridges and **North Cascades** in Apricot light with 6 ridges.
3. Check the previews before choosing **Open project** in the dialog. **Cancel** or Escape leaves your work alone. If the file has no reference, opening it clears the existing pin. **Undo open** brings back both previous cards until your next edit or change to the pin.

Files use UTF-8 JSON with `format` set to `RidgePostmark` and `version` set to `1`. Each card in `current` or `reference` contains only the original single-line `title` (including spaces), `light` (0–2 in menu order) and `ridges` (3–10). A missing pin is saved as `null`. No images, file paths or language preferences are embedded. Invalid, unsupported or oversized files leave the editor unchanged. The limit is 64 KiB (65,536 bytes).

## Save a single postcard, a pair or a triptych

| Button | PNG | Contents |
| --- | --- | --- |
| Save single PNG | 1800 × 1125 px | The current postcard |
| Save pair as PNG | 3600 × 1125 px | Pinned reference on the left, current postcard on the right |
| Save triptych PNG | 5400 × 1125 px | Apricot, Glacier and Arctic, from left to right |

Pin a view to reveal **Save pair as PNG**. The two full-size postcards meet edge to edge. **Swap** reverses the order and **Clear** hides the option.

The triptych shares the current title, sun, stars and ridgelines across all three lights. Saving a PNG leaves the editor, reference and project undo intact. Only the artwork, caption and postmark appear in the file.

## How the landscape works

The letters seed a drawing algorithm. Each fold in the skyline comes from subdividing one long segment. Leading and trailing whitespace is ignored for drawing. A blank title prints as **…**. Long titles shrink, wrap to two lines and end in an ellipsis if needed. The full trimmed title still determines the landscape.

Everything is drawn locally in the browser. No files are uploaded and no map or location data is used.

## Language

**Auto** follows your browser’s preferred languages and responds to changes. Choose English, 简体中文, 繁體中文, 日本語, 한국어 or Español to override it. An explicit Chinese script takes priority. Without a script, Hong Kong, Macao and Taiwan use Traditional Chinese. Unsupported languages fall back to English.

Only the manual language choice is saved in `ridgepostmark.language.v1`. Selecting **Auto** removes it. If storage is blocked, the choice works for this page session. Changing language preserves both versions.

## Run and test

Double-click `index.html` to run offline. No installation or server is required. With Node.js 22 or newer, run `npm test` for the offline drawing, project and language tests and `npm run build` to copy the static site to `dist/`.

For an optional browser check, run `node tests/browser/run.mjs "<Chrome or Chromium executable>"` with the path to an installed executable. The check uses a temporary headless profile inside the project. It tests reference actions, focus, language changes, PNG failure recovery and each panel against the corresponding single postcard.

Inspiration · [lttlin/lttlin](https://github.com/lttlin/lttlin). The implementation and sample data here are independent.

[Walkthrough](https://lttlin.github.io/tools/ridgepostmark/) · [MIT](LICENSE)
