# Design decision guide — Anna Jane Media reference

> **Direction update — November 26, 2026:** This guide records earlier reference analysis and remains supporting research. The current site direction is a new editorial layout with magazine-like layouts and typography, playful micro-animations, copy, and handwritten elements. The original Scrapbook is no longer the base. See [the current visual-direction brief](visual-direction-2026-11-26.md); it takes precedence where this older guide conflicts.

**Adopted:** October 7, 2026, at Noah's explicit request.  
**Evidence:** [Whole-site audit and competitive analysis](audits/11-anna-jane-media.md).  
**Scope:** Future design decisions for Evelyn V Photography. No website code or publication changes are made by this research update.

## 1. Priority and preserved decisions

Anna Jane Media is now a major visual and experience reference. It should influence composition, image selection, visual coherence, personal warmth, service presentation, and the relationship between the portfolio and inquiry experience.

Apply it alongside the user's established direction:

- Preserve the approved original Scrapbook.
- Let photography carry the first screen, with very few words.
- Give weddings, couples, and portraits equal visibility in the core collection.
- Keep practical and biographical information available without displaying everything at once.
- Maintain six distinct Editorial/Cinematic architectures. Different colors and fonts alone do not create different sites.

The user's latest instructions take precedence. Earlier research remains useful, but generic suggestions for long homepages, repeated explanatory panels, or dense process sequences should not override these decisions.

## 2. Decision record

| ID | Decision | Evidence / reason | Status |
| --- | --- | --- | --- |
| AJ-01 | Build one coherent visual vocabulary across work, services, biography, and inquiry | Anna's book/material theme consistently reaches every main page | Adopted design principle |
| AJ-02 | Keep one dominant photograph or pairing per opening/spread | Strong reference openings and Noah's photo-first request | Adopted design principle |
| AJ-03 | Present services with relevant imagery and practical facts together | Offerings feels like a photographic collection while exposing investment | Adopted design principle |
| AJ-04 | Put service/work access before lengthy process detail | Anna's process delays the first service; Noah rejects information overhead | Adopted hierarchy principle |
| AJ-05 | Base reassurance on Evelyn's real comfort/posing reviews | Evelyn's live pricing page supplies relevant client evidence | Adopted content principle |
| AJ-06 | Use paper/script/ornament selectively and differently by architecture | Reference cohesion is useful; copied motifs would flatten the concepts | Design exploration, no final palette/assets chosen |
| AJ-07 | Improve functional readability and form semantics | Small source labels, unusual heading use, and positive form tabindex are risk flags | Implementation requirement for new work |
| AJ-08 | Keep inquiry direct and concise | Ten competitor fields introduce avoidable effort for this brief | Adopted UX principle; production field set needs owner confirmation |
| AJ-09 | Use only confirmed business facts and licensed original assets | Competitive price and service scope differ | Existing project rule, reaffirmed |

## 3. Composition and content targets

The following are proposed review targets for Evelyn, **not measurements copied from Anna's site**. A design may depart from a target when its architecture and usability justify the choice; record the reason.

| Element | Starting target | Review test |
| --- | --- | --- |
| First screen | One primary photographic composition; one concise statement of roughly 6–12 words when a statement is needed | At 1440 × 1000 and 390 × 844, the eye reaches the photo before supporting copy |
| Category access | All three core categories receive equally clear routes and representation in the initial collection | A visitor can find the desired work without reading an essay |
| Visual emphasis | One dominant image/group per spread; secondary notes remain visibly subordinate | Blur or shrink the screenshot: a focal point and reading order remain apparent |
| Visible service copy | One short paragraph, ideally 35–60 words, then essential facts | Price, unit/scope, and next step are easy to scan |
| Practical detail | Confirmed starting price plus meaningful inclusions; further detail on demand or a dedicated page | A number is not mistaken for a full-day or fully inclusive promise |
| Process | Three brief stages in the initial view, or a separate expandable/dedicated treatment | Visitors can reach packages before a long explanation |
| Trust | One real testimonial near a decision point | Attribution and wording remain faithful; no invented experience claims |
| About | Compact initial bio, roughly 60–100 words, with optional additional story | The person is memorable without interrupting work browsing |
| Primary inquiry | Plainly named Inquire/Contact route in stable navigation and near relevant work/services | The visitor can identify the action without decoding the theme |
| Body type | Start at 16–18 CSS px on mobile with comfortable line-height | Readable at normal zoom with the selected actual font |
| Utility labels | Start around 12–14 CSS px; do not make tiny labels the only source of practical information | Prices, category names, and controls remain readable |
| Control area | Aim for a 44 px comfortable touch area | The hit area is usable even when its visible styling is subtle |

An Archive can arrive directly at the collection. A Theatre can use a single stage. A book can begin with a spread. These targets do not require adding a conventional hero or a long homepage to those designs.

### Photography direction

