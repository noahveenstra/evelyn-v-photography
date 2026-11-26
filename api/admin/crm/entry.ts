import { authenticate } from '../../auth.ts'
import type { Bindings } from '../../worker.ts'
import { dashboard, exportCsv, mutate } from './admin.ts'
import { drain, intake, localProviders, questionnaire } from './fixtures.ts'
import { Failure, payload, requireValue } from './common.ts'
import { page, inquiryPage } from './ui.ts'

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
        "'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
    })
    const json = (data: unknown) =>
      Response.json({ data, requestId }, { headers })
    const html = (admin: boolean) => {
      headers.set('Content-Type', 'text/html; charset=utf-8')
      return new Response(page(admin, nonce), { headers })
    }
    try {
      const { hostname, origin, pathname, search } = new URL(request.url)
      requireValue(
        env.APP_ENV === 'local' &&
          ['localhost', '127.0.0.1', '[::1]'].includes(hostname) &&
          !search,
        404,
        'not_found',
      )
      const db = env.CRM_DB,
        providers = localProviders(db)
      const base = '/api/v1/admin/crm'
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
          return json(await dashboard(db))
        if (pathname === base + '/export' && request.method === 'GET') {
          headers.set('Content-Type', 'text/csv; charset=utf-8')
          headers.set(
            'Content-Disposition',
            'attachment; filename="fixture-crm.csv"',
          )
          return new Response(await exportCsv(db, auth.actor.id), { headers })
        }
        requireValue(request.method === 'POST', 405, 'method_not_allowed')
        const data = await payload(request)
        if (pathname === base + '/outbox')
          return json(await drain(db, providers))
        return json(
          await mutate(
            db,
            auth.actor.id,
            pathname.slice(base.length + 1),
            data,
          ),
        )
      }
      if (pathname === '/crm/inquiry' && request.method === 'GET') {
        headers.set('Content-Type', 'text/html; charset=utf-8')
        return new Response(inquiryPage(nonce), { headers })
      }
      if (pathname === '/crm/questionnaire' && request.method === 'GET')
        return html(false)
      if (request.method === 'POST')
        requireValue(request.headers.get('Origin') === origin, 403, 'forbidden')
      if (pathname === '/api/v1/crm/inquiry' && request.method === 'POST') {
        const result = await intake(db, providers, await payload(request))
        ctx?.waitUntil(drain(db, providers))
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
    if (env.APP_ENV === 'local')
      await drain(env.CRM_DB, localProviders(env.CRM_DB))
  },
}
