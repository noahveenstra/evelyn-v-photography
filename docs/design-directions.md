# Three website directions

Prepared October 7, 2026. These are complete private design previews, not a replacement of Evelyn's live Pixieset site.

| Direction | Preview | Main references | Visual approach |
| --- | --- | --- | --- |
| Editorial | https://evelyn-v-editorial.jb6q4pj6vg.chatgpt.site | Mara Sol, Stay Wild, Eloise Studio, Britt Leigh | Warm white and charcoal; Bodoni Moda with DM Sans; restrained vertical navigation, a gallery-first opening, equally sized photo columns, and understated typography. Quiet, personal, and gallery inspired. |
| Cinematic | https://evelyn-v-cinematic.jb6q4pj6vg.chatgpt.site | Kineo.Iris, Verona, Britt Leigh | Near-black and charcoal; Cormorant Garamond with DM Sans; a photograph-led full-screen sequence with minimal captions, a spacious two-column image collection, and compact service rows. Intimate, atmospheric, and film inspired. |
| Scrapbook | https://evelyn-v-scrapbook.jb6q4pj6vg.chatgpt.site | J Calls, Morgan Moomins, Stories from the Heart, Stay Wild | Cobalt, pale yellow, coral, and pink; Space Grotesk with Fraunces; tilted photo prints, handwritten-feeling captions, warm direct copy, and colorful arched service panels. Personal, playful, and joyful. |

Each direction has a different hierarchy, section sequence, image composition, color system, typography, and service presentation. They are independent single-page websites, not a single template with three color themes.

## Shared content and interactions

- Evelyn's real photographs, retrieved from her current website on October 7, 2026. Source URLs and original dimensions are recorded in `public/images/source-manifest.json`.
- Responsive navigation, portfolio filters, a keyboard-accessible photo viewer, reduced-motion support, descriptive alt text, and a skip link.
- An introduction based on Evelyn's current biography, keeping her photography/fashion background and faith perspective.
- Current service categories and starting prices: weddings $750, engagement/couples $250, lifestyle/editorial portraits $200.
- Real excerpts from current client testimonials.
- Inquiry and client-area links continue to use the live Pixieset workflows. No new form backend is implied.

## Content decisions

The user authorized three directions using the current photos. These previews use images already publicly shown on Evelyn's existing site. New headlines and marketing wording are proposed copy. Pricing, package details, final image selection, service area, and copy still need Evelyn's review before replacing her public website.

No service area, availability claim, delivery promise, wedding coverage duration, or additional package inclusion has been invented. Public launch remains a separate decision from these private previews.

## Validation

JavaScript syntax, image/font references, local anchors, unique IDs, alt text, build output, and all three private deployments were checked. Display-font measurements identified and corrected tablet-width heading overflow. Browser rendering and interaction QA were unavailable in this execution environment; a real desktop/mobile browser pass remains necessary before a public launch.

## Editing

`concepts/<direction>/index.html`, `style.css`, and `favicon.svg` hold the visual direction. `shared/site.js` holds navigation, filtering, lightbox behavior, and the cinematic hero selector. Shared photos and fonts live under `public/`. Run `npm run build` to produce three independently deployable folders under `dist/`.


## Direction update — October 7, 2026

Noah strongly prefers the original Scrapbook design and explicitly asked to keep it unchanged. Scrapbook's source was restored and its live page was never replaced by the attempted refinement. The initial three-design implementation is preserved in commit `fc86ab8de4f41f6ea6dd8e2e7a259da3fafec0da`.

The other two were dramatically rebuilt around his clarified priorities: mostly photography and very few words in the first viewport, fewer competing visual elements, and an equal mix of weddings, couples, and portraits. Editorial now opens directly on a quiet gallery wall with a restrained vertical navigation rail and three photo columns. Cinematic now opens as an immersive photographic sequence with minimal captions and equal category controls, followed by a spacious two-column image collection. Both portfolios have two photographs per category, concise introductions with expandable biographies, compact service rows, existing inquiry/client links, and shorter supporting sections.

Scrapbook's design, copy, and layout remain the original version. Only Editorial and Cinematic receive new live versions.
