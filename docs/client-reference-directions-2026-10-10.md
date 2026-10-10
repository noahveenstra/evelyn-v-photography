# Five client-reference directions — October 10, 2026

Five additional independent sites; the previous seven remain intact. These are reviewable design previews using Evelyn’s existing photographs, not a replacement for her active Pixieset website. New previews are private to the owner by default.

## Reading the client’s new references

All five supplied images were visually inspected. These are screenshot/moodboard observations, not live audits of the brands pictured. Text, photographs, wordmarks and artwork from the references are not reused as production assets.

| Supplied reference | Visible design evidence | Translation |
| --- | --- | --- |
| IMG_6002.jpeg | Tiffany Noel branding board: burgundy, olive, warm brown, ornamental frames, expressive serif and monograms | Heirloom: a curated gallery wall with original CSS gilt frames, one large central photograph, quieter side portraits and a burgundy surround |
| IMG_6003.JPG | A Note From Angela stationery board: ivory notes, dark red envelopes, personal script, scalloped borders, binder and postcard imagery | Love Letters: a stationery desk, photographic postcards and personal notes; selecting a category replaces the spread instead of adding a long homepage |
| IMG_6004.JPG | Shauna Maxwell photography mockup: garden photograph inside a burgundy frame, romantic oversized script and a quiet image-led continuation | Evergreen: a framed garden opening with expressive italic display lettering, then three restrained photographic diptychs |
| IMG_5859.JPG | Stay Wild Photo & Co page mockup: cream base, warm rust, olive, tall editorial type, layered prints and service color fields | Golden Hour: oversized masthead, a composed landscape of prints, and three large service chapters with different photographic arrangements |
| IMG_6017.jpeg | Luxury moodboard: green glass, gold reflections, coffee, warm sunlight, champagne, dark foliage and vintage transport; tightly grouped rounded photographs | Afterglow: deep green atmosphere, warm ivory type, a varied image mosaic with selective rounded edges, and a filtered editorial collection |

The new direction is warmer, richer and more tactile. Preserve that mood without putting all five references’ ornaments on every site. Each direction has one material premise. Reference colors are interpreted visually, not claimed to be sampled exact brand values.

## Five distinct architectures

| Direction | Source folder | Opening and browsing model | Primary palette |
| --- | --- | --- | --- |
| [Heirloom](https://evelyn-v-heirloom.jb6q4pj6vg.chatgpt.site) | `concepts/heirloom/` | Symmetrical gallery wall with unequal photo scale, gilt/oval frames, museum-style collection, curator introduction | Burgundy `#4a191d`, warm ivory `#ede4cc`, olive `#333d2b` |
| [Love Letters](https://evelyn-v-love-letters.jb6q4pj6vg.chatgpt.site) | `concepts/love-letters/` | Fixed desktop category rail beside one stationery spread; on phones the rail becomes a two-column selector. Rates open in native disclosure | Burgundy `#581b25`, stationery `#f1ead7` |
| [Evergreen](https://evelyn-v-evergreen.jb6q4pj6vg.chatgpt.site) | `concepts/evergreen/` | Large framed garden cover, then category-specific photo pairs; quiet botanical rhythm and arched photographer portrait | Burgundy `#4b1d2b`, ivory `#eeecd9`, sage `#d5d8bc` |
| [Golden Hour](https://evelyn-v-golden-hour.jb6q4pj6vg.chatgpt.site) | `concepts/golden-hour/` | Oversized opening typography with a landscape of layered prints; three substantial color-field service chapters | Cream `#f3f0db`, rust `#a96943`, green `#394c32` |
| [Afterglow](https://evelyn-v-afterglow.jb6q4pj6vg.chatgpt.site) | `concepts/afterglow/` | Title beside a five-image mosaic, followed by a staggered filterable collection; warm dark/light changes | Forest `#1d2822`, ivory `#e9dfc9`, brass `#b09872` |

Each folder owns its HTML, CSS, JavaScript and favicon. Shared event wiring handles ordinary menus and photo dialogs; it does not generate the composition. Sites do not depend on a theme toggle or palette swap. Photography opens in a native dialog; category controls, primary inquiry and client-gallery links work without a simulated submission form.

Local licensed fonts already in the project are used. Expressive Cormorant italics provide the personal lettering layer, Bodoni supports the sunlit print direction, and DM Sans keeps functional text readable. No unlicensed reference fonts or scripts are copied.

## Applying the previous decision guide

- **AJ-01:** one coherent vocabulary per entire experience: gallery wall, correspondence, garden frame, print collage or luxury photo wall.
- **AJ-02:** photo grouping has a clear hierarchy. Heirloom’s central frame and Golden Hour’s largest print dominate their secondary photographs; Evergreen has one opening field. Afterglow intentionally uses a mosaic to test the client’s luxury board.
- **AJ-03 / AJ-04:** wedding, couple and portrait work have direct category routes/labels and relevant imagery; rates remain easy to reach without a long process introduction.
- **AJ-05:** Reva’s existing comfort testimonial is retained once per site, alongside the photographer introduction.
- **AJ-06:** gilt frames are limited to Heirloom; postcard/stationery treatment belongs to Love Letters. No competitor ornament artwork is copied.
- **AJ-07 / AJ-08:** ordinary named links, real buttons, visible focus outlines, reduced-motion rules and direct Pixieset inquiry links. Native dialog and details semantics support familiar interactions.
- **AJ-09:** Evelyn’s existing photographs and public starting rates only. No invented service area, package coverage, delivery time, availability or film product.

## Content and asset boundaries

Core collections give weddings, couples and portraits two images each. The stationery site starts in Couples with Weddings and Portraits available from its selector. Decorative flower imagery is not substituted for core work. No reference photography is published.

Existing starting prices are weddings $750, couples $250 and portraits $200. Each site says to confirm current packages and availability when inquiring. This is a preview using the documented existing public rates, not new pricing policy. Biography copy is a concise proposal based on the project’s known photography/fashion history; the owner should review voice before a business-site launch.

The original Scrapbook and the previous six Editorial/Cinematic source files and deployments are not modified.

## Validation completed and limits

- All five deployments returned `succeeded` with the URLs above.
- The complete twelve-site `npm run build` passed using the existing seven source implementations fetched at the current main commit.
- JavaScript syntax checks passed for all five independent scripts.
- Every local HTML asset and CSS font reference resolves; IDs are unique; internal anchors exist; portfolio images have descriptions and enlargement buttons have accessible names.
- DOM interaction checks exercised image opening/closing, mobile menu state and link closing, all four letter spreads, and all four Afterglow filters. Each category filter returns two images. Native dialog methods were represented in the DOM harness solely to check the site’s event wiring.
- Responsive CSS supplies mobile compositions and breakpoints, normal document scrolling, reduced motion and comfortable control sizes.

**Not verified:** browser rendering, screenshots, actual mobile crop/overflow behavior, measured contrast, browser-native focus trapping/Escape/focus return, network image timings and layout stability. The managed browser control capability was unavailable, so no preview server was started and no browser QA is claimed. These checks remain the next review step before replacing the active business website.
