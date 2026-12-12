import type { Bindings } from './worker.ts'

const prefix = '/api/v1/public/'
const pagePattern = /^pages\/([a-zA-Z0-9_-]{1,64})$/
const mediaPattern = /^media\/([a-zA-Z0-9_-]{1,64})\/(320|1280)$/

export async function publicContent(request: Request, env: Bindings, requestId: string) {
  const headers = new Headers({
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
    'X-Content-Type-Options': 'nosniff',
    'X-Request-Id': requestId,
  })
  const origin = request.headers.get('Origin')
  if (origin && origin === env.PUBLIC_SITE_ORIGIN) headers.set('Access-Control-Allow-Origin', origin)
  const error = (status: number, code: string) => Response.json({ error: { code }, requestId }, { status, headers })

  // Only synthetic content belongs in the isolated preview before the public cutover.
  if (env.PUBLIC_CONTENT !== 'enabled' || !['preview', 'local'].includes(env.APP_ENV))
    return error(404, 'not_found')
  if (request.method !== 'GET') {
    headers.set('Allow', 'GET')
    return error(405, 'method_not_allowed')
  }

  return published(request, env, requestId, headers)
}

// Shared by the isolated public fixture and the private service binding.
export async function published(request: Request, env: Bindings, requestId: string, headers: Headers) {
  const error = (status: number, code: string) => Response.json({ error: { code }, requestId }, { status, headers })
  const path = new URL(request.url).pathname.slice(prefix.length)
  const page = pagePattern.exec(path)?.[1]
  if (page) {
    // Read the snapshot and its current photo metadata from the same D1 transaction.
    const [pages, photos] = await env.CMS_DB.batch<Record<string, unknown>>([
      env.CMS_DB.prepare(`SELECT v.revision,v.document FROM content_pages p
        JOIN content_versions v ON v.page=p.id AND v.revision=p.published WHERE p.id=?`).bind(page),
      env.CMS_DB.prepare(`SELECT u.slot_id AS slot, a.id AS approvalId,a.alt,a.caption,a.focal
        FROM media_published_usage u JOIN media_approvals a ON a.id=u.approval_id
        WHERE u.page_id=? ORDER BY u.slot_id`).bind(page),
    ])
    const row = pages.results[0]
    if (!row) return error(404, 'not_found')
    headers.set('Cache-Control', 'public, max-age=60')
    headers.set('X-Robots-Tag', 'noindex')
    const document = JSON.parse(String(row.document))
    document.sections = document.sections.map((section: Record<string, unknown>) =>
      section.hidden ? { type: section.type, id: section.id, hidden: true } : section)
    return Response.json({ data: { revision: row.revision, document, photos: photos.results }, requestId }, { headers })
  }

  const image = mediaPattern.exec(path)
  if (image) {
    const [, approval, size] = image
    const placement = await env.CMS_DB.prepare(`SELECT 1 FROM media_approvals a JOIN media_published_usage u ON u.approval_id=a.id
      JOIN content_pages p ON p.id=u.page_id WHERE a.id=? AND p.published IS NOT NULL LIMIT 1`).bind(approval).first()
    if (!placement) return error(404, 'not_found')
    const object = await env.DERIVATIVES.get(approval + '/' + size + '.png')
    if (!object) return error(404, 'not_found')
    headers.set('Content-Type', 'image/png')
    headers.set('X-Robots-Tag', 'noindex')
    return new Response(object.body, { headers })
  }

  return error(404, 'not_found')
}
