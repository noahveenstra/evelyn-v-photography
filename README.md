# Evelyn V Photography

Seven distinct photography websites: three Editorial, three Cinematic and the original Scrapbook, using Evelyn's actual photographs.

## Explore the seven sites

| Category | Concept | Mood | Site |
| --- | --- | --- | --- |
| Editorial | The Magazine | Fashion masthead and asymmetric spreads | [Open](https://evelyn-v-editorial.jb6q4pj6vg.chatgpt.site) |
| Editorial | The Album | Blue surround, linen pages and quiet photo pairings | [Open](https://evelyn-v-editorial-album.jb6q4pj6vg.chatgpt.site) |
| Editorial | Art Journal | Graphic typography, vermilion and a fashion cover | [Open](https://evelyn-v-editorial-art-journal.jb6q4pj6vg.chatgpt.site) |
| Cinematic | Woodland | Forest frames, intimate light and oxblood chapters | [Open](https://evelyn-v-cinematic.jb6q4pj6vg.chatgpt.site) |
| Cinematic | Golden Reel | Warm brown, ochre contact sheets and copper pauses | [Open](https://evelyn-v-cinematic-analog.jb6q4pj6vg.chatgpt.site) |
| Cinematic | Blue Hour | Ink-blue stage, manual scenes and a horizontal photo sequence | [Open](https://evelyn-v-cinematic-blue-hour.jb6q4pj6vg.chatgpt.site) |
| Scrapbook | Original | Cobalt, coral, joyful photo prints and playful personality | [Open](https://evelyn-v-scrapbook.jb6q4pj6vg.chatgpt.site) |

Scrapbook's original design and publication are preserved. The two existing Editorial/Cinematic sites were rebuilt and four additional sites were created. Evelyn's current [Pixieset website](https://evelynvphotography.mypixieset.com/) remains her existing business website.

The six new designs prioritize photography, very few opening words and an equal mix of weddings, couples and portraits. Each has working portfolio filters and a keyboard-accessible photo viewer, brief biography copy, a real client quote, current service starting prices, and links to Evelyn's existing inquiry and client-gallery workflows.

## Research and rationale

- [Deep market research](docs/market-research-2026-10-07.md): ten first-party photographer sites, eight additional pricing/experience pages, desktop opening inspection and three mobile comparisons.
- [Research source manifest](docs/market-research-sources.json).
- [Design directions and validation](docs/design-directions.md).
- [Original reference audits](docs/audits/) and [combined analysis](docs/visual-audit.md).
- [Project brief](docs/project-brief.md): business details to confirm with Evelyn before replacing her current website.

## Source and build

Each `concepts/<name>/` contains an independent `index.html`, `style.css` and `favicon.svg`. Names: `editorial`, `editorial-album`, `editorial-art-journal`, `cinematic`, `cinematic-analog`, `cinematic-blue-hour` and `scrapbook`.

`shared/site.js` provides navigation, filters, photo viewing and manual scene selection. It was not modified for this expansion. `public/images/` holds Evelyn's photos and original Pixieset source manifest. `public/fonts/` holds local fonts and licenses.

No runtime dependencies or installation step. Build with Node.js and preview with Python 3:

```sh
npm run build
npm run preview
```

Open `http://localhost:8000/dist/<name>/`. Each `dist/<name>/` can be hosted independently. Build output checks JavaScript syntax, assets, IDs and anchors.

The six edited/new designs were rendered and inspected on desktop and mobile, checked at 320, 390, 768, 1024 and 1440 pixels, and exercised for menus, filters, photo viewing and scene selection. These are design previews; Evelyn should confirm prices, final copy and photography choices before replacing her current website.
