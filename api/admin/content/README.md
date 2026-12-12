# Protected content fixture

Foundation should dispatch the exact /api/v1/admin/content prefix and its slash descendants to contentRoute(request, env.CMS_DB, auth.actor, requestId) **after** successful Phase B authentication and before the session-only fallback. Keep the shared error handler and redacted status logging. No static build output is required. Visit the prefix to use the editor. Its script and every API read share the same guard and private no-store policy.

GET /pages lists page IDs, revision tokens, outstanding changes and published version IDs. GET /pages/{id} returns the current draft. GET /pages/{id}/published reads the immutable current snapshot. GET /pages/{id}/history lists published versions and actor IDs. These paths are relative to the fixture prefix.

POST JSON to /pages/{id} with revision and document. Revision zero creates a page. Schema 1 documents contain an ordered sections array with stable IDs. The existing copy section remains valid. The protected editor also supports hero, gallery, packages, FAQ, testimonials and CTA sections. See [model.ts](model.ts) for field names and limits. Text stays in DOM text and form values. CTA paths start at the site root.

The reserved page ID `settings` stores one settings section with email, phone, Instagram, TikTok and Pixieset links. It follows the same draft and publishing workflow as any other page. Page documents do not automatically resolve settings or any other shared dependency. A consumer that needs a fixed settings version must pin it explicitly.

POST to /pages/{id}/publish, /discard or /restore with the current revision. Restore also requires a published version number. Discard on a never-published page resets it to an empty inactive draft. POST /publish-all with revisions keyed by every outstanding page ID. A changed set or revision fails the entire transaction. A 409 requires reviewing the current draft and referenced approvals before retry. Draft changes, publication and auditing commit in D1 batches. Draft revision bodies and published snapshots remain in separate tables.

## Phase D integration

The photo value is an immutable approval ID returned by D, never an original URL or an asset's mutable latest revision. Leave mediaUsage false until D migration 0020 with the foreign key to active approvals is installed. When enabled by the foundation router's fifth argument, publication atomically replaces media_published_usage(page_id,slot_id,approval_id) for exactly the pages being published. Missing approvals roll back all pages and the audit row. D owns deletion on withdrawal and must check current usage plus approval on every derivative read. An old snapshot may retain an opaque withdrawn ID. Restoring it produces a private draft which must pass current approval checks again. The protected content API returns document metadata only. Integration with the library picker should assign the selected approval ID to the corresponding section's photo value using the ordinary autosave path.

Copy and hero use the section ID as the published slot. Gallery items use `section-id:position` with a zero-based position. Every gallery photo has its own usage entry and follows the same approval checks.

The chooser dispatches a cancelable window CustomEvent named evp:choose-photo with detail.pageId, detail.sectionId and detail.select(approvalId). A same-origin D picker can preventDefault(), open its organizer and invoke select once the editor selects an approval.

## Production studio

With EDITOR_ORIGIN configured, the authenticated content route serves Albums and Packages. The generic fixture above remains for isolated development without a connected site. Other website content is edited inline. Albums share site snapshots, approval checks, revision conflicts and published media usage with the inline editor. Cover changes belong to the portfolio index. Each album stores one to seven photos. Removing a placement does not delete a library asset.

If original website photos change, regenerate the placement catalog with `node scripts/catalog.mjs`. Run `node scripts/build-editorial-starter.mjs --worker-assets` followed by `node scripts/studio-previews.mjs`. Sync the generated files from dist/studio-previews to the private DERIVATIVES bucket under studio-previews/ with the same filenames. Keep these thumbnails out of Git and Pages. The authenticated media route only serves filenames listed in the site catalog. Approved uploads already have private derivatives.
