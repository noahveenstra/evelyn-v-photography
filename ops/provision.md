# Provision the API backend

The existing website preview and its sign-in use their own Worker and database. The API has two independent environments and uses separate CMS and CRM databases in each environment. The following resource names match `api/wrangler.json`.

Both backend environments are provisioned. Open [production admin](https://admin.evelynvphotography.com/) for day-to-day editing and [API preview](https://evp-api-preview.noahveenstra.workers.dev/) for synthetic checks. Keep production client records out of preview.

| Stage | Worker | CMS database | CRM database | Private R2 buckets |
| --- | --- | --- | --- | --- |
| Preview | `evp-api-preview` | `evp-preview-cms` | `evp-preview-crm` | `evp-preview-originals`, `evp-preview-staging`, `evp-preview-derivatives` |
| Production | `evp-api-production` | `evp-production-cms` | `evp-production-crm` | `evp-production-originals`, `evp-production-staging`, `evp-production-derivatives` |

## Cloudflare and GitHub

1. Confirm the approved Cloudflare account in EVP-38. In the Cloudflare dashboard, create the four D1 databases under **Storage & databases → D1**. Create the six storage buckets under **Storage & databases → R2**. Keep the public development URL and custom bucket domains disabled. Leave the existing preview login database in use by its own Worker.
2. Preserve the approved Worker origins in `api/wrangler.json`. Use that origin for sign-in, cookies, and smoke checks.
3. Set the GitHub environment variables and secrets listed in [Deploy and roll back the API Worker](deploy-and-rollback.md). GitHub Actions runs migrations and deployment against the configured D1 IDs. Configure the production reviewer before enabling production dispatch.
4. Dispatch the workflow first for preview with admin seeding. Supply the existing email/password account values through the configured variables and secrets. Each admin should visit `<preview-api-origin>/admin`, confirm the account resolves to their own actor, and verify rotation and sign-out. Record the workflow run and smoke checks in EVP-60 and EVP-20.
5. Repeat for production through its protected GitHub environment. Confirm health returns 200 on both environments and a signed-out admin session returns 401. Ensure all three buckets per environment are still private. Record the account and resource references in Linear without credential values.

## Wrangler reference for operators

The dashboard and GitHub workflow are sufficient for routine setup. These Wrangler commands are the equivalent resource creation operations from a trusted operator environment with the approved account selected.

```sh
for api_target in preview production; do
  for database in cms crm; do
    npx --no-install wrangler d1 create "evp-$api_target-$database"
  done
  for bucket in originals staging derivatives; do
    npx --no-install wrangler r2 bucket create "evp-$api_target-$bucket"
  done
done
```

For a deployment, follow the workflow so it verifies the source, makes an encrypted checkpoint, runs both migration sets and checks the new origin. Live inquiry email and Turnstile keys are tracked separately in EVP-61.
