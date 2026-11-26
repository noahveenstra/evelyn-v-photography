# Evelyn V Photography

Twelve photography website directions using Evelyn’s actual photographs: the original seven plus five additional client-reference designs.

## Current design direction — November 26, 2026

The current brief is a new editorial layout; the original Scrapbook is no longer the base. Authenticity is the central test: the site should feel personal, well-loved, intentionally used, and lived-in. The homepage should be one continuous scroll, layering copy, photos, and small details; deeper pages can cover About, packages, methodology, and confirmed content. Use magazine-like typography, grain and worn/vintage cues, handwritten elements, and playful copy. Start with quiet transitions and hover states; decide prominent animation moments later. Keep added grain and wear on paper/backgrounds; do not add a texture effect to photos unless Evelyn specifically requests it. [Anika B Photography](https://anikabphotography.com/) is the layout reference, especially its homepage layering. Keep photography prominent and wedding, couple, and portrait work easy to find. See [the current visual-direction brief](docs/visual-direction-2026-11-26.md) and the new [CMS and backend scope](docs/cms-scope-2026-11-26.md), which covers photo organization and in-context copy editing. The concepts below are prior explorations, not the selected foundation.

## Five new client-reference sites — October 10

| Site | Design direction |
| --- | --- |
| [Heirloom](https://evelyn-v-heirloom.jb6q4pj6vg.chatgpt.site) | Burgundy portrait gallery, gilt frames, a curated museum collection |
| [Love Letters](https://evelyn-v-love-letters.jb6q4pj6vg.chatgpt.site) | Personal stationery desk, selectable photographic letters |
| [Evergreen](https://evelyn-v-evergreen.jb6q4pj6vg.chatgpt.site) | Romantic framed garden imagery and photographic diptychs |
| [Golden Hour](https://evelyn-v-golden-hour.jb6q4pj6vg.chatgpt.site) | Sunlit print collage, oversized type and colorful service chapters |
| [Afterglow](https://evelyn-v-afterglow.jb6q4pj6vg.chatgpt.site) | Deep green luxury mosaic and a staggered photographic collection |

These five are published private owner previews. Read the [client-reference analysis, architecture comparison and validation limits](docs/client-reference-directions-2026-10-10.md). The previous seven remain unchanged.

## Explore the previous seven sites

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

**Current layout reference:** [Anika B Photography](https://anikabphotography.com/). Confirm which page arrangements Evelyn likes before selecting a structure. Earlier supporting research on Anna Jane Media remains available in the [full-site audit and competitive analysis](docs/audits/11-anna-jane-media.md) and [design guide](docs/anna-jane-design-guidance.md).


- [Deep market research](docs/market-research-2026-10-07.md): ten first-party photographer sites, eight additional pricing/experience pages, desktop opening inspection and three mobile comparisons.
- [Research source manifest](docs/market-research-sources.json).
- [Design architectures and validation](docs/design-directions.md).
- [Original reference audits](docs/audits/) and [combined analysis](docs/visual-audit.md).
- [Project brief](docs/project-brief.md): business details to confirm before replacing Evelyn's current website.

## Source and build

Each `concepts/<name>/` is independent. The six redesigned concepts contain their own `index.html`, `style.css`, `site.js` and `favicon.svg`; `editorial` also contains five other HTML pages. Additional folders: `heirloom`, `love-letters`, `evergreen`, `golden-hour` and `afterglow`. Original names: `editorial`, `editorial-album`, `editorial-art-journal`, `cinematic`, `cinematic-analog`, `cinematic-blue-hour` and `scrapbook`.

Scrapbook's original `shared/site.js` is preserved. `public/images/` holds Evelyn's photographs and source manifest. `public/fonts/` holds local fonts and licenses. The six redesigned sites do not load assets or fonts from outside their deployed folder.

No runtime dependencies or installation step. Build with Node.js and preview with Python 3:

```sh
npm run build
npm run preview
```

Open `http://localhost:8000/dist/<name>/`. Each `dist/<name>/` can be hosted independently. The build processes every HTML page, preserves per-concept JavaScript, and checks syntax, assets, IDs, anchors and local page links.

The six redesigns were visually inspected on desktop and mobile, checked at 320, 390, 768, 1024 and 1440 pixels, and exercised for their individual navigation models and photo viewers. Existing sharing settings are retained.

