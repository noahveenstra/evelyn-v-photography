# Worker foundation (EVP-23, EVP-15, EVP-22)

Use Node 24 and npm ci from the repository root. Run npm run build for the twelve historical concepts. The deployed starter has a separate build entry point, node scripts/build-editorial-starter.mjs, which writes dist/editorial-starter. npm run preview starts the existing Python static server. Keep it local during development.

Run npm run api:migrate twice to initialize local D1 and confirm both migration ledgers are current. npm run api:dev serves the Worker on loopback. GET /api/v1/health returns data.status and a server-generated requestId. Errors return error.code and requestId. Every response is private to the request (no-store), with the same X-Request-Id header. Application logs contain only that ID and numeric status. npm test checks TypeScript and exercises the entry point with local D1 and R2. Keep Wrangler state and local variable files outside Git.

| Owner | Route prefix | Bindings and migration ownership |
| --- | --- | --- |
| A | /api/v1/health | Environment, router, shared contracts, 0001 ledgers |
| B | /api/v1/admin/session | Shared Access verification and active-admin policy, CMS 0002 |
| C | /api/v1/admin/content | CMS_DB, CMS 0010 series |
| D | /api/v1/admin/media | CMS_DB, CMS 0020 series, ORIGINALS, STAGING, DERIVATIVES |
| E | /api/v1/admin/crm | CRM_DB, CRM 0010 series |

Reserve each migration filename before integration and run all pending migrations against an upgraded database as well as a clean one. Each package owns its route module. Coordinate central router edits through the foundation owner. All three R2 stores are private. Publication logic controls derivative eligibility. Keep public bucket domains and r2.dev disabled. No browser receives database or bucket handles.

Preview and production configuration names are intentionally distinct, with unfilled D1 IDs and disabled workers.dev and preview URLs. Before any separately authorized rollout, the owner must supply isolated resources and secrets in the matching environment, protect the exact API hostname and aliases with Access, and confirm the authenticated origin. Keep the existing Pages application behind Access. Missing identity configuration must deny access. Provider interfaces are exercised with in-memory test fakes. No email or challenge service is called.

## Preview host protection (EVP-22)

Observed December 6, 2026. The current GitHub Pages preview uses the email/password preview gate. Cloudflare Access is still configured for the legacy Cloudflare Pages hostname.

| Hostname | Protection | Notes |
| --- | --- | --- |
| `evelynvphotography.com` | Email/password preview gate | GitHub Pages frontend shows the preview sign-in shell and uses the preview Worker for gated content. No Access application is configured for this hostname. |
| `preview-auth.evelynvphotography.com` | Email/password preview gate | Serves the preview sign-in and session endpoint. |
| `evp-editorial-preview.noahveenstra.workers.dev` | Email/password preview gate | Direct preview content and asset requests without a session redirect to `/sign-in`. |
| `evelyn-v-photography-site.pages.dev` | Cloudflare Access | Legacy Cloudflare Pages hostname. An Access application and the Noah and Evelyn allow policy remain configured; signed-out requests reach the Access sign-in page. The current repository workflow does not use this hostname. |
| `<preview-api-host>` | Not provisioned | Apply Access to each environment's admin hostname before deploying the API Worker, as tracked in EVP-60. |

## Cost envelope

Workers Free includes 100,000 requests per day. D1 Free includes 5 million rows read and 100,000 written per day plus 5 GB account storage. R2 Standard includes 10 GB-month, 1 million Class A and 10 million Class B operations monthly. Additional standard storage costs $0.015/GB-month before operations. Local simulation consumes none of those quotas. Actual account usage, available quota and expected traffic require account-side confirmation.

[Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [R2 pricing](https://developers.cloudflare.com/r2/pricing/)

## Admin identity (EVP-20)

The only implemented private route is GET /api/v1/admin/session. All /api/v1/admin/ routes share the same guard. Configure the exact HTTPS ADMIN_ORIGIN, dedicated ACCESS_AUDIENCE and ACCESS_ISSUER (team URL). Set ACCESS_MFA_POLICY=required only after the owner verifies that the upstream Access application requires the MFA-capable passwordless IdP for every administrator. This flag records an operator assertion. Email PIN alone does not establish MFA. Access owns login throttling and browser cookie expiry. Configure and verify provider rate limits, passwordless enrollment, a separate recovery factor and individual identity recovery before enabling an environment. The Worker creates no cookies and emits no CORS grants.

The owner admits each invited identity by its verified provider subject into CMS admins with a separate opaque actor ID. There is no registration endpoint. Set active=0 to disable all requests immediately. For account recovery, disable first, revoke sessions in Access and the IdP, verify identity using the owner's recovery procedure, rotate lost factors, then set revoked_through to the current Unix second before reactivation. Only newly issued tokens after the cutoff qualify. Keep the old subject disabled if recovery changes identity. Every successful session read records an opaque actor, action, object and timestamp. Future mutation owners must record their audit entry atomically with the mutation. Both admins receive the same capability; actual publishing belongs to C.

## Integrated local fixture

Install both lockfiles with npm ci and npm ci --prefix api/admin/media. Apply local migrations and run npm test. The direct JPEG decoder accepts up to 8 MiB and 5 megapixels. The organizer can prepare static 8-bit RGB/RGBA PNG and grayscale/RGB JPEG up to 32 MiB, 24 megapixels and 12,000 pixels per edge. The browser supplies a working copy capped at 1,600 pixels per edge. Convert CMYK or unsupported files before import. Local recovery v2 caps each media object at 32 MiB, aggregate objects at 96 MiB and object count at 256 across ORIGINALS, STAGING and DERIVATIVES; each SQL export is capped at 16 MiB. This accommodates one maximum-size original plus its private working pixels and generated variants within the local envelope. Admin content and media share the verified actor gate. The editor opens the private organizer and accepts its selection only from that same-origin popup. Publishing places the immutable approval in the same D1 transaction as the page snapshot. GET /api/v1/admin/content/pages/{page}/published/slots/{slot}/{320|1280} verifies current snapshot, placement and approval before streaming a derivative with private no-store. Withdrawal immediately removes placement eligibility. CRM intake and questionnaire fixtures require the local loopback environment and use fake delivery. CRM admin routes additionally require the shared identity guard.

Set MEDIA_CHROMIUM to a Chromium or Chrome executable and run node --test api/admin/media/media.test.mjs for the browser picker and cross-package publication test. Run node --test ops/recovery/local.test.mjs and node --test api/admin/media/recovery.test.mjs for the operational checks and integrated synthetic restore. The latter sends a 32 MiB, 24 MP generated PNG through the authenticated source/prepared routes, snapshots both databases and all three buckets, restores to fresh temporary bindings, then checks working pixels, staged and approved variants, metadata and checksums. It also reads back two published versions and the private draft with their photo references, exercises scoped/revoked CRM grants and a denied admin request, and withdraws the approval through the normal route. A 32 MiB plus one byte object is refused after a verified checkpoint; the failed destination is removed and the previous checkpoint still restores. These are local synthetic fixtures. Provider enrollment, owner key recovery, independent destinations, hosted account recovery, real delivery, alerts and remote backups require separate validation.
