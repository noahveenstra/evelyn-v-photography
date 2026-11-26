import crm, { crmRoute } from './admin/crm/entry.ts'
import { contentRoute } from './admin/content/routes.ts'
import { authenticate } from './auth.ts'

export interface Bindings {
  APP_ENV: 'local' | 'preview' | 'production'
  CMS_DB: D1Database
  CRM_DB: D1Database
  ORIGINALS: R2Bucket
  STAGING: R2Bucket
  DERIVATIVES: R2Bucket
  ADMIN_ORIGIN?: string
  ACCESS_MFA_POLICY?: string
  ACCESS_ISSUER?: string
  ACCESS_AUDIENCE?: string
  TURNSTILE_SECRET?: string
  RESEND_API_KEY?: string
}

export interface Providers {
  verifyChallenge(token: string): Promise<boolean>
  notifyInquiry(inquiryId: string): Promise<void>
}

type Reply = { data: { status: 'ok' } | { actorId: string, role: 'admin', canPublish: true } } | { error: { code: 'unauthorized' | 'forbidden' | 'unavailable' | 'not_found' | 'method_not_allowed' } }

export default {
  scheduled: crm.scheduled,
  async fetch(request: Request, env: Bindings, ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    const crmAdmin = '/api/v1/admin/crm'
    const privateCRM = url.pathname === '/admin/crm' || url.pathname === crmAdmin ||
      url.pathname.startsWith(crmAdmin + '/')
    if (['/crm/inquiry', '/crm/questionnaire', '/api/v1/crm/inquiry',
      '/api/v1/crm/questionnaire'].includes(url.pathname)) {
      const response = await crm.fetch(request, env, ctx)
      console.log(JSON.stringify({ requestId: response.headers.get('X-Request-Id'), status: response.status }))
      return response
    }
    const requestId = crypto.randomUUID()
    const respond = (status: number, body: Reply, headers = {}) => {
      console.log(JSON.stringify({ requestId, status }))
      return Response.json({ ...body, requestId }, {
        status,
        headers: { 'Cache-Control': 'no-store', 'X-Request-Id': requestId, ...headers }
      })
    }
    const localHealth = env.APP_ENV === 'local' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    const health = url.pathname === '/api/v1/health'
    if (privateCRM && !localHealth) return respond(404, { error: { code: 'not_found' } })
    if (privateCRM || url.pathname.startsWith('/api/v1/admin/') || (health && !localHealth)) {
      try {
        const auth = await authenticate(request, env)
        if (auth.status === 401) return respond(401, { error: { code: 'unauthorized' } })
        if (auth.status === 403) return respond(403, { error: { code: 'forbidden' } })
        if (auth.status !== 200) return respond(503, { error: { code: 'unavailable' } })
        if (privateCRM) {
          const response = await crmRoute(request, env, ctx, auth)
          console.log(JSON.stringify({ requestId: response.headers.get('X-Request-Id'), status: response.status }))
          return response
        }
        if (health) {
          if (request.method !== 'GET') return respond(405, { error: { code: 'method_not_allowed' } }, { Allow: 'GET' })
          return respond(200, { data: { status: 'ok' } })
        }
        const content = '/api/v1/admin/content'
        if (url.pathname === content || url.pathname.startsWith(content + '/')) {
          const response = await contentRoute(request, env.CMS_DB, auth.actor, requestId)
          console.log(JSON.stringify({ requestId, status: response.status }))
          return response
        }
        if (url.pathname !== '/api/v1/admin/session') return respond(404, { error: { code: 'not_found' } })
        if (request.method !== 'GET') return respond(405, { error: { code: 'method_not_allowed' } }, { Allow: 'GET' })
        await env.CMS_DB.prepare(
          "INSERT INTO admin_activity (actor_id, action, object_id) VALUES (?, 'session.read', ?)"
        ).bind(auth.actor.id, auth.actor.id).run()
        return respond(200, { data: { actorId: auth.actor.id, role: 'admin', canPublish: true } })
      } catch {
        return respond(503, { error: { code: 'unavailable' } })
      }
    }
    if (env.APP_ENV !== 'local' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
      return respond(503, { error: { code: 'unavailable' } })
    if (url.pathname !== '/api/v1/health')
      return respond(404, { error: { code: 'not_found' } })
    if (request.method !== 'GET')
      return respond(405, { error: { code: 'method_not_allowed' } }, { Allow: 'GET' })
    return respond(200, { data: { status: 'ok' } })
  }
} satisfies ExportedHandler<Bindings>
