# Anna Jane Media — whole-site audit and competitive analysis

**Primary reference:** [annajanemedia.com/offerings](https://annajanemedia.com/offerings)  
**Reviewed:** October 7, 2026, America/Phoenix; captures obtained October 8 UTC.  
**Project:** Evelyn V Photography  
**Reference priority:** Major visual and experience reference, explicitly selected by Noah.  
**Implementation companion:** [Anna Jane design guidance](../anna-jane-design-guidance.md).

## 1. What this reference changes

Anna Jane Media gives this project a more specific direction: photography presented as something personal, authored, and worth keeping. Its appeal comes from a consistent visual world across the entire client journey. Large atmospheric images, antique-looking paper, book typography, restrained ornaments, and correspondence motifs reinforce one another. Services and inquiry feel like part of the portfolio rather than an unrelated business interface.

For Evelyn, adopt that coherence and sense of personal authorship. Keep the opening focused on photography, reduce visible prose, and preserve an equal wedding/couple/portrait mix. Noah has already rejected designs in which everything competes for attention and variations that only change colors and fonts. This reference does not reverse that feedback.

The existing Scrapbook is approved and remains unchanged. The six Editorial/Cinematic concepts should interpret the reference through their different architectures, rather than all becoming Anna Jane's long scrolling page.

### Most useful lessons

1. A strong lead photograph can carry almost the entire opening.
2. One material and visual vocabulary can connect navigation, galleries, services, testimonials, and inquiry.
3. A service section can be a composed photographic spread with clear practical information.
4. Personal details and client reassurance make an artful site feel approachable.
5. Variation in scale, crop, background, and arrangement creates rhythm without a different decorative system in every section.

### Where Evelyn should depart

Put relevant work and service choices ahead of a long process explanation. Use shorter copy and larger functional text. Make inquiry easier to find than a decorative menu alone. Keep the contact form shorter. Provide real category labels and shareable gallery routes. Do not transplant Anna's prices, film products, experience claims, travel schedule, or personal biography.

## 2. Evidence and scope

All eight URLs returned by the site map were retrieved live. Six main pages received full-page desktop captures at **1440 × 1000**. Home, Offerings, and Inquire also received full-page mobile captures at **390 × 844**; Links was captured on mobile. Coming Soon was reviewed through its page content and source. Offerings was additionally inspected through its raw HTML/CSS. Evelyn's Pricing and Contact pages were refreshed for the comparison.

| Route | Purpose | Review coverage | Captured page height |
| --- | --- | --- | --- |
| [Home](https://annajanemedia.com/) | Introduce style, person, services, and next steps | Desktop and mobile visuals, content, DOM | 6,819 px desktop; 7,570 px mobile |
| [About](https://annajanemedia.com/about) | Personal connection and values | Full desktop visual, content | 6,323 px desktop |
| [Offerings](https://annajanemedia.com/offerings) | Process, services, investment, travel | Desktop and mobile visuals, content, DOM, raw CSS | 8,023 px desktop; 10,173 px mobile |
| [Gallery](https://annajanemedia.com/gallery) | Six named story collections | Full desktop index visual, content, DOM | 4,526 px desktop |
| [Inquire](https://annajanemedia.com/inquire) | New-client form | Desktop and mobile visuals, fields, DOM | 3,081 px desktop; 3,071 px mobile |
| [Mentorships](https://annajanemedia.com/mentorships) | Education offer for photographers | Full desktop visual and content | 5,284 px desktop |
| [Links](https://annajanemedia.com/links) | Social-traffic landing page | Mobile visual and content | 859 px mobile |
| [Coming Soon](https://annajanemedia.com/coming-soon) | Holding page and email route | Content/source only | Not captured |

These heights describe these captures, not fixed measurements for every device. Responsive canvases and dynamic media can change the result. Desktop and mobile source variants also produce duplicate text in extraction; those duplicates are not evidence that visitors see repeated paragraphs.

**Boundaries:** Two live interaction attempts timed out. Menu activation, process hover/sticky behavior, testimonial advancement, opened gallery views, keyboard traversal, form validation, and successful submission remain unverified. No inquiry was submitted. No Lighthouse, field performance, analytics, conversion data, demographic data, or formal accessibility test was obtained. This is a whole public-site design/content audit with bounded technical inspection, not an exhaustive functional certification. The individual hidden gallery collections were identified but not opened and visually audited.

### Visual evidence

- [Desktop openings](evidence/anna-jane-media/desktop-openings.jpg)
- [Mobile openings](evidence/anna-jane-media/mobile-openings.jpg)
- [Offerings desktop overview](evidence/anna-jane-media/offerings-desktop-overview.jpg)
- [Offerings mobile overview](evidence/anna-jane-media/offerings-mobile-overview.jpg)
- [Process, inquiry, gallery index, and social landing details](evidence/anna-jane-media/detail-comparisons.jpg)
- [Sources, measurements, and limitations](evidence/anna-jane-media/sources.json)

![Desktop page openings](evidence/anna-jane-media/desktop-openings.jpg)

## 3. Positioning and audience

**Observed business:** Anna is based in Kalamazoo, Michigan and presents wedding, couple, maternity, portrait/lifestyle, travel, and photographer-mentorship services. Her imagery and language emphasize romance, nostalgia, personal storytelling, and artistic interpretation. The business also offers 35mm photography and Super 8 wedding-video add-ons.

**Audience inference:** The site appears designed for clients who want expressive, romantic photographs and a close relationship with the person making them. Film add-ons and publicly stated starting prices support an aspirational artistic position. The site does not establish actual client demographics, household income, booking volume, or conversion performance.

**Fit for Evelyn:** Weddings, couples, and portraits overlap directly. Personal warmth, faith as part of a biography, creative direction, and an editorial sensibility also connect to the existing research. Evelyn's own client reviews already support comfort and posing guidance. Her fashion interest can distinguish the work without borrowing Anna's fairytale narrative.

**Competitive classification:** Anna is a strong service/aesthetic comparable and an aspirational packaging reference. She is not a verified local competitor: Evelyn's present service area is still unconfirmed. Nor is she a like-for-like economic peer: package scope and business model differ.

## 4. Visual system audit

### Photography and hierarchy

The main openings share a large photographic field, centered brand mark near the top, a small context label, and a serif statement near the lower portion. The image supplies atmosphere before the page asks the visitor to read. Home uses a warm, backlit couple; Offerings uses blurred silhouettes and a broad blue-green sky; About uses a personal outdoor portrait. This is more deliberate than reusing one generic wedding image on every page.

The photographs favor warm light, rich shadows, green outdoor settings, affectionate gestures, soft focus, and a mix of intimate crops and wider scenes. Those choices help connect the printed-book styling to real people. The cooler Offerings opening shows that the system can accommodate a different image palette.

**Design judgment:** Photography is the strongest hierarchy cue. The type sits in support of a selected composition, rather than several equally prominent panels fighting for attention. Evelyn should select images with suitable empty space for text, or place text outside the image when no safe area exists. Do not recolor all of Evelyn's photographs to match Anna's amber treatment.

### Color and material

The following values were found in Offerings source CSS. They are reference evidence, not an approved Evelyn palette; paper textures alter their perceived appearance.

| Source value | Observed role | Useful lesson |
| --- | --- | --- |
| `#E3D9C2` | Pale paper and light foreground type | A warmer base can connect pages without stark white |
| `#D9C494` | Golden framing/background areas | Outer framing can feel like the edge of a printed object |
| `#DDD2B1` | Secondary paper tone | Subtle shifts can separate spreads quietly |
| `#301C05` | Dark brown typography | Dark ink gives warm surfaces a consistent reading color |
| `#2B2E05` | Deep olive process-book surface | One dark anchor can establish a memorable feature |
| `#8C5400` | Rust/ochre travel area | A purposeful contrasting spread can mark a change in topic |
| `#A68F3B` | Mustard-toned media/background area | Supporting color should relate to images rather than decorate arbitrarily |

Paper backgrounds, subtle edge shading, thin rules, ornate corner accents, envelope imagery, and book-like divisions repeatedly convey a tactile object. They feel coherent because they share the same premise.

**Design judgment:** Texture should be low contrast and subordinate to photos and text. Evelyn does not need every antique motif. One restrained material treatment and one original recurring mark are enough to test the direction. Avoid copying Anna's monogram, flourishes, envelope artwork, logos, or texture assets.

### Typography

Source inspection improves on the automated branding extraction, which misassigned some font roles.

| Treatment | Source font / rule | Interpretation |
| --- | --- | --- |
| Main display headings | `LagaroRoman`; default desktop 50 px, mobile 29 px; line-height 1.1 | A distinctive serif acts as the main editorial voice |
| Script accents/menu | `WerdetScriptLight`; default desktop 30 px, mobile 21 px | Personal handwriting is a secondary layer |
| Small uppercase labels | `OrganicHand`; default desktop 10 px, mobile 8 px | Utility text visually resembles printed captions |
| General paragraphs | Default desktop 16 px, mobile 12 px; default line-height 2.2 | Generous leading contrasts with small text |
| Wedding description | `LagaroRoman` override, line-height 1.8, left aligned | Important body copy also uses the serif |

These are **declared source rules**, not browser-computed sizes. Element overrides and Showit's mobile scaling affect the rendered result. For example, the wedding heading has a 30 px mobile override. Do not turn these values into Evelyn's exact type scale.

The interesting lesson is a clear relationship between display, note, label, and body text. The liability is very small functional typography, especially script navigation and package labels. For Evelyn, use a licensed expressive serif, a highly readable supporting family, and script only for a few short nonessential notes. Font licensing and availability must be checked before adopting any specific family.

### Spacing, composition, and rhythm

The captured desktop DOM uses 1,200 px content canvases inside a 1,440 px viewport; central canvas margins are therefore approximately 120 px. Hero photographs sit inside a narrow outer frame of roughly 22–24 px. The framed image, generous internal margins, and smaller typographic notes make the page resemble a cover or spread.

The site alternates framed full-screen imagery, asymmetric image/copy spreads, broad paper sections, a dark book-cover feature, a strong color section, correspondence-style testimonials, and a quieter closing invitation. Different content receives different compositions while retaining the same material vocabulary.

The wedding section places copy left and a portrait image right. Couples retains a substantial image on the right with a more centered text treatment. Portraits switches the image to the left. The gallery index uses six consistently framed covers in a three-column, two-row desktop arrangement. About uses oval portrait framing and looser personal collage arrangements.

**Design judgment:** Variation comes from scale and composition, not only alternating background colors. Evelyn should give one photo or pairing a dominant role per spread. More overlap and ornament are not automatically better; the approved Scrapbook already explores that energy.

## 5. Page-by-page audit

### Home — atmosphere, then personal relationship

The image-led opening leads into an origin/story section, a photographer introduction, service links, testimonials, gallery promotion, a closing inquiry invitation, and a repeated footer. The origin material and decorative literary excerpts support the book premise. A visitor can learn about the photographer and follow routes to the work or services.

**Works:** A coherent photographic first impression; personal warmth; service breadth; attributable client feedback; consistent closing action.

**Tradeoff:** The homepage is long. Biography and emotional framing precede much of the work browsing. Its hero statement takes several lines on mobile. A named inquiry action is not prominent in the captured first screen.

**For Evelyn:** Keep the strong image, shorten the opening statement, and reveal the equal service collection sooner. Put the longer biography on a separate page, later chapter, or optional information surface. Keep a plainly named inquiry route available.

### Offerings — the strongest reference for service presentation

**Observed sequence:** Photographic opening; book-like process cover and five stages; wedding spread; couple/maternity spread; portrait/lifestyle spread; travel section; testimonial; media band; closing invitation; footer.

The process takes the relationship from first contact through booking, planning, photography, and delivery. It connects the client's practical uncertainty to the site's chapter theme. The service spreads combine a photograph, starting price, description, and relevant details rather than presenting only a numerical price table.

Anna advertises weddings from **$5,000**, couple/maternity sessions from **$900**, and portrait/lifestyle sessions from **$900**. The latter two list **1.5 hours**, **100+ edited digital images**, and **one or two locations**. Wedding add-ons include a second photographer, engagement session option, and analog media. Her travel section describes booking around planned travel and lists locations without explicit dates in the retrieved content.

**Works:** Clear public starting prices; imagery relevant to each service; concrete inclusions for sessions; a recognizable process; variation between spreads; proof and a final next step.

**Tradeoffs:** The process appears before services. In the desktop DOM, the first service begins approximately 2,586 px down the page; on mobile it begins approximately 2,860 px down. That is over three 844 px mobile viewport heights before the service section starts. The whole mobile page is about twelve such viewport heights. Length is not inherently a defect, but it conflicts with Noah's request for less information overhead. The wedding spread describes philosophy and add-ons without the same explicit base coverage detail given for sessions. A dated travel calendar would be clearer than a list called upcoming travel without dates.

**For Evelyn:** Retain composed service spreads and plain practical details. Put the three services first, or make each directly reachable from category navigation. Reduce each visible service description to one short paragraph. Show the confirmed price, unit of purchase, relevant inclusions, and inquiry link together. Put process detail after the packages or on demand. Do not infer Evelyn's booking/delivery workflow from Anna's.

### Gallery — a collection of stories

The index presents six named photographic covers with numerical labels, small corner decoration, and a view action, followed by client feedback, imagery, and inquiry. Individual collections are implemented as additional gallery views in the page source; links use the same page with a hash rather than separate descriptive URLs.

**Works:** A limited, curated set of collections is approachable. Consistent covers make browsing predictable. Names support the sense of real people and complete stories.

**Tradeoffs:** Names alone do not identify a category. A full-height introductory hero delays the index. Hidden gallery-view markup is not proof of a functional, keyboard-accessible viewer. Sharing/back-button behavior was not verified.

**For Evelyn:** Add ordinary wedding/couple/portrait labels beside names. Use shareable URLs or stable stateful routes. A visitor entering a gallery should still have a visible next step. Keep project names secondary to category recognition.

### About — personal identity as part of the product

The page uses a personal photographic opening, an oval portrait, an origin story, further outdoor imagery, notes about faith/music/travel, a personal collage, a playlist composition, and a closing invitation. These details support relationship and taste, rather than relying only on technical expertise.

**Works:** The person is memorable. Interests are demonstrated visually. Faith is part of the photographer's own biography. Layout changes keep the page from reading like one continuous essay.

**Tradeoff:** It is a substantial reading/scroll commitment. Elaborate personal content works best when it is truly the photographer's voice and relevant to the client relationship.

**For Evelyn:** Use her own portrait, fashion interest, and real reasons clients enjoy working with her. Keep a compact initial bio. Faith language remains a business-owner decision; Anna's preference does not settle Evelyn's. A playlist is an optional idea, not a requirement.

### Inquire — the theme reaches the final action

The form resembles a letter: a greeting, lined fields, personal sign-off, and a delivery-themed submit control. Ten input/textarea elements appear in the retrieved DOM: name, email, phone, Instagram, location, budget, date, creative vision, referral source, and reasons for choosing Anna. The name/signature is visually placed near the end. A confirmation view exists in the markup, but successful submission was not tested.

**Works:** The contact step feels like the same brand as the portfolio. Contextual fields could improve qualification and preparation. There is no disconnected generic app-looking form.

**Tradeoffs:** Ten fields create effort, including a potentially intimidating justification for choosing the photographer. The visible expectation is vague rather than a specific response window. Source fields have positive tabindex values in an order that may conflict with the visual sequence; accessible labeling also needs review.

**For Evelyn:** Begin with name, email, service, optional date/location, and message. Add optional qualification fields only when her actual workflow needs them. Use ordinary field labels and a clearly named submit control, with a personal visual treatment around them. Only state a response time Evelyn can meet. Until a production form exists, retain the real Pixieset inquiry route.

### Mentorships — a separate audience handled within one brand

The page targets photographers with experience statements, example topics, two packages, and its own inquiry form. The packages advertise **$200** for one hour and **$350** for two hours over Zoom, with a questionnaire and tailored follow-up information. The visual system remains consistent with the consumer-facing site.

**Lesson:** A separate service audience can have a focused landing page without inventing a new design language. This is a useful information-architecture example, not a reason to add mentorships to Evelyn's business. Credentials stated by Anna were not independently verified.

### Links and Coming Soon — small pages still affect trust

Links uses a book-contents layout with five practical routes and social icons. It is a useful model for a compact social landing page. However, its capture still advertises **2025 weddings** in October 2026. That is a concrete content-maintenance issue.

Coming Soon remains retrievable and offers an email route, while the main site is already live. Its presence in the map does not establish whether it appears in current navigation or is intentionally retained.

**For Evelyn:** A small photo-led social landing page could be useful. Any booking-year, availability, travel, or placeholder content needs an owner and a refresh/removal rule. Do not infer broken main-site navigation merely because an old holding URL is accessible.

## 6. Navigation, mobile, accessibility, SEO, and performance

### Navigation and conversion

The primary menu is presented as a book contents control; the retrieved menu provides six named destinations with Roman numerals and page-like numbers. The footer repeats routes and social links. Poetry makes the experience distinctive, while ordinary route names supply recognition.

The likely decision path is image/style recognition, relevant gallery, services/investment, personal trust, then inquiry. This is an inferred journey, not an observed analytics funnel. The main design opportunity is to preserve that emotional progression while letting visitors skip directly to a service or inquiry.

For Evelyn, keep Work, Sessions, Evelyn, and Inquire understandable. Decorative chapter numbers are supporting information. A menu overlay should not be the only route to inquiry, and category controls should be available before a long explanatory section.

### Mobile observations

![Mobile openings](evidence/anna-jane-media/mobile-openings.jpg)

The mobile menu trigger moves into a top strip, the centered logo remains prominent, and hero crops are recomposed for portrait orientation. Service spreads stack images and copy. The process cover becomes a separate stacked area before the steps. The inquiry maintains lined fields and paper framing across the narrow width.

The positive lesson is deliberate recomposition. The important tradeoffs are long vertical sequences, small labels, and more lines of display copy. Screenshots show no obvious edge clipping in the inspected openings, but horizontal-overflow measurements and touch interactions were not performed. About, Gallery, and Mentorships were not visually inspected on mobile.

### Technical/accessibility evidence

| Finding from retrieved source | Implication | Confidence / boundary |
| --- | --- | --- |
| Offerings and inspected DOM documents have an empty language attribute | Set a meaningful document language in Evelyn's implementation | Direct source observation |
| Offerings contains 24 H1 elements, including prices, script notes, and hidden/menu content | Visual size should not determine heading level; use a coherent semantic outline | Count includes hidden responsive/state content |
| Many prominent photographs use CSS backgrounds; footer image alt strings resemble filenames | Meaningful portfolio images need descriptive alternatives; texture should remain decorative | Source observation, not a screen-reader test |
| Menu trigger appears as a clickable div with no role/tabindex in its captured markup | Prefer a real button with expanded state and managed focus | Script behavior remains unverified |
| Inquiry fields use positive tabindex values, lack IDs/ARIA labels in the inspected markup, and nearby labels are headings | Form labeling and focus sequence need a deliberate implementation | Runtime accessibility behavior untested |
| Gallery logo/menu appears very pale against pale framing in the capture | Check actual foreground contrast on every background | Visual flag, no measured contrast result |

Use these findings to improve Evelyn's build; do not label the reference compliant or noncompliant based on this bounded inspection. Showit engine resources and separately specified mobile/desktop rules confirm the platform's role in the source layout. The transferable value is the visual composition, not Showit's absolute canvas geometry.

### SEO and operational hygiene

The inspected main pages have distinct page titles, descriptions, and social-sharing images. That is a useful baseline. The inquiry description includes a spelling error. Gallery state on one URL offers less obvious project-specific sharing than independent pages, although actual indexing behavior was not tested. An outdated Links banner and accessible holding page highlight maintenance needs.

For Evelyn, use a distinct title/description for each real page, descriptive service/project routes, a confirmed service area, useful image descriptions, and current contact information. Check canonical/sitemap behavior before launch; this audit does not certify those features on Anna's site. Structured data should describe only confirmed business details.

### Performance

The page source contains external Showit engine/font/image resources, paper images, numerous photo backgrounds, and dynamic media areas. Long pages can increase image workload, but no measured loading budget or Core Web Vitals was obtained. Screenshot pauses or partial dynamic-media frames are not proof of broken media.

For Evelyn, use responsive image sizes, explicit dimensions, lazy loading below the opening, restrained font loading, and a static poster for any optional video. Measure actual mobile loading and layout stability after implementation rather than assigning the reference an invented performance score.

## 7. Competitive analysis

### Anna versus Evelyn's current business website

Evelyn's [Pricing](https://evelynvphotography.mypixieset.com/pricing) and [Contact](https://evelynvphotography.mypixieset.com/contact) were refreshed in this review. Visual comparisons of Evelyn's other pages use the [October 6 current-site audit](10-evelyn-current-pixieset-site.md), not a new full visual test.

| Dimension | Anna Jane Media | Evelyn's current site | Decision for Evelyn |
| --- | --- | --- | --- |
| Main impression | Romantic, tactile, story-oriented | Editorial serif branding and photographic presentation | Combine authored warmth with Evelyn's own editorial/fashion identity |
| Services | Wedding, couple/maternity, portrait/lifestyle, travel, mentorship | Wedding, engagement/couple, lifestyle/editorial portrait | Keep three equally visible core routes; other services require confirmation |
| Starting prices | $5,000 weddings; $900 couple/maternity; $900 portrait/lifestyle | $750 weddings; $250 couples; $200 portraits | Present confirmed Evelyn rates clearly; scope differs, so this is not a pricing recommendation |
| Package detail | Session duration/image/location facts; wedding philosophy and add-ons | Three portrait tiers with duration/outfit/location/image details; three named couple tiers without comparable retrieved inclusions | Existing portrait facts can support clearer spreads after owner confirmation |
| Process | Five themed stages before packages | Less explicit in the reviewed material | Explain only Evelyn's real workflow, briefly and after relevant services |
| Client confidence | Personal testimonial stories and approachable voice | Real reviews specifically praise posing guidance, comfort, and enjoyment | This is an evidence-based trust theme worth emphasizing |
| Inquiry effort | Ten fields, contextual qualification | Three required fields: name, email, message | Add service/date context only as useful; avoid unnecessary interrogation |
| Portfolio routes | Named story covers and in-page views | Named galleries and existing wedding/portrait routes | Combine categories with names and direct inquiry paths |
| Client delivery | Personal gallery delivery described | Existing Pixieset client area | Preserve current operational links until a replacement is decided |

**Important update to earlier research:** Evelyn's live portrait pricing already includes concrete duration, outfit, location, and image details. We do not need to invent these or treat every package inclusion as unknown. They are current public evidence, still subject to Evelyn's confirmation before replacement-site launch.

Her $200 portrait option advertises 45 minutes, one outfit, one location, and at least 15 images. Higher options advertise $300/$400 with increased shooting time, outfits, and images. This is package information, not proof that current starting wedding prices cover a full wedding day. There is no basis here for matching Anna's pricing or claiming the lower amount is better value.

### Position among the existing competitor sample

The following comparisons synthesize the repository's [October 7 market research](../market-research-2026-10-07.md). Those sites were not newly re-audited in this pass. Their detailed source pages and pricing boundaries remain in that report.

| Reference | Relevant overlap | Distinct contribution | How Anna adds to the project |
| --- | --- | --- | --- |
| Marissa Dillon | Wedding/couple/lifestyle breadth, personal warmth | Highly photographic opening with recognizably expressive branding | Anna extends personality through the whole service/inquiry experience |
| Brons Imagery | Intimate images and camera comfort | Strong contrast and cinematic/analog identity | Anna offers a warmer paper-based alternative to dark cinematic framing |
| Stay Wild Photo & Co | Nostalgia, multi-service work, human and faith-related biography | Authored image grouping and warm framed presentation | Anna provides a more literal, consistent book/correspondence system |
| Steph Powell Creative | Fashion-informed/editorial couple and wedding work | Deliberate magazine-like pairing and selective detail disclosure | Useful balance: Anna's warmth with a more restrained editorial structure |
| Madi Ellis | Artful emotional work and client confidence | Paired images and practical experience explanations | Reinforces that atmosphere should sit beside specific reassurance |
| Artists & Stories | Documentary/editorial intimacy | A strongly focused cinematic image opening | Helps the cinematic concepts borrow intimacy without becoming antique-paper sites |
| Maudlin Co | Analog-inspired visual mood | Actual medium choice establishes a concrete premium distinction | Shows why Evelyn must separate aesthetic inspiration from film-service claims |

### Competitive opportunity

Evelyn's strongest supported opportunity is **expressive photography with a comfortable, guided experience**, presented with the coherence of an authored collection. Her fashion interest supplies a personal creative perspective; her client reviews provide evidence that working with her feels approachable.

This is a positioning hypothesis to validate with Evelyn, not a confirmed business tagline. The competitive edge to test is a calmer browsing and inquiry experience: equally clear service choices, sufficient package facts, carefully paced photographs, and a warm human voice. The reference sample does not establish an uncontested market gap or prove that this direction will convert better.

## 8. Adopt, adapt, avoid

| Reference pattern | Project decision | Reason |
| --- | --- | --- |
| Large atmospheric opening photograph | Adopt | Matches Noah's explicit photo-first preference |
| Consistent material/visual language | Adopt | Makes the entire experience feel intentional |
| Composed photographic service spreads | Adopt | Connects practical choices to the work |
| Personal, attributable reassurance | Adopt | Evelyn already has relevant evidence |
| Book/chapter structure | Adapt per concept | Supports editorial authorship without erasing six different architectures |
| Paper, borders, handwritten accents | Use selectively | Can add warmth; too many motifs recreate visual competition |
| Named gallery covers | Add category labels and shareable routes | Visitors should recognize relevant work quickly |
| Five-stage process before packages | Shorten and reposition | Conflicts with a quieter, faster decision path |
| Long service philosophy paragraphs | Condense | A short specific explanation is more useful for this brief |
| Themed inquiry letter | Simplify fields and keep ordinary controls | Preserve warmth while lowering effort |
| Tiny labels, script-only utility controls | Improve readability | Functional information must be easy to use |
| Competitor fonts/artwork/photographs/copy | Do not reuse | Evelyn needs an original, properly licensed system |
| Film, travel, credentials, prices, response promises | Do not transfer | They describe Anna's business |
| Mentorship and personal playlist pages | Optional only after real need | A full site does not mean duplicating every competitor page |

## 9. Next design decisions and review criteria

Use the [design guidance](../anna-jane-design-guidance.md) as the implementation decision record. The first next-step design review should show actual Evelyn photography at desktop and mobile sizes, demonstrate one service spread and one inquiry route, and compare the work with the reference by composition and hierarchy.

A proposal should explain which Anna Jane principle it uses, where that principle appears, and why it fits the specific concept. Changing a beige color or selecting a new serif does not by itself satisfy this reference. The goal is coherent image selection, pacing, material treatment, and human connection, with usable practical routes.

Package policy, service area, voice, faith treatment, and inquiry workflow remain owner decisions. This research updates design direction; it does not authorize unconfirmed business claims or changes to the approved Scrapbook.

## 10. Source register

Primary website sources are linked in the coverage table. Source CSS/DOM and screenshot measurements are summarized in [sources.json](evidence/anna-jane-media/sources.json); temporary signed capture URLs are deliberately excluded. Screenshot derivatives are evidence for analysis, not production assets.

Project sources:

- [Current-site audit](10-evelyn-current-pixieset-site.md)
- [Market research and first-party competitor links](../market-research-2026-10-07.md)
- [Current six architectures](../design-directions.md)
- [Open business decisions](../project-brief.md)
- Noah's project feedback: approved Scrapbook; overwhelming competing information; mostly photography before scrolling; equal category mix; genuinely different Editorial/Cinematic architectures; Anna Jane designated a strong reference.
