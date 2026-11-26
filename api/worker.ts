export interface Bindings {
  APP_ENV: 'local' | 'preview' | 'production'
  CMS_DB: D1Database
  CRM_DB: D1Database
  ORIGINALS: R2Bucket
  STAGING: R2Bucket
  DERIVATIVES: R2Bucket
  ACCESS_ISSUER?: string
  ACCESS_AUDIENCE?: string
  TURNSTILE_SECRET?: string
  RESEND_API_KEY?: string
}

export interface Providers {
  verifyChallenge(token: string): Promise<boolean>
  notifyInquiry(inquiryId: string): Promise<void>
}

type Reply = { data: { status: 'ok' } } | { error: { code: 'unavailable' | 'not_found' | 'method_not_allowed' } }

export default {
  async fetch(request: Request, env: Bindings): Promise<Response> {
    const requestId = crypto.randomUUID()
    const url = new URL(request.url)
    const respond = (status: number, body: Reply, headers = {}) => {
      console.log(JSON.stringify({ requestId, status }))
      return Response.json({ ...body, requestId }, {
        status,
        headers: { 'Cache-Control': 'no-store', 'X-Request-Id': requestId, ...headers }
      })
    }
    // Until the Access verification middleware is integrated, remote requests fail closed.
    if (env.APP_ENV !== 'local' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
      return respond(503, { error: { code: 'unavailable' } })
    if (url.pathname !== '/api/v1/health')
      return respond(404, { error: { code: 'not_found' } })
    if (request.method !== 'GET')
      return respond(405, { error: { code: 'method_not_allowed' } }, { Allow: 'GET' })
    return respond(200, { data: { status: 'ok' } })
  }
} satisfies ExportedHandler<Bindings>
