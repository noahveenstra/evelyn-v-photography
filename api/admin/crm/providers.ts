import { domainMail } from './mail.ts'
import type { Bindings, Providers } from '../../worker.ts'

/** Hosted delivery does not reuse the synthetic provider or send client data to Resend. */
export function hostedProviders(env: Bindings): Providers | null {
  if (env.CRM_INTAKE !== 'enabled' || !env.ADMIN_ORIGIN || !env.TURNSTILE_SECRET ||
      (!domainMail(env) && !env.RESEND_API_KEY) || !env.INQUIRY_FROM || !env.INQUIRY_TO) return null
  const hostname = new URL(env.INQUIRY_ORIGIN ?? env.ADMIN_ORIGIN).hostname
  return {
    async verifyChallenge(token) {
      try {
        const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
          method: 'POST',
          body: new URLSearchParams({ secret: env.TURNSTILE_SECRET!, response: token }),
          signal: AbortSignal.timeout(5_000),
        })
        if (!response.ok) return false
        const result = await response.json<{success?: boolean, hostname?: string, action?: string}>()
        return result.success === true && result.hostname === hostname && result.action === 'evp-inquiry'
      } catch {
        return false
      }
    },
    async notifyInquiry(inquiryId) {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + env.RESEND_API_KEY,
          'Content-Type': 'application/json',
          'Idempotency-Key': 'evp-inquiry/' + inquiryId,
        },
        body: JSON.stringify({
          from: env.INQUIRY_FROM,
          to: [env.INQUIRY_TO],
          subject: 'New Evelyn V Photography inquiry',
          text: 'Sign in to review your new inquiry. ' + env.ADMIN_ORIGIN + '/admin/crm',
        }),
        signal: AbortSignal.timeout(5_000),
      })
      if (!response.ok) throw new Error('Inquiry notification failed')
    },
  }
}
