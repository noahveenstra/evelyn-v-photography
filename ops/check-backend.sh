#!/usr/bin/env bash
set -euo pipefail

probe() {
  curl --silent --show-error --connect-timeout 8 --max-time 20 --retry 2 "$@"
}

for origin in 'https://admin.evelynvphotography.com' 'https://evp-api-preview.noahveenstra.workers.dev'; do
  printf 'Checking %s\n' "$origin"
  probe --fail "$origin/api/v1/health" | jq -e '.data.status == "ok"' >/dev/null
  sign_in=$(probe --fail --location --max-redirs 4 "$origin/")
  if [[ "$sign_in" != *'autocomplete="username"'* || "$sign_in" != *'autocomplete="current-password"'* ]]; then
    printf 'The admin entry did not return the email/password sign-in.\n' >&2
    exit 1
  fi
  sign_in_headers=$(probe --fail --dump-header - --output /dev/null "$origin/admin/sign-in")
  if ! grep -qiE '^referrer-policy: *same-origin[[:space:]]*$' <<< "$sign_in_headers"; then
    printf 'The sign-in page does not preserve the origin on browser form submissions.\n' >&2
    exit 1
  fi
  headers=$(probe --dump-header - --output /dev/null "$origin/api/v1/admin/session")
  for expected in '^strict-transport-security:.*max-age=[1-9]' +    "^content-security-policy:.*frame-ancestors 'none'" +    '^referrer-policy: *no-referrer' '^x-content-type-options: *nosniff'; do
    if ! grep -qiE "$expected" <<< "$headers"; then
      printf 'Missing required header pattern %s\n' "$expected" >&2
      exit 1
    fi
  done
  for route in session content/pages media/library crm; do
    status=$(probe --output /dev/null --write-out '%{http_code}' "$origin/api/v1/admin/$route")
    if [[ "$status" != 401 ]]; then
      printf 'Signed-out /api/v1/admin/%s returned %s instead of 401.\n' "$route" "$status" >&2
      exit 1
    fi
  done
done

probe --fail --location --max-redirs 4 'https://evelynvphotography.com/' >/dev/null
printf 'The website and both admin origins passed the uptime and access checks.\n'
