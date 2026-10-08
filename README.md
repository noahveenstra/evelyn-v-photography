# Evelyn V Photography

Seven photography websites using Evelyn's actual photographs: three Editorial, three Cinematic, and the original Scrapbook.

## Explore the seven sites

| Category | Site | How it works |
| --- | --- | --- |
| Editorial | [The Magazine](https://evelyn-v-editorial.jb6q4pj6vg.chatgpt.site) | A photographic cover and separate wedding, couple and portrait galleries. Six actual pages. |
| Editorial | [Folio](https://evelyn-v-editorial-album.jb6q4pj6vg.chatgpt.site) | A book you page through: three photographic spreads and a personal backmatter spread. |
| Editorial | [The Archive](https://evelyn-v-editorial-art-journal.jb6q4pj6vg.chatgpt.site) | A direct photographic index with category filters; supporting information opens on demand. |
| Cinematic | [The Story](https://evelyn-v-cinematic.jb6q4pj6vg.chatgpt.site) | Full-bleed, vertical photographic chapters with an intimate opening and final personal chapter. |
| Cinematic | [The Journey](https://evelyn-v-cinematic-analog.jb6q4pj6vg.chatgpt.site) | Sideways photographic panels on desktop, a vertical journey on phones. |
| Cinematic | [The Theatre](https://evelyn-v-cinematic-blue-hour.jb6q4pj6vg.chatgpt.site) | A single-screen photographic stage with manual sequencing and category selection. |
| Scrapbook | [Original Scrapbook](https://evelyn-v-scrapbook.jb6q4pj6vg.chatgpt.site) | The original joyful design with playful photo prints. Unchanged. |

The six Editorial/Cinematic sites were rebuilt with different architectures after the earlier variations were rejected as too similar. Scrapbook's original source and publication are preserved. Evelyn's [current Pixieset website](https://evelynvphotography.mypixieset.com/) remains her existing business website.

The six designs prioritize photographs, few opening words, and an equal wedding/couple/portrait collection. Biography, Reva's actual client quote, current starting rates, and real inquiry/client-gallery links remain available in places appropriate to each design.

## Research and rationale

**Current major reference:** Anna Jane Media. Read the [full-site audit and competitive analysis](docs/audits/11-anna-jane-media.md) and [design decision guide](docs/anna-jane-design-guidance.md) before future design work. The guide connects the reference to the photo-first, equal-category brief and the six distinct architectures.


- [Deep market research](docs/market-research-2026-10-07.md): ten first-party photographer sites, eight additional pricing/experience pages, desktop opening inspection and three mobile comparisons.
- [Research source manifest](docs/market-research-sources.json).
- [Design architectures and validation](docs/design-directions.md).
- [Original reference audits](docs/audits/) and [combined analysis](docs/visual-audit.md).
- [Project brief](docs/project-brief.md): business details to confirm before replacing Evelyn's current website.

## Source and build

Each `concepts/<name>/` is independent. The six redesigned concepts contain their own `index.html`, `style.css`, `site.js` and `favicon.svg`; `editorial` also contains five other HTML pages. Names: `editorial`, `editorial-album`, `editorial-art-journal`, `cinematic`, `cinematic-analog`, `cinematic-blue-hour` and `scrapbook`.

Scrapbook's original `shared/site.js` is preserved. `public/images/` holds Evelyn's photographs and source manifest. `public/fonts/` holds local fonts and licenses. The six redesigned sites do not load assets or fonts from outside their deployed folder.

No runtime dependencies or installation step. Build with Node.js and preview with Python 3:

```sh
npm run build
npm run preview
```

Open `http://localhost:8000/dist/<name>/`. Each `dist/<name>/` can be hosted independently. The build processes every HTML page, preserves per-concept JavaScript, and checks syntax, assets, IDs, anchors and local page links.

The six redesigns were visually inspected on desktop and mobile, checked at 320, 390, 768, 1024 and 1440 pixels, and exercised for their individual navigation models and photo viewers. Existing sharing settings are retained.

