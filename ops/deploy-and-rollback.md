# Deploy and roll back the API Worker

The GitHub Pages pipeline handles the site and its preview sign-in. Deploy API Worker handles the backend separately. See EVP-64 for rollout evidence.

## Enable an environment

1. Create GitHub environments named `api-preview` and `production`. Restrict production deployments to `main`, add a required reviewer, and disable bypass. Verify the approval prompt on the first run. Set the environment variable `PRODUCTION_DEPLOY_ENABLED=true` after configuring its approval rules.
2. Configure `CLOUDFLARE_ACCOUNT_ID` for each environment. The D1 IDs, three private R2 buckets, and exact HTTPS origins are already set in `api/wrangler.json`. The preview runs on the configured Workers subdomain. Wrangler attaches the production Worker to `admin.evelynvphotography.com`. Only set `API_ORIGIN`, `CMS_DB_ID`, or `CRM_DB_ID` as environment variables for a deliberate resource change.
3. Set the Cloudflare deploy token in GitHub secrets. Preview reads `CLOUDFLARE_API_TOKEN`. Production requires `CLOUDFLARE_PRODUCTION_API_TOKEN` in its GitHub environment. Scope each token to the relevant account and zone, with permissions for its Worker, custom domain and D1 migrations. Store a separate 32-byte hex `DEPLOY_BACKUP_KEY` per environment and keep a recovery copy with the owner.
4. Dispatch **Deploy API Worker** on `main` with the target environment. For initial admin enrolment or deliberate rotation, set the environment variables `NOAH_EMAIL` and `EVELYN_EMAIL`, provide the two existing named password secrets, and select `seed_admins`. Choose the seed option only after the admin password migration and provisioning script are on main.
5. Check that health returns 200 and signed-out admin returns 401. The workflow runs both checks. Each admin then signs in individually to `/admin` and verifies their own identity. Once preview is green, set the repository variable `EVP_API_PREVIEW_ENABLED=true` to deploy API changes on pushes to main.

## Rollback and data recovery

1. Record the failed run and last known good deployment version from **Cloudflare → Workers & Pages → Worker → Deployments**. Use the intended account and generate the environment-specific config using `node ops/deploy/configure.mjs <environment> api/.evp-deploy.json`.
2. Roll back the Worker with `npx --no-install wrangler rollback <version-id> --env <environment> --config api/.evp-deploy.json`. Verify the selected version, health, and signed-out behavior. If the previous Worker is incompatible with an applied migration, stop writes and rehearse recovery in a fresh environment first.
3. Download the encrypted D1 checkpoint artifact from the deployment run. With that environment's `DEPLOY_BACKUP_KEY` in the process environment, run `node ops/deploy/checkpoint.mjs decrypt cms.enc cms.sql cms` and the analogous `crm` command. Import each SQL file into an empty recovery database with `wrangler d1 execute <fresh-database> --remote --file <cms-or-crm.sql>`, then verify counts and data access before rebinding. If the live site accepted new writes after the checkpoint, preserve those writes and agree on reconciliation before any live recovery. Delete temporary plaintext SQL securely according to the account's operating policy.
4. A deployment checkpoint covers D1 only. EVP-67 covers restoring the three R2 stores and long-term backup retention. Rehearse the checkpoint restore and rollback on preview with synthetic data and record the run and elapsed time.
