# RidgePostmark

[简体中文](README.zh-CN.md)  ·  [Mail two versions of the same place ↗](https://lttlin.github.io/RidgePostmark/)

Write a name in the mountains. Change a letter and the sun moves.

![Seeded mountain postcards](docs/preview.png)

## Mail two versions of the same place

1. Enter North Cascades and choose Apricot.
2. Pin this view. Change the capital C to a lowercase c.
3. Compare the sun and skyline. Save the version you prefer.

## Make a triptych

Keep the text and ridge count fixed. Save one card under each of the three lights.

Each fold in the skyline comes from subdividing one long segment. The letters choose the initial sequence of offsets.

### Is this a real map?

The letters seed a drawing algorithm. No coordinates or location information are used. The pin lasts until you leave the page. Save both images to keep them.

## Run and test

Open \`index.html\` directly in a browser. With Node.js 22 or newer, run \`npm test\` for the core logic and \`npm run build\` for a static copy in \`dist/\`. No package installation is needed.

Inspiration · [lttlin/lttlin](https://github.com/lttlin/lttlin). The implementation and sample data here are independent.

[Walkthrough](https://lttlin.github.io/tools/ridgepostmark/) · [MIT](LICENSE)
