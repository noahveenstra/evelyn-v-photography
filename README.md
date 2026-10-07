# Evelyn V Photography

Three complete, distinct website directions for Evelyn's photography business, based on the reference analyses in this repository and using her current photography.

## Explore the three directions

| Direction | Mood | Private preview |
| --- | --- | --- |
| Editorial | Quiet gallery wall; warm white, restrained type, and a vertical navigation rail | [Open Editorial](https://evelyn-v-editorial.jb6q4pj6vg.chatgpt.site) |
| Cinematic | Immersive photograph sequence; charcoal, small captions, and unhurried image-led pacing | [Open Cinematic](https://evelyn-v-cinematic.jb6q4pj6vg.chatgpt.site) |
| Scrapbook | Joyful, expressive, personal; cobalt, coral, photo-print collages, and bold playful type | [Open Scrapbook](https://evelyn-v-scrapbook.jb6q4pj6vg.chatgpt.site) |

These are independent design previews. Scrapbook is the preferred direction and its original design remains unchanged. Editorial and Cinematic have been rebuilt to put photography first. Evelyn's existing [Pixieset website](https://evelynvphotography.mypixieset.com/) remains live. Each direction has its own layout, page sequence, typography, palette, gallery composition, and service presentation.

All three contain a portfolio with working filters and a photo viewer, an introduction to Evelyn, service starting prices, client testimonial excerpts, and links to the current Pixieset inquiry and client-area workflows. Final copy, prices, service area, and photo selection remain subject to Evelyn's review.

## Files

| Path | Purpose |
| --- | --- |
| concepts/editorial/ | Editorial website source |
| concepts/cinematic/ | Cinematic website source |
| concepts/scrapbook/ | Scrapbook website source |
| shared/site.js | Accessible navigation, filtering, photo viewer, hero selector |
| public/images/ | Optimized real photography and source manifest |
| public/fonts/ | Local fonts, stylesheet, and licenses |
| scripts/build.mjs | Builds three independent static output folders |
| docs/design-directions.md | Design rationale, reference mapping, preview links, and validation |
| docs/audits/ | Separate review of every supplied reference and the current site |
| docs/visual-audit.md | Combined reference analysis and synthesis |
| docs/project-brief.md | Outstanding business and public-launch decisions |

## Local preview

There are no runtime dependencies or installation step. Use Node.js for the build and Python 3 for a local static server.

```sh
npm run build
npm run preview
```

Then open `http://localhost:8000/dist/editorial/`, `/dist/cinematic/`, or `/dist/scrapbook/`. The source versions also work at `/concepts/editorial/`, `/concepts/cinematic/`, and `/concepts/scrapbook/` when served from the repository root.

Each `dist/<direction>/` folder can be hosted independently. The current previews use private Sites hosting; no public domain or final hosting arrangement has been selected.

## Review before public launch

Use [the project brief](docs/project-brief.md) to confirm business details and use [the design notes](docs/design-directions.md) to compare directions. A real desktop/mobile browser review remains necessary before replacing the existing public website.
