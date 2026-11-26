# Twelve website directions

## Current direction — November 26, 2026

This file documents earlier site explorations. The current brief is a new editorial layout where authenticity is the central test: it should feel personal, well-loved, intentionally used, and lived-in. The homepage is one continuous scroll with layered copy, photos, and small details; deeper pages cover About, packages, methodology, and other confirmed content. Magazine-like typography, grain and worn/vintage cues, handwritten details, and playful copy support the direction. Initial motion is limited to quiet transitions and hover states. The original Scrapbook is no longer the base. Anika B Photography's homepage is the layout reference. See [the current visual-direction brief](visual-direction-2026-11-26.md). The explorations below remain useful context, not an approved implementation.

Updated October 7, 2026, after Noah rejected the six variations as the same site with different colors and fonts. The correction is architectural: six ways to experience the photographs, rather than six versions of a hero/gallery/about/pricing homepage. The original Scrapbook remains unchanged.

## Five additional client-reference directions — October 10

See [the latest direction record](client-reference-directions-2026-10-10.md) for Heirloom, Love Letters, Evergreen, Golden Hour and Afterglow. These add five independent sites using the client’s new supplied references. The earlier seven and their publications remain intact. Browser QA limitations for the new work are recorded separately; the checks below describe the earlier round.

## Current reference priority

Anna Jane Media is a major reference at Noah's explicit request. Read the [whole-site audit](audits/11-anna-jane-media.md) and [design decision guide](anna-jane-design-guidance.md) before future visual or UX changes. Apply its coherent photographic presentation, personal warmth, and composed service/inquiry experience within the six architectures below. Keep photography dominant, reduce visible prose, preserve equal service representation, and leave Scrapbook unchanged. This documentation update does not implement or republish changes to the sites.

## Six different structures

| Category / name | Source folder | Visitor experience | Where supporting details live |
| --- | --- | --- | --- |
| Editorial / The Magazine | `editorial` | A masthead and single cover photograph lead to separate wedding, couple and portrait gallery pages. Six real pages, with asymmetric gallery compositions. | Separate Evelyn and Sessions pages. |
| Editorial / Folio | `editorial-album` | A complete photographic book. Page through three paired spreads with tabs, Previous/Next and a page count. No long homepage. | The fourth spread is the book's backmatter. |
| Editorial / The Archive | `editorial-art-journal` | Arrive directly inside a six-photo index. Filter the collection and open individual photographs. No hero, introductory essay or section sequence. | An About & sessions dialog. |
| Cinematic / The Story | `cinematic` | A full-bleed opening leads to viewport-sized photographic chapters. Each category has a two-image composition and its own short caption/inquiry route. | A final personal chapter reached from the Evelyn navigation link. |
| Cinematic / The Journey | `cinematic-analog` | Move sideways through large photographic panels with chapter jumps and Previous/Next. The next panel peeks into view. On phones the journey becomes a vertical sequence. | The fourth, personal panel. Starting rates belong to each photographic panel. |
| Cinematic / The Theatre | `cinematic-blue-hour` | One photograph on a dark stage, with manual Next/Previous and category controls. There is no stack of homepage sections. Images retain their full composition. | The photographer & sessions dialog. |

The three Editorial designs share restraint and a print sensibility: publication, book and collection. The three Cinematic designs share intimate photography and deliberate pacing: vertical story, lateral journey and single-screen theatre. Their dominant layouts, navigation models, page counts, scroll directions and placement of information differ. Color and type support these choices.

Existing site URLs and source-folder names are retained; see the [README](../README.md). Scrapbook is the seventh site and is neither edited nor republished.

## Research basis

The [market report](market-research-2026-10-07.md) retains the ten first-party photographer comparisons, additional experience/pricing pages and mobile observations. Its implementation matrix now describes these six architectures.

Original repository references remain under [audits](audits/): Mara Sol's spacing, Stories from the Heart's designed spreads, J Calls' confident personality, Stay Wild's authored image groupings, Verona's atmospheric framing, Kineo.Iris's photographic stage and service routes, and Britt Leigh's human connection. These are composition and audience lessons, not copied websites. Screenshot-only and template references remain identified.

## Content discipline

- Evelyn's existing photographs, with original URLs in `public/images/source-manifest.json`.
- Two wedding, two couple and two portrait photographs in each core collection; equally visible category routes.
- Few opening words. Biography, testimonial and service details sit on separate pages, backmatter, later chapters or optional dialogs.
- Reva's real comfort testimonial appears once per design. No fabricated testimonials, awards or experience claims.
- Existing starting prices: weddings $750, couples/engagement $250, lifestyle/editorial portraits $200.
- Real Pixieset inquiry and client-gallery links, without a simulated submission form.
- No invented service area, package duration, delivery promise, image quantity, availability or film/video offering.

New headlines are proposed copy. These Sites are design previews; Evelyn's current Pixieset business website remains in place.

## Build and validation

Every redesigned concept has its own `site.js`; the build preserves it. Scrapbook continues to use the original `shared/site.js`, which is not modified. The Magazine's additional HTML pages are all processed and checked. Each redesigned page loads its fonts from a self-contained `assets/fonts/` path, avoiding the old stylesheet import outside the deployed directory.

The build checks JavaScript syntax, image/font references, unique IDs, anchors and links between local pages. Desktop and phone screenshots were rendered and inspected. Browser checks at **320, 390, 768, 1024 and 1440 pixels** found no unintended page-level horizontal overflow; The Journey's desktop scrolling is confined to its photographic container.

Interaction checks exercised the Magazine's separate pages and mobile menu; Folio's spreads and backmatter; Archive and Story category controls; Journey chapter jumps and Previous/Next; Theatre manual sequencing and category pools; and image dialogs with Next and Escape. All image resources loaded with no JavaScript or failed-resource errors. Short desktop windows allow vertical scrolling instead of clipping the Journey/Theatre controls. The Theatre's mobile heading preserves word spacing and its controls fit beneath the photograph.

This is a bounded visual and interaction review, not a complete accessibility audit. Existing site audiences are retained. Original Scrapbook source blobs and its publication remain intact.

## History

Original three-design implementation: `fc86ab8de4f41f6ea6dd8e2e7a259da3fafec0da`. Scrapbook restoration: `2c13287fc65c76fdbc5371f89e588ea50e6ba62f`. Rejected Editorial/Cinematic revision: `b2db98575c119326ceea67a6b9b30ae57e013833`. The rejected six-variation round is preserved in commit `6f3bc716155431d375bd3337be7edc345ad981f1`. Git history retains the earlier designs.

