# Inquiry email and spam protection

The backend has separate preview and production Workers. Inquiry intake stays off until the form fields, sending identity, recipient, and challenge configuration are approved. The private CRM can be used while intake is off.

## Sending domain and recipient

1. In [Resend Domains](https://resend.com/domains), add the sending domain or subdomain the owner selects. Use the SPF and DKIM records Resend supplies for that domain and add them in the Cloudflare DNS zone. Keep mail records DNS only. Check for existing records on each exact name before adding anything. An existing SPF policy must be reconciled as one policy.
2. Confirm the owner's DMARC reporting address and the current policy for the sending domain. Where a new monitoring policy is appropriate, its shape is `v=DMARC1; p=none; rua=mailto:<approved-reporting-address>`. Preserve any stronger existing policy. Verify the domain in Resend before creating a sending API key scoped to it.
3. Record the agreed sender and recipient in EVP-30. The Worker uses `INQUIRY_FROM` and `INQUIRY_TO` for the internal notification. It sends a link to the CRM and keeps client details in the CRM. The current notification leaves Reply-To unset and sends no acknowledgment email to the client.

## Turnstile

1. In the [Cloudflare Turnstile dashboard](https://dash.cloudflare.com/?to=/:account/turnstile), create a widget for each environment once the form origins are known. Allow the host that serves the form. For a form rendered on GitHub Pages with the custom website domain, use that exact domain rather than the admin hostname. Preview needs its own widget and approved form origin.
2. Configure the Pages build using two [GitHub Actions repository variables](https://github.com/noahveenstra/evelyn-v-photography/settings/variables/actions). Set `INQUIRY_API_ORIGIN` to the deployed API Worker's exact HTTPS origin from that environment's `ADMIN_ORIGIN`, without a trailing slash, and `TURNSTILE_SITE_KEY` to the matching **public** widget key. Neither value is a secret. Keep both unset until the Worker is ready. The hosted form then displays an unavailable notice and cannot send. A partial configuration fails the build. The site requests action `evp-inquiry` and refreshes the token on retry while retaining the request key for unchanged answers.
3. Set `TURNSTILE_SECRET` and `RESEND_API_KEY` for each corresponding Worker in Cloudflare. Keep the sender and recipient under the matching Worker settings. Configure `CRM_ENABLED=enabled`, `CRM_INTAKE=enabled`, and `INQUIRY_ORIGIN` through the approved API deployment configuration when the form is ready. The endpoint compares the request origin and the challenge hostname and action.

## Hosted acceptance

Deploy the API with CRM migration 0011 first. Run the private Pages deployment after setting the two public variables. Check that the website and API point to the same environment. Submit one synthetic inquiry through preview once the form and provider settings are ready. Repeat the same submission and check that the CRM contains one inquiry and that the owner receives one alert. An invalid challenge must create neither. The owner checks the received message's full headers for SPF, DKIM, and DMARC alignment, then records the results in EVP-61 and EVP-30. Open production intake only after the approved form is wired and the preview check passes.
