# Private media package • EVP-16 / EVP-19

From the repository root, run `npm ci`, `npm ci --prefix api/admin/media`, then `npm test` and `node --test api/admin/media/media.test.mjs`. Set MEDIA_CHROMIUM to a local Chromium executable for browser coverage. All fixtures are generated in memory. Use Wrangler local migrations as described in api/README.md. Node 24 is required.

## Foundation integration

The shared Worker authenticates requests before dispatching /api/v1/admin/media and its descendants. The organizer is GET /api/v1/admin/media/library. The browser test exercises the integrated Worker and content picker. The older fixture-worker.ts is a standalone test adapter.

## Publication contract with C

The picker can be opened as a same-origin popup. It posts an evp.media.selected message with assetId and approvalId. The opener must check both event.origin and event.source. Standalone selection copies the approval ID. Store the immutable approval ID in the draft. Upload and selection alone do not create any published placement.

In the same CMS_DB transaction as each snapshot promotion, replace that page's media_published_usage rows (page_id, slot_id, approval_id). The foreign key requires an existing approval; an invalid reference aborts the entire transaction. Protect the published preview reader with Access and call readPlacedVariant using the active published page, slot, and snapshot's approval ID. It checks the current placement and approval before reading DERIVATIVES. Use the returned headers and focal point. The helper returns null for ineligible placements. Keep snapshot history private. A new approval never revives a withdrawn placement. Withdrawal transactionally removes current usage. R2 cleanup is queued in the same transaction and can be retried by withdrawing again with the current revision. There is no asset deletion endpoint.

## Storage and input limits

The shared resource manifest is api/wrangler.json. ORIGINALS contains exact source bytes keyed by SHA-256. STAGING contains private generated PNGs by render ID. DERIVATIVES contains immutable approved copies keyed by approval ID. All three stay private in every environment. Original checksums and storage keys are never delivery URLs. Authenticated editing previews can retrieve an approved derivative. Original bytes have no serving route. Uploads and edits automatically create immutable versions of crop, caption, alt text and focal point. Existing drafts and published pages retain their selected version; new selections use the latest version. There is no manual approval step. POST /ready prepares existing library assets in batches of ten; library and page-picker loading invoke it automatically. Apply CMS migration 0022 before deploying this behavior.

Small JPEGs continue through the existing 8 MiB, 5 MP Worker decoder. For camera preparation the organizer also accepts 8-bit RGB/RGBA static PNGs and grayscale/RGB JPEGs up to 32 MiB, 24 MP and 12,000 pixels per edge. It processes one file at a time. R2 verifies SHA-256 during a streamed private upload. Before browser decoding, the Worker inspects at most 256 KiB of headers. Unrecognized formats, animated PNGs and sources outside the envelope require conversion before import.

The browser applies embedded orientation and draws to an sRGB canvas, compositing transparency onto white. It prepares up to 1600 pixels on the long edge. STAGING retains those working pixels for subsequent non-destructive crops. The Worker checks the expected dimensions and exact payload length and emits metadata-free 320- and 1280-pixel PNG variants. It never decodes a camera-sized original on the prepared path. The authenticated browser supplies the visual interpretation of the source. Deep crops are limited to working-copy resolution. Tested browser coverage uses generated RGB JPEG and RGBA PNG in Chromium. RAW/HEIC, color fidelity across browser engines, peak device memory and hosted CPU budgets have not been validated.

Immutable writes precede D1 references. A storage interruption or losing concurrent edit can leave unreferenced private objects. Backups and future garbage collection must distinguish referenced data from abandoned writes. The implementation issues no public URL or cacheable response. R2 entitlement, Evelyn-owned access, hosted Access verification and broad portfolio performance remain unverified.
