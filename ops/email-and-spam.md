# Inquiry email and spam protection

## Password-protected site

The production API uses Cloudflare Email Sending. The MAIL binding restricts the sender to `inquiries@evelynvphotography.com`. INQUIRY_FROM also sets Reply-To. Store the approved destination as the INQUIRY_TO Worker secret. Keep the destination out of Git. The private preview submits through its authenticated Worker binding. It does not need a public intake key.

1. Verify the zone's Email Sending DNS status, including SPF, DKIM and DMARC. Enable Email Routing for the zone.
2. Have the recipient verify the destination through Cloudflare. Create an exact forwarding rule for INQUIRY_FROM to the verified inbox. Confirm it is enabled before setting the INQUIRY_REPLIES Worker secret to `enabled`. Remove that flag to pause client email if forwarding ever breaks.
3. Apply CRM migrations through 0013 before deploying. The existing intake transaction queues one alert and one confirmation per new inquiry. Alerts contain a CRM link. Confirmations contain no form answers or photos. Pending confirmations wait for INQUIRY_REPLIES. Admins can send plain text from Clients under Inquiries once replies are enabled. The server takes the recipient from the saved inquiry. Incoming answers forward to the inbox and do not sync to Clients. Replying directly from Gmail uses Gmail's configured sender.
4. Delivery runs after submission and every five minutes. Each message has an independent lease and up to eight attempts. Sent means Cloudflare accepted the message. Check actual receipt and authentication headers separately. Review failures in Clients. A crash between provider acceptance and recording the receipt can duplicate a message.

## Future public intake

Production can reuse MAIL for public intake. Anonymous intake remains disabled until Turnstile is configured. The legacy Resend provider is an alternative for internal alerts only in environments without domain mail.

## Turnstile

1. In the [Cloudflare Turnstile dashboard](https://dash.cloudflare.com/?to=/:account/turnstile), create a widget for each environment once the form origins are known. Allow the host that serves the form. For a form rendered on GitHub Pages with the custom website domain, use that exact domain rather than the admin hostname. Preview needs its own widget and approved form origin.
2. Configure the Pages build using two [GitHub Actions repository variables](https://github.com/noahveenstra/evelyn-v-photography/settings/variables/actions). Set `INQUIRY_API_ORIGIN` to the deployed API Worker's exact HTTPS origin from that environment's `ADMIN_ORIGIN`, without a trailing slash, and `TURNSTILE_SITE_KEY` to the matching **public** widget key. Neither value is a secret. Keep both unset until the Worker is ready. The hosted form then displays an unavailable notice and cannot send. A partial configuration fails the build. The site requests action `evp-inquiry` and refreshes the token on retry while retaining the request key for unchanged answers.
3. Set `TURNSTILE_SECRET` for each corresponding Worker in Cloudflare. Keep the sender and recipient under the matching Worker settings. Configure `CRM_ENABLED=enabled`, `CRM_INTAKE=enabled`, and `INQUIRY_ORIGIN` through the approved API deployment configuration when the form is ready. The endpoint compares the request origin and the challenge hostname and action.

## Hosted acceptance

Deploy the API with CRM migrations through 0013 first. Run the private Pages deployment after setting the two public variables. Check that the website and API point to the same environment. Submit one synthetic inquiry through preview once the form and provider settings are ready. Repeat the same submission and check that the CRM contains one inquiry and that the owner receives one alert. An invalid challenge must create neither. The owner checks the received message's full headers for SPF, DKIM, and DMARC alignment, then records the results in EVP-61 and EVP-30. Open production intake only after the approved form is wired and the preview check passes.
