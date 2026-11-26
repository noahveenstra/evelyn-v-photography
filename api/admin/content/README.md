# Protected content fixture

Foundation should dispatch the exact /api/v1/admin/content prefix and its slash descendants to contentRoute(request, env.CMS_DB, auth.actor, requestId) **after** successful Phase B authentication and before the session-only fallback. Keep the shared error handler and redacted status logging. No static build output is required. Visit the prefix to use the editor. Its script and every API read share the same guard and private no-store policy.

GET /pages lists page IDs, revision tokens, outstanding changes and published version IDs. GET /pages/{id} returns the current draft. GET /pages/{id}/published reads the immutable current snapshot. GET /pages/{id}/history lists published versions and actor IDs. These paths are relative to the fixture prefix.

POST JSON to /pages/{id} with revision and document. Revision zero creates a page. Schema 1 documents contain an ordered sections array with stable id, fixture type copy, plain-text headline/body and nullable photo. Text is rendered via DOM values. Use the full document to add, reorder, remove or replace sections. Page-local documents do not resolve mutable shared navigation or collections. Future shared dependencies require explicit version pins.

POST to /pages/{id}/publish, /discard or /restore with the current revision. Restore also requires a published version number. Discard on a never-published page resets it to an empty inactive draft. POST /publish-all with revisions keyed by every outstanding page ID. A changed set or revision fails the entire transaction. A 409 requires reviewing the current draft and referenced approvals before retry. Draft changes, publication and auditing commit in D1 batches. Draft revision bodies and published snapshots remain in separate tables.

## Phase D integration

The photo value is an immutable approval ID returned by D, never an original URL or an asset's mutable latest revision. Leave mediaUsage false until D migration 0020 with the foreign key to active approvals is installed. When enabled by the foundation router's fifth argument, publication atomically replaces media_published_usage(page_id,slot_id,approval_id) for exactly the pages being published. Missing approvals roll back all pages and the audit row. D owns deletion on withdrawal and must check current usage plus approval on every derivative read. An old snapshot may retain an opaque withdrawn ID. Restoring it produces a private draft which must pass current approval checks again. The protected content API returns document metadata only. Integration with the library picker should assign the selected approval ID to the corresponding section's photo value using the ordinary autosave path.

The chooser dispatches a cancelable window CustomEvent named evp:choose-photo with detail.pageId, detail.sectionId and detail.select(approvalId). A same-origin D picker can preventDefault(), open its organizer and invoke select once the editor selects an approval.
