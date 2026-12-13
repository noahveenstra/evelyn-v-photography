import { inlineRoute } from './admin/content/inline.ts'
import crm, { crmRoute, isHostedCRM } from './admin/crm/entry.ts'
import { contentRoute } from './admin/content/routes.ts'
import { publicContent } from './public.ts'
import { authenticate } from './auth.ts'
import { adminPasswordRoute } from './admin/password.ts'

export interface Bindings {
  APP_ENV: 'local' | 'preview' | 'production'
  CMS_DB: D1Database
  CRM_DB: D1Database
  ORIGINALS: R2Bucket
  STAGING: R2Bucket
  DERIVATIVES: R2Bucket
  PUBLIC_CONTENT?: 'enabled'
  PUBLIC_SITE_ORIGIN?: string
  ADMIN_ORIGIN?: string
  EDITOR_ORIGIN?: string
  ADMIN_AUTH_MODE?: 'password'
  ACCESS_MFA_POLICY?: string
  ACCESS_ISSUER?: string
  ACCESS_AUDIENCE?: string
  TURNSTILE_SECRET?: string
  RESEND_API_KEY?: string
  CRM_ENABLED?: 'enabled'
  CRM_INTAKE?: 'enabled'
  INQUIRY_ORIGIN?: string
  MAIL?: SendEmail
  INQUIRY_REPLIES?: 'enabled'
  INQUIRY_FROM?: string
  INQUIRY_TO?: string
}

export interface Providers {
  verifyChallenge(token: string): Promise<boolean>
  notifyInquiry(inquiryId: string): Promise<void>
}

type Reply = { data: { status: 'ok' } | { actorId: string, role: 'admin', canPublish: true } } | { error: { code: 'unauthorized' | 'forbidden' | 'unavailable' | 'not_found' | 'method_not_allowed' } }

const api = {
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
    if (url.pathname.startsWith('/api/v1/public/')) {
      try {
        const response = await publicContent(request, env, requestId)
        console.log(JSON.stringify({ requestId, status: response.status }))
        return response
      } catch {
        return respond(503, { error: { code: 'unavailable' } })
      }
    }
    const localHealth = env.APP_ENV === 'local' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    const health = url.pathname === '/api/v1/health'
    if (env.ADMIN_AUTH_MODE === 'password') {
      try {
        if (url.pathname.startsWith('/api/v1/admin/inline/')) return await inlineRoute(request, env, requestId)
        if (['/', '/admin', '/admin/', '/admin/sign-in', '/admin/sign-out'].includes(url.pathname)) {
          const res = await adminPasswordRoute(request, env)
          console.log(JSON.stringify({ requestId, status: res.status }))
          const headers = new Headers(res.headers)
          headers.set('X-Request-Id', requestId)
          return new Response(res.body, { status: res.status, headers })
        }
        if (health) {
          if (request.method !== 'GET') return respond(405, { error: { code: 'method_not_allowed' } }, { Allow: 'GET' })
          await Promise.all([
            env.CMS_DB.prepare('SELECT 1 FROM admins LIMIT 1').first(),
            env.CRM_DB.prepare('SELECT 1 FROM crm_inquiries LIMIT 1').first(),
          ])
          return respond(200, { data: { status: 'ok' } })
        }
      } catch {
        return respond(503, { error: { code: 'unavailable' } })
      }
    }
    if (privateCRM && !localHealth && !isHostedCRM(env, url)) return respond(404, { error: { code: 'not_found' } })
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
        const media = '/api/v1/admin/media'
        if (url.pathname === media || url.pathname.startsWith(media + '/')) {
          const { handleMedia } = await import('./admin/media/index.ts')
          const response = await handleMedia(request, env, auth.actor, requestId)
          console.log(JSON.stringify({ requestId, status: response.status }))
          return response
        }
        const placement = /^\/api\/v1\/admin\/content\/pages\/([a-zA-Z0-9_-]{1,64})\/published\/slots\/([a-zA-Z0-9_-]{1,64}(?::(?:[0-9]|1[0-9]|2[0-3]))?)\/(320|1280)$/.exec(url.pathname)
        if (placement) {
          if (request.method !== 'GET') return respond(405, { error: { code: 'method_not_allowed' } }, { Allow: 'GET' })
          const [, page, slot, size] = placement
          const [sectionId, position] = slot.split(':')
          const approval = await env.CMS_DB.prepare(`
            SELECT json_extract(section.value, ?) AS approval
            FROM content_pages p JOIN content_versions v ON v.page=p.id AND v.revision=p.published,
                 json_each(v.document, '$.sections') section
            WHERE p.id=? AND json_extract(section.value,'$.id')=?`)
            .bind(position === undefined ? '$.photo' : '$.photos[' + position + ']', page, sectionId).first<string>('approval')
          const { readPlacedVariant } = await import('./admin/media/published.ts')
          const image = approval && await readPlacedVariant(env, page, slot, approval, size === '320' ? 320 : 1280)
          if (!image) return respond(404, { error: { code: 'not_found' } })
          console.log(JSON.stringify({ requestId, status: 200 }))
          return new Response(image.body, { headers: { ...image.headers, 'X-Request-Id': requestId } })
        }
        const content = '/api/v1/admin/content'
        if (url.pathname === content || url.pathname.startsWith(content + '/')) {
          const response = await contentRoute(request, env.CMS_DB, auth.actor, requestId, true, !!env.EDITOR_ORIGIN, env.EDITOR_ORIGIN)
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

export default {
  scheduled: api.scheduled,
  async fetch(request: Request, env: Bindings, ctx?: ExecutionContext): Promise<Response> {
    const response = await api.fetch(request, env, ctx)
    const headers = new Headers(response.headers)
    if (new URL(request.url).protocol === 'https:')
      headers.set('Strict-Transport-Security', 'max-age=31536000')
    if (!headers.has('Referrer-Policy'))
      headers.set('Referrer-Policy', 'no-referrer')
    headers.set('X-Content-Type-Options', 'nosniff')
    if (!headers.has('Content-Security-Policy'))
      headers.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
  },
} satisfies ExportedHandler<Bindings>
