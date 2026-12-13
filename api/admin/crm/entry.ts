import { authenticate } from '../../auth.ts'
import type { Bindings } from '../../worker.ts'
import { domainMail, deliver, queueReply } from './mail.ts'
import { dashboard, exportCsv, mutate } from './admin.ts'
import { drain, intake, localProviders, questionnaire } from './fixtures.ts'
import { Failure, payload, requireValue } from './common.ts'
import { page, inquiryPage } from './ui.ts'
import { hostedProviders } from './providers.ts'

export function isLocalCRM(env: Bindings, url: URL) {
  return env.APP_ENV === 'local' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
}
export function isHostedCRM(env: Bindings, url: URL) {
  return env.CRM_ENABLED === 'enabled' && env.APP_ENV !== 'local' &&
    url.protocol === 'https:' && env.ADMIN_ORIGIN === url.origin
}

export async function crmRoute(
    request: Request,
    env: Bindings,
    ctx?: Pick<ExecutionContext, 'waitUntil'>,
    verified?: Extract<Awaited<ReturnType<typeof authenticate>>, { status: 200 }>,
  ) {
    const requestId = crypto.randomUUID(),
      nonce = crypto.randomUUID()
    const headers = new Headers({
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Request-Id': requestId,
      'Content-Security-Policy':
        "default-src 'none'; script-src 'nonce-" +
        nonce +
        "'; style-src 'nonce-" + nonce +
        "'; img-src 'self'; font-src data:; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
    })
    const json = (data: unknown) =>
      Response.json({ data, requestId }, { headers })
    const html = (admin: boolean) => {
      headers.set('Content-Type', 'text/html; charset=utf-8')
      if (admin) {
        headers.set('Referrer-Policy', 'same-origin')
        headers.set('Content-Security-Policy', headers.get('Content-Security-Policy')!.replace("form-action 'none'", "form-action 'self'"))
      }
      return new Response(page(admin, nonce, env.APP_ENV === 'local'), { headers })
    }
    try {
      const url = new URL(request.url)
      const { origin, pathname, search } = url
      const local = isLocalCRM(env, url)
      requireValue((local || isHostedCRM(env, url)) && !search, 404, 'not_found')
      const db = env.CRM_DB
      const providers = local ? localProviders(db) : hostedProviders(env)
      const base = '/api/v1/admin/crm'
      const isIntake = pathname === '/api/v1/crm/inquiry'
      const requestOrigin = request.headers.get('Origin')
      const intakeOrigin = local ? origin : env.INQUIRY_ORIGIN ?? origin
      if (isIntake && !local) {
        headers.set('Vary', 'Origin')
        if (providers && requestOrigin === intakeOrigin) {
          headers.set('Access-Control-Allow-Origin', intakeOrigin)
          if (request.method === 'OPTIONS') {
            headers.set('Access-Control-Allow-Methods', 'POST')
            headers.set('Access-Control-Allow-Headers', 'Content-Type')
            return new Response(null, { status: 204, headers })
          }
        }
      }
      if (
        pathname === '/admin/crm' ||
        pathname === base ||
        pathname.startsWith(base + '/')
      ) {
        const auth = verified ?? await authenticate(request, env)
        requireValue(
          auth.status === 200,
          auth.status,
          auth.status === 401
            ? 'unauthorized'
            : auth.status === 403
              ? 'forbidden'
              : 'unavailable',
        )
        if (pathname === '/admin/crm' && request.method === 'GET')
          return html(true)
        if (pathname === base && request.method === 'GET')
          return json({
            ...await dashboard(db),
            ...(domainMail(env) && {
              sender: env.INQUIRY_FROM, replies: env.INQUIRY_REPLIES === 'enabled',
              mail: (await db.prepare(`SELECT inquiry_id,kind,body,created_at,
                CASE WHEN message_id IS NOT NULL THEN 'Sent' WHEN attempts>=8 THEN 'Failed' ELSE 'Queued' END AS status
                FROM crm_mail ORDER BY rowid`).all()).results,
            }),
          })
        const photo = /^\/api\/v1\/admin\/crm\/photos\/([a-f0-9-]{36})\/([0-2])$/.exec(pathname)
        if (photo && request.method === 'GET') {
          const bytes = await db.prepare('SELECT photo FROM crm_inquiry_photos WHERE inquiry_id=? AND position=?')
            .bind(photo[1], Number(photo[2])).first<number[] | ArrayBuffer>('photo')
          requireValue(bytes, 404, 'not_found')
          headers.set('Content-Type', 'image/jpeg')
          return new Response(Array.isArray(bytes) ? Uint8Array.from(bytes) : bytes, { headers })
        }
        if (pathname === base + '/export' && request.method === 'GET') {
          headers.set('Content-Type', 'text/csv; charset=utf-8')
          headers.set(
            'Content-Disposition',
            local ? 'attachment; filename="fixture-crm.csv"' : 'attachment; filename="evelyn-v-photography-crm.csv"',
          )
          return new Response(await exportCsv(db, auth.actor.id), { headers })
        }
        requireValue(request.method === 'POST', 405, 'method_not_allowed')
        const data = await payload(request)
        if (pathname === base + '/reply') {
          requireValue(requestOrigin === origin, 403, 'forbidden')
          const result = await queueReply(env, auth.actor.id, data)
          ctx?.waitUntil(deliver(env))
          return json(result)
        }
        if (pathname === base + '/outbox') {
          requireValue(providers, 503, 'notifications_unavailable')
          return json(await drain(db, providers))
        }
        return json(
          await mutate(
            db,
            auth.actor.id,
            pathname.slice(base.length + 1),
            data,
            local,
          ),
        )
      }
      if (pathname === '/crm/inquiry' && request.method === 'GET') {
        requireValue(local, 404, 'not_found')
        headers.set('Content-Type', 'text/html; charset=utf-8')
        return new Response(inquiryPage(nonce), { headers })
      }
      if (pathname === '/crm/questionnaire' && request.method === 'GET')
        return html(false)
      if (request.method === 'POST')
        requireValue(requestOrigin === (isIntake ? intakeOrigin : origin), 403, 'forbidden')
      if (isIntake && request.method === 'POST') {
        requireValue(providers, 404, 'not_found')
        const result = await intake(db, providers, await payload(request, 800000), local, domainMail(env))
        ctx?.waitUntil(domainMail(env) ? deliver(env) : drain(db, providers))
        return json(result)
      }
      if (
        pathname === '/api/v1/crm/questionnaire' &&
        ['GET', 'POST'].includes(request.method)
      )
        return json(
          await questionnaire(
            db,
            request,
            request.method === 'POST' ? await payload(request) : {},
          ),
        )
      throw new Failure(404, 'not_found')
    } catch (error) {
      const fail =
        error instanceof Failure ? error : new Failure(503, 'unavailable')
      return Response.json(
        { requestId, error: { code: fail.code } },
        { status: fail.status, headers },
      )
    }
  }

export default {
  fetch: crmRoute,
  async scheduled(_event: ScheduledController, env: Bindings) {
    if (domainMail(env)) await deliver(env, 10)
    else if (env.APP_ENV === 'local')
      await drain(env.CRM_DB, localProviders(env.CRM_DB))
    else if (env.CRM_ENABLED === 'enabled') {
      const providers = hostedProviders(env)
      if (providers) await drain(env.CRM_DB, providers)
    }
  },
}
