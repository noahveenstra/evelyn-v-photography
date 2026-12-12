# Phase E local fixture (EVP-23, EVP-11, EVP-4)

Use Node 24, npm ci, npm run api:migrate and npm test from the repository root. CRM migrations 0010 and 0011 belong exclusively to CRM_DB. The test runs the exported entry against Wrangler's temporary Miniflare D1 bindings, local signed Access fixtures and an in-process fixture JWKS. All names, field labels, dates and statuses are fixture inputs. Addresses must end in .invalid.

For a local Worker listener, run the pinned Wrangler from the repository root:

    npx --no-install wrangler dev api/admin/crm/entry.ts --config api/wrangler.json --local --ip 127.0.0.1 --local-protocol https

Open /crm/inquiry for the synthetic challenge and intake. /admin/crm is guarded by Phase B's authenticate function, including exact HTTPS origin and active fixture subject. The listener does not synthesize identity headers or seed an admin. npm test supplies those inputs in isolation. The fixture handler rejects every non-loopback hostname and non-local environment.

The intake POST accepts the fields in `inquiry.ts`, a requestKey and a challenge. The form and Worker share the same labels, length limits, service options and required fields. A fixed date needs a date value. Flexible or unknown dates can stay blank. Each inquiry keeps the normalized answers and receipt time. Signed-in admins can expand the service and date summary to read answers and reply. Existing inquiries with no answers remain visible.

To exercise the full editorial site locally, run `node scripts/build-editorial-starter.mjs --worker-assets` followed by `npm run api:dev -- --assets dist/editorial-starter` after migrations. Open `http://127.0.0.1:8787/inquire/` using sample details and an email ending in `.invalid`. Local submissions use the local CRM and fake delivery. The offline review cannot send inquiries.

Retries reuse the key with identical normalized data. The transaction writes the inquiry and one outbox job. The Worker requests a background delivery attempt after acceptance. Retry leases persist in D1 with bounded exponential delays. The scheduled handler or the dashboard's Process one notification control retries pending jobs. The fake delivery destination deduplicates using the opaque inquiry ID. No external calls or sender configuration are used by either fake.

The dashboard lists inquiries, profiles, notes, bookings, immutable template versions and responses. Use version 0 to start a template and the current version to append a revision. Instances pin the chosen version. Link lifetimes are in seconds, capped at seven days in this fixture. The admin copies a fragment link once. The client page removes the fragment and keeps its bearer in sessionStorage for tab reloads. The API derives the instance from the digest alone. Updates compare the revision and recheck expiry, revocation and submission in SQL. Submit makes the response read-only. Revocation invalidates all existing grants on the selected instance. Requests and responses use no-store and no-referrer. Per-minute counters are shared across the local fixture to bound intake and grant attempts.

CSV export returns client records, instance associations, submission state and individual answer values. The CRM audit records actor IDs and affected object IDs in the same D1 batch as admin record mutations.

Foundation integration: mount the exact /admin/crm, /api/v1/admin/crm subtree, /crm/inquiry, /crm/questionnaire and /api/v1/crm/{inquiry,questionnaire} paths with their existing loopback/environment gate. Forward execution context for post-intake delivery. Coordinate a local retry tick with the foundation scheduler. Do not enable deployed routes. Browser acceptance on protected preview, real identity enrollment, final workflows and notification delivery require separate review.

The main Worker browser regression runs with npm test after installing both repository lockfiles (npm ci and npm ci --prefix api/admin/media). It uses the existing Playwright dependency and local Chromium or Google Chrome. Set CRM_CHROMIUM to use a different installed executable. The test exercises a synthetic signed admin, a separate unsigned client, and local fake delivery at phone and desktop sizes. CI requires a browser.

## Hosted configuration

Use the environment's API origin as `ADMIN_ORIGIN`. Set `CRM_ENABLED=enabled` on the approved environment to open the authenticated dashboard and token-scoped questionnaire routes. The CMS database stores admin identities. CRM information stays in the separate CRM database. Test with synthetic clients before loading real information.

The final inquiry form is tracked in EVP-11. Leave `CRM_INTAKE` unset until the form and receipt copy are approved and EVP-61 has verified the sender and Turnstile configuration. When enabled, set `INQUIRY_ORIGIN` to the exact HTTPS origin serving the form. The public endpoint accepts a JSON POST with a UUID v4 request key and a Turnstile token for action `evp-inquiry`. Use the same request key when retrying the same submission. Same-origin local fixtures still use a synthetic challenge. Hosted verification checks the widget's hostname and action.

Set `TURNSTILE_SECRET`, `RESEND_API_KEY`, `INQUIRY_FROM` and `INQUIRY_TO` in the Worker from the account's approved secret source. The notification includes a link to the dashboard. Client details remain in the CRM. The deploy configuration adds a five-minute retry schedule when intake is enabled. Resend receives the inquiry ID as the notification idempotency key.
