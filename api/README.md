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

## Cost envelope

Workers Free includes 100,000 requests per day. D1 Free includes 5 million rows read and 100,000 written per day plus 5 GB account storage. R2 Standard includes 10 GB-month, 1 million Class A and 10 million Class B operations monthly. Additional standard storage costs $0.015/GB-month before operations. Local simulation consumes none of those quotas. Actual account usage, available quota and expected traffic require account-side confirmation.

[Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
