# Editorial preview sign-in

The Pages build packages `api/preview/worker.mjs` as `_worker.js`. The Worker handles every page and asset request and forwards it to Pages only after checking an active preview session. Its single binding, `PREVIEW_DB`, is a dedicated D1 database for preview accounts, sessions, and login limits.

Preview accounts have access to the editorial site. CMS and CRM administrator authorization stays in the separate API Worker. Use individual account emails and unique passwords for Evelyn and Noah. Passwords are salted and hashed. Sessions expire after 12 hours and end immediately on sign-out, password rotation, or account removal.

## Deploy from GitHub

The live project has the `PREVIEW_DB` binding and schema. Add these repository secrets in **Settings → Secrets and variables → Actions**.

| Secret | Value |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | An account-scoped API token with Pages Write and D1 Write for the account that owns `evelyn-v-photography-site` |
| `PREVIEW_NOAH_PASSWORD` | Noah’s unique preview password, at least 16 characters |
| `PREVIEW_EVELYN_PASSWORD` | Evelyn’s unique preview password, at least 16 characters |

Open **Actions → Deploy Evelyn’s preview to Cloudflare Pages → Run workflow**. Select `main`, check **Create or rotate both preview accounts before deploying**, and enter the two email addresses for the first run. Subsequent deploys can use the existing accounts. Keep Cloudflare Access enabled through the first deployment and verification. Older deployment aliases continue to depend on Access.

## Provision and deploy

1. In the Cloudflare account that owns `evelyn-v-photography-site`, create a dedicated preview D1 database and apply `api/preview/schema.sql`. Add its `PREVIEW_DB` binding to the intended Pages environment.
2. Run the following from the repository root once per account using Bash. Repeat it to rotate a password and revoke its sessions. Share the new password through an approved password manager.

   ```sh
   evp_preview_sql=$(mktemp)
   read -r -s -p 'Preview password: ' evp_preview_password
   printf '\n'
   printf '%s' "$evp_preview_password" |
     node scripts/create-preview-account.mjs 'reviewer@example.com' > "$evp_preview_sql" &&
     npx wrangler d1 execute evp-preview-auth --remote --file "$evp_preview_sql"
   unset evp_preview_password
   rm -f -- "$evp_preview_sql"
   ```

3. Build with `node scripts/build-editorial-starter.mjs`. Deploy `dist/editorial-starter` with Wrangler so Pages compiles the advanced-mode Worker. Keep the current Access policy in place until the deployed Worker, database binding, and both accounts have been verified.
4. Test sign-in, sign-out, and signed-out requests to `/about/`, `/site.css`, and `/images/photo-04.webp`. Keep Access on historical deployment aliases and move the bookmarked hostname to the new gate only after the replacement is verified. Older static deployments still depend on Access for privacy.

[Cloudflare Pages advanced mode](https://developers.cloudflare.com/pages/functions/advanced-mode/) · [Pages D1 bindings](https://developers.cloudflare.com/pages/functions/bindings/#d1-databases)