Use Evelyn's own approved photographs. Pair a moment of connection with a contrasting wider scene or portrait when useful. Mix intimate gestures, expressive portraits, details, and context; avoid a row of interchangeable medium-distance couple photos. Equal category priority concerns route clarity and collection representation, not making every photograph identical in size.

Match crops to the image. Protect faces and important gestures on phones. Place overlays only where the composition offers safe contrast. Keep genuine image color and character; Anna's warm grade is not a filter specification for Evelyn.

### Visual language

For editorial work, explore quiet paper, ink, a masthead, restrained captions, and deliberately designed spreads. For cinematic work, explore photographic light, generous image scale, deliberate scene transitions, quiet subtitles, and occasional warm framing. Materials can connect the family of designs while each architecture uses them differently.

Choose at most one recurring ornamental idea for an initial proposal, and make it original. Keep textures faint. Use script for optional notes, not paragraphs, prices, field labels, or the only navigation label. Choose and license fonts deliberately; Anna's font names are research evidence, not project dependencies.

## 4. Translation into the six architectures

| Concept | Principle to take from Anna | Distinct application | Avoid |
| --- | --- | --- | --- |
| Editorial / The Magazine | A coherent authored publication | Strong cover image; masthead/captions; services as designed spreads on the existing Sessions page | Copying the entire long homepage or adding ornaments to every gap |
| Editorial / Folio | The value of a personal book-like object | Paired photo spreads; subtle paper/edge treatment; concise service backmatter | Reproducing Anna's literal process-book artwork or putting long essays into page turns |
| Editorial / The Archive | Curated story covers and compact contextual labels | Direct collection; category and project labels; warm, quiet index; clear information access | Adding a new full-screen hero that delays the archive |
| Cinematic / The Story | Intimacy through image choice and pacing | Vertical scenes with light, scale, a short caption, and a relevant inquiry route | Making every scene a block of serif philosophy text |
| Cinematic / The Journey | A feeling of continuity across a collection | Lateral desktop image panels with clear chapter controls; deliberate vertical mobile reflow | Importing a five-stage process before the photographic journey |
| Cinematic / The Theatre | A single image can establish atmosphere | One photograph at a time; readable manual controls; calm warm/dark surround; concise optional context | Decorating the stage so heavily that the photograph loses focus |

This is a design brief for future iteration, not a claim that these changes have already been implemented. Preserve the distinct page counts, navigation models, and scrolling behavior documented in [design-directions.md](design-directions.md).

## 5. Service and inquiry decisions

Evelyn's public starting points were refreshed in the audit: weddings $750, couples $250, portraits $200. Her live portrait page also lists three tiers with duration, outfits, locations, and image counts. Those facts can inform a reviewable proposal, but Evelyn should confirm the current policy before launch. Couple-tier inclusions and wedding coverage are not established by their price labels alone.

Do not add maternity, film, Super 8, mentorships, travel discounts, fast previews, guaranteed turnaround, or other competitor services unless Evelyn confirms them. Service area and faith language remain open owner decisions. Fashion interest and client comfort are supported starting points for positioning.

A proposed concise inquiry asks for name, email, service, optional date/location, and a message. Optional budget/referral fields belong only if they help her process. Use visible labels associated with inputs, native appropriate input types, ordinary DOM tab order, clear error messages, and an honest confirmation. Keep the current real Pixieset contact/client-area paths until a working production replacement is authorized and verified.

Themed presentation may surround the form; it must not make filling it out harder. Do not require visitors to justify choosing Evelyn, and do not invent a response-time promise.

## 6. Review gate for future changes

Before accepting a new design or a substantial revision:

1. Name the relevant AJ decision IDs and show where the reference principle appears.
2. Review screenshots with actual Evelyn imagery at desktop and phone sizes. Explain image selection, crop, hierarchy, and whitespace.
3. Demonstrate all three work categories, one relevant service presentation, and the route to inquiry.
4. Keep the core architecture distinguishable from the other concepts without depending on color or font choice.
5. Check normal reading order, menu and dialog keyboard behavior, Escape/focus return, image descriptions, heading structure, zoom/reflow, and readable contrast for the changed features.
6. Verify changed routes and controls; test at 320, 390, 768, 1024, and 1440 px for clipping and overflow when layout changes warrant it.
7. Measure actual image loading and layout stability when assets/loading behavior changes. Prefer a static image to unnecessary video work.
8. Record what was checked, what remains unverified, and any justified departure from this guide. Do not carry forward unsupported claims from an earlier review.

For a documentation-only change, verify sources, Markdown links, and repository integrity; do not run website tests or republish unchanged sites.

### Success criteria

The design feels personal and authored; photography dominates; services are easy to recognize; practical decisions are clear; inquiry feels welcoming and simple; mobile preserves the intended composition; and the six concepts remain structurally distinct. This is the standard for applying the reference moving forward.
