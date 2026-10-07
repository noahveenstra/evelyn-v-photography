# Three website directions

Prepared October 7, 2026. These are complete private design previews, not a replacement of Evelyn's live Pixieset site.

| Direction | Preview | Main references | Visual approach |
| --- | --- | --- | --- |
| Editorial | https://evelyn-v-editorial.jb6q4pj6vg.chatgpt.site | Mara Sol, Stay Wild, Eloise Studio, Britt Leigh | Ivory and burgundy; Bodoni Moda with DM Sans; a split portrait hero, generous negative space, offset gallery columns, and understated rules. Calm, elegant, and fashion aware. |
| Cinematic | https://evelyn-v-cinematic.jb6q4pj6vg.chatgpt.site | Kineo.Iris, Verona, Britt Leigh | Charcoal and olive; Cormorant Garamond with DM Sans; an immersive photograph selector, dramatic display type, a large featured frame, a full-width photograph chapter, and expandable service rows. Intimate, atmospheric, and film inspired. |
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


## Scrapbook refinement — October 7, 2026

Noah chose Scrapbook as the strongest direction. The other designs felt overloaded because elements competed for attention and the photos did not lead enough. His clarified priorities are mostly photography with very few words in the opening viewport, and an equal mix of weddings, couples, and portraits.

The Scrapbook refinement keeps the cobalt/coral palette, tilted photo prints, and colorful arched service panels. It replaces the large text-led hero with three equally sized photo prints, moves the portfolio directly after the hero, shortens the introduction, places the longer biography in an expandable section, reduces the testimonial to one quote, and trims repeated service descriptions and decorative labels. On mobile, the opening prints scroll horizontally with equal card sizes. The six portfolio images include two from each category.

The same private preview URL is updated. The original design remains available in GitHub commit `fc86ab8de4f41f6ea6dd8e2e7a259da3fafec0da` and the previous saved Site version.
