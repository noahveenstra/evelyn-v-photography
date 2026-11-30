# Editorial preview sign-in

GitHub Pages publishes the preview’s interface, styles, and fonts. A Cloudflare Worker presents the sign-in form and supplies the About page, portfolio, and photos after it verifies a session. Its `PREVIEW_DB` binding stores preview accounts, sessions, and login limits. The protected files are uploaded only to the Worker, with Worker-first routing on every path.

Preview accounts have access to the editorial site. CMS and CRM administrator authorization stays in the separate API Worker. Use individual account emails and unique passwords for Evelyn and Noah. Passwords are salted and hashed. At `evelynvphotography.com`, the preview remembers sign-in in the same browser for up to 30 days using a secure, HttpOnly cookie on `preview-auth.evelynvphotography.com`. Sessions end immediately on sign-out, password rotation, or account removal. The original Worker hostname still supports the 12-hour session and the GitHub Pages fallback.

## Deploy from GitHub

Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The existing `evp-preview-auth` database already has the schema. Set these repository secrets in **Settings → Secrets and variables → Actions**.

| Secret | Value |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | An account-scoped API token with Workers Scripts Write and D1 Write |
| `ADMIN_PASSWORD` | Noah’s unique preview password, at least 8 characters |
| `EVELYN_PASSWORD` | Evelyn’s unique preview password, at least 8 characters |

Open **Actions → Deploy Evelyn’s private preview → Run workflow**. Select `main`, check **Create or rotate both preview accounts before deploying**, and enter the two email addresses for the first run. Changes to the preview deployment files on `main` redeploy using the existing accounts. GitHub’s default entry is `https://noahveenstra.github.io/evelyn-v-photography/`, with `https://evelynvphotography.com` as the custom domain after setup. The HTTPS preview embeds the Cloudflare sign-in form on the page. Verify signed-out requests to the Worker’s About and photo URLs are blocked. The original Cloudflare Pages preview and its older deployment aliases continue to use Cloudflare Access.

## Configure evelynvphotography.com

1. Start domain verification under the GitHub account’s **Settings → Pages**. Add the TXT record GitHub provides in Cloudflare and complete verification.
2. Set `evelynvphotography.com` as the custom domain under the repository’s **Settings → Pages**.
3. Point the apex at GitHub Pages with DNS-only A records at `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, and `185.199.111.153`. If using `www`, add a DNS-only CNAME to `noahveenstra.github.io` so GitHub Pages can redirect it to the apex.
4. Enable **Enforce HTTPS** when GitHub issues the certificate. Verify sign-in and protection of direct photo URLs from the custom domain.
5. Attach `preview-auth.evelynvphotography.com` as a Cloudflare Workers custom domain on `evp-editorial-preview`. Cloudflare manages the DNS record and TLS certificate. Verify the GitHub Pages preview restores a signed-in session after reload and a new browser tab, and that sign-out ends it.

[GitHub Pages domain verification](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages) · [GitHub Pages DNS setup](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)

## Original Cloudflare Pages preview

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
