import type { Bindings } from '../../worker.ts'
import { authenticatePassword } from '../password.ts'
import { contentRoute } from './routes.ts'
import { photographs, siteIds } from './site.ts'

// The custom domain is same-site, cross-origin. The host-only session cookie
// never leaves the admin host. Only the listed editing operations opt into CORS.
export async function inlineRoute(request: Request, env: Bindings, requestId: string) {
  const origin = request.headers.get('Origin')
  const url = new URL(request.url)
  if (!origin || origin !== env.EDITOR_ORIGIN || url.origin !== env.ADMIN_ORIGIN)
    return new Response(null, {status:403})
  const headers = new Headers({
    'Cache-Control': 'private, no-store', 'Vary': 'Origin',
    'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type',
    'X-Content-Type-Options': 'nosniff', 'X-Request-Id': requestId,
  })
  const empty = (status: number) => new Response(null, { status, headers })
  if (request.method === 'OPTIONS') return empty(204)
  const path = url.pathname.slice('/api/v1/admin/inline/'.length)
  const read = request.method === 'GET'
  if (!read && (request.method !== 'POST' || request.headers.get('Content-Type') !== 'application/json')) return empty(403)
  const auth = await authenticatePassword(request, env, origin)
  if (auth.status !== 200) return empty(auth.status)
  if (read && path === 'session') return Response.json({ data: true }, { headers })
  if (read && path === 'photos') {
    const rows = await env.CMS_DB.prepare('SELECT p.id,p.alt FROM media_approvals p JOIN media_assets a ON a.id=p.asset_id AND a.render_id=p.render_id AND a.alt=p.alt AND a.caption=p.caption AND a.focal=p.focal ORDER BY p.alt,p.id').all()
    const originals = Object.entries(photographs).map(([id,alt]) => ({ id, alt }))
    return Response.json({ data: [...rows.results, ...originals] }, { headers })
  }
  const image = /^photos\/([\w-]{1,64})\/(320|1280)$/.exec(path)
  if (read && image) {
    const approval = await env.CMS_DB.prepare('SELECT id FROM media_approvals WHERE id=?').bind(image[1]).first()
    if (!approval) return empty(404)
    const object = await env.DERIVATIVES.get(image[1] + '/' + image[2] + '.png')
    if (!object) return empty(404)
    headers.set('Content-Type', 'image/png')
    return new Response(object.body, { headers })
  }
  const page = /^pages\/([\w-]+)(\/publish)?$/.exec(path)
  if (!page || !siteIds.includes(page[1]) || (read && page[2])) return empty(404)
  url.pathname = '/api/v1/admin/content/' + path
  const response = await contentRoute(new Request(url, request), env.CMS_DB, auth.actor, requestId, true, true)
  headers.set('Content-Type', 'application/json')
  return new Response(response.body, { status: response.status, headers })
}
