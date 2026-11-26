# Private media package • EVP-16 / EVP-19

From the repository root, run `npm ci`, `npm ci --prefix api/admin/media`, then `npm test` and `node --test api/admin/media/media.test.mjs`. Set MEDIA_CHROMIUM to a local Chromium executable for browser coverage. All fixtures are generated in memory. Use Wrangler local migrations as described in api/README.md. Node 24 is required.

## Foundation integration

After Phase B authenticates the request, dispatch the exact path /api/v1/admin/media and its slash-delimited descendants to handleMedia(request, env, auth.actor, requestId). The organizer is GET /api/v1/admin/media/library. Include the scoped npm install and media test in the shared build. fixture-worker.ts is an isolated test adapter using the real Phase B guard. No production router or configuration change is included here.

## Publication contract with C

The picker can be opened as a same-origin popup. It posts an evp.media.selected message with assetId and approvalId. The opener must check both event.origin and event.source. Standalone selection copies the approval ID. Store the immutable approval ID in the draft. Selection and approval alone do not create any published placement.

In the same CMS_DB transaction as each snapshot promotion, replace that page's media_published_usage rows (page_id, slot_id, approval_id). The foreign key requires an existing approval; an invalid reference aborts the entire transaction. Protect the published preview reader with Access and call readPlacedVariant using the active published page, slot, and snapshot's approval ID. It checks the current placement and approval before reading DERIVATIVES. Use the returned headers and focal point. The helper returns null for ineligible placements. Keep snapshot history private. A new approval never revives a withdrawn placement. Withdrawal transactionally removes current usage. R2 cleanup is queued in the same transaction and can be retried by withdrawing again with the current revision. There is no asset deletion endpoint.

## Storage and input limits

The shared resource manifest is api/wrangler.json. ORIGINALS contains exact source bytes keyed by SHA-256. STAGING contains private generated PNGs by render ID. DERIVATIVES contains immutable approved copies keyed by approval ID. All three stay private in every environment. Original checksums and storage keys are never delivery URLs. No raw-source or standalone approved-object serving route exists. Approval freezes crop, caption, alt text and focal point until explicitly withdrawn and reapproved.

The prototype accepts JPEGs up to 8 MiB and 5 megapixels. It normalizes EXIF orientation and re-encodes RGB pixels without embedded metadata at 320 and 1280 pixels on the long edge without enlargement. Crops use normalized x, y, width and height. Profiled/CMYK inputs require conversion to standard RGB before import. Full-resolution camera files, broader color management, size/quality benchmarks and hosted CPU budgets require further work. Deduplication uses exact content only.

Immutable writes precede D1 references. A storage interruption or losing concurrent edit can leave unreferenced private objects. Backups and future garbage collection must distinguish referenced data from abandoned writes. The implementation issues no public URL or cacheable response. R2 entitlement, Evelyn-owned access, hosted Access verification and broad portfolio performance remain unverified.
