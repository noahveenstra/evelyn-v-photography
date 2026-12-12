# Editing Evelyn V Photography

Sign in at [the studio](https://admin.evelynvphotography.com/admin). Open [the website](https://evelynvphotography.com/) in the same browser. Until launch, the website also has its own preview sign-in. A preview login alone cannot edit the website.

## Editing on the website

1. Select **Edit page** to load that page’s saved draft. For changes across all pages choose **Edit navigation & footer** instead.
2. Type directly into a heading or paragraph. Select a link, a photograph or part of a mixed heading to edit its details. Review the description and accessible name when replacing a picture.
3. Choose **Save draft** to continue later. **Exit** shows the published page. It leaves saved drafts intact.
4. **Publish page** saves and releases the entire page draft, including changes saved earlier by either admin. **Publish site links** updates navigation and footer content everywhere. Anyone already on the site can reload to see the change. Publishing does not turn off preview sign-in.

If another admin saves first, your save will be rejected. Copy your unsaved changes before reloading the draft. If your admin login expires, sign back in from another tab and retry.

## Editing in the studio

[Website pages](https://admin.evelynvphotography.com/api/v1/admin/content) autosaves drafts. Select a page and open a section to edit it. Use the section controls to reorder or hide spreads, or add copy, heroes, galleries, packages, FAQs, testimonials and calls to action. Use **Draft and version history** to restore an earlier version as a draft, then review and publish it. Publishing all outstanding pages includes unrelated drafts.

| Where | What changes |
| --- | --- |
| Navigation & footer | Menu labels, destinations, wordmark text, copyright and accessible names |
| Site settings | Optional email, phone, Instagram, TikTok and Pixieset links in the footer |
| Home and About | Cover, approach, work, bio, testimonial, feature photographs and story |
| Weddings, Sessions and Investment | Offerings, process, prices, photographs and links |
| Portfolio and the three album pages | Album listings, featured prints, descriptions, next album and external gallery links |
| FAQ | Questions, answers and links |
| Inquiry form | Introduction, field labels, submit label, confirmation and photo. Keep required asterisks and the meaning of each field. |
| Each page | Browser title, text, photos, links and the closing invitation where present |

Existing placements can reuse the site’s 20 photographs. For new images, upload and approve them in the [photo library](https://admin.evelynvphotography.com/api/v1/admin/media/library). New galleries use approved library photos. Original uploads stay private.

Unlinked drafts do not create website routes. The lily artwork, typography, animations, form field types, validation, privacy disclosures, delivery and sign-in remain in code.

## Release and maintenance

The protected site reads published snapshots through the preview Worker’s private PublishedSite binding. Only the admin Worker can access editorial D1 and approved R2 derivatives. The email and password session stays on the admin host. The inline API permits credentialed requests only from the configured website origin. The public API remains limited to the isolated preview environment.

The original templates provide revision zero. Editing a page creates its first saved revision. The site uses separate site-prefixed IDs to preserve existing unlinked drafts. When changing template structure, run `node scripts/catalog.mjs --check` and review the differences. Regenerate with `node scripts/catalog.mjs` after building a migration for any changed field names, ordering or section IDs already in saved documents. Do not put private content into templates or the catalog.

Deploy the API Worker with the named binding before deploying the protected Worker and Pages shell. For rollback, restore the previous Pages shell and protected Worker before removing the API binding. No database migration is required for this release.
