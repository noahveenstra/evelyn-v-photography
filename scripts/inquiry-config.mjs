// Only the public widget key and the exact API origin belong in website assets.
const origin = process.env.INQUIRY_API_ORIGIN || ''
const siteKey = process.env.TURNSTILE_SITE_KEY || ''
if (origin || siteKey) {
  if (!/^https:\/\/[a-z0-9.-]+$/.test(origin) || new URL(origin).origin !== origin ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(siteKey)) {
    throw Error('Set both INQUIRY_API_ORIGIN (exact HTTPS origin) and TURNSTILE_SITE_KEY.')
  }
}

export const inquiryConfig = origin ? `data-api="${origin}" data-sitekey="${siteKey}"` : ''
export const inquiryOrigin = origin
export const challengeOrigin = origin ? 'https://challenges.cloudflare.com' : ''
