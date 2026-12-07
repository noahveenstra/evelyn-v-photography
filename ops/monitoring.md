# Backend uptime

GitHub Actions checks the website and both backend origins twice an hour. The job requires successful health responses, the expected sign-in form, and 401 responses for signed-out admin APIs. It sends no credentials and reads no client records.

Review [Backend uptime runs](https://github.com/noahveenstra/evelyn-v-photography/actions/workflows/backend-uptime.yml) for the first failure. GitHub sends workflow failure notifications according to each user's repository notification settings. Account owners can also run **Backend uptime** from the Actions tab.

Cloudflare Workers logs are enabled on both backend Workers. Filter to the relevant service and search by the request ID on the failed response. Application logs contain request IDs and response status codes. Compare recent deploys before retrying or rolling back.

EVP-68 also tracks the owner's Cloudflare and Resend usage alerts and a test notification. Verify the intake endpoint separately when approved intake and its email provider go live. See EVP-67 for backup scheduling and storage alerts.
