# Published content for the website

The design can use the page and image helpers in [public-client.mjs](public-client.mjs). Supply the configured API origin and a CMS page ID. The website build can copy the module alongside the final page scripts when the design is implemented.

- `GET /api/v1/public/pages/<page-id>` returns the published revision, schema 1 document, and current photo placements. Apply each section in order using the layout and plain DOM text. A missing publication returns 404, so callers can use their static copy or a suitable unavailable state.
- Use the `photos` array to build images. A copy or hero slot uses its section ID. A gallery slot uses `section-id:position` with a zero-based index. Skip a slot with no current placement. Read `alt` from the placement and supply sizes based on the final layout. The image helper creates a responsive source set for the 320 and 1280 variants.
- `GET /api/v1/public/media/<approval-id>/<width>` serves a current derivative only while that approval is placed on a published page. Snapshot JSON can be cached for 60 seconds. Media responses are checked at the origin on every request so an approval withdrawal applies immediately.
- The reserved `settings` page uses the same publication API as other pages. Publish only approved contact information. Keep private client and questionnaire data in the separate CRM.
- The endpoint is disabled by default. To validate an isolated API preview, set `PUBLIC_CONTENT=enabled` and `PUBLIC_SITE_ORIGIN` to the exact site origin, and publish synthetic content. Production cutover is tracked in EVP-76.
