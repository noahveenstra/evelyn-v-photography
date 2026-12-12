import { original, siteIds } from './site.ts'
import { workspace, workspaceClient } from './workspace.ts'
import { harness, client } from './ui.ts'
import { key, validDocument, type Document } from './model.ts'

const prefix = '/api/v1/admin/content'
const empty: Document = { schema: 1, sections: [] }

const emptySettings = { schema: 1, sections: [{
  id: 'site', type: 'settings', email: '', phone: '', instagram: '', tiktok: '', pixiesetUrl: '',
}] }

// The foundation router supplies the authenticated actor and generated request ID.
export async function contentRoute(req: Request, db: D1Database, actor: {id:string}, requestId: string, mediaUsage = false, site = false, editorOrigin?: string) {
  const headers = { 'Cache-Control': 'private, no-store', 'X-Request-Id': requestId, 'X-Content-Type-Options': 'nosniff' }
  const data = (value: unknown) => Response.json({ data: value, requestId }, { headers })
  const fail = (status: number, code: string) => Response.json({ error: {code}, requestId }, {status, headers})
  const path = new URL(req.url).pathname
  if (path !== prefix && !path.startsWith(prefix + '/')) return fail(404,'not_found')
  const [route, id, action, ...extra] = path.slice(prefix.length + 1).split('/')
  if (extra.length || (id !== undefined && !key.test(id))) return fail(404,'not_found')
  const sql = (q: string, ...args: (number|string)[]) => db.prepare(q).bind(...args)
  if (req.method === 'GET') {
    if ((route === '' || route === 'client.js') && !id) return new Response(editorOrigin
      ? (route ? workspaceClient : workspace(editorOrigin, new URL(req.url).searchParams.get('page') === 'site-investment'))
      : (route ? client : harness), { headers: {...headers,
      'Content-Type': route ? 'text/javascript' : 'text/html;charset=utf-8',
      ...(route ? {} : { 'Referrer-Policy': 'same-origin' }),
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; connect-src 'self'; img-src 'self'; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'" } })
    if (route !== 'pages') return fail(404,'not_found')
    if (!id) {
      const rows = (await sql('SELECT id,revision,published,dirty FROM content_pages ORDER BY id').all<{id:string}>()).results
      if (!site) return data(rows)
      return data([...siteIds.map(id => rows.find(row => row.id === id) ?? {id, revision:0, dirty:0, published:null}),
        ...rows.filter(row => !siteIds.includes(row.id))])
    }
    if (action === 'history') return data((await sql('SELECT revision,actor,created FROM content_versions WHERE page=? ORDER BY revision DESC',id).all()).results)
    if (action && action !== 'published') return fail(404,'not_found')
    const row = action ? await sql('SELECT v.revision,v.document FROM content_versions v JOIN content_pages p ON p.id=v.page AND p.published=v.revision WHERE p.id=?',id).first()
      : await sql('SELECT revision,dirty,draft AS document FROM content_pages WHERE id=?',id).first()
    if (!row && site && !action && siteIds.includes(id))
      return data({revision:0, document:original(id) ?? emptySettings})
    return row ? data({revision:row.revision, ...(site && !action ? {dirty:row.dirty} : {}), document: JSON.parse(String(row.document))}) : fail(404,'not_found')
  }
  if (req.method !== 'POST') return fail(405,'method_not_allowed')
  if (!req.headers.get('Content-Type')?.startsWith('application/json')) return fail(415,'json_required')
  let input
  try { input = await req.json() as Record<string, unknown> } catch { return fail(400,'invalid_json') }
  if (!input || typeof input !== 'object') return fail(400,'invalid_request')
  const batch: D1PreparedStatement[] = []
  const guard = (predicate: string, ...args: (number|string)[]) => {
    batch.push(sql('INSERT INTO content_guard SELECT CASE WHEN '+predicate+' THEN 1 ELSE 0 END',...args), sql('DELETE FROM content_guard'))
  }
  let audit: string
  if (route === 'publish-all' && !id) {
    const versions = input.revisions
    if (!versions || typeof versions !== 'object' || Array.isArray(versions) ||
        !Object.entries(versions).every(([k,v])=>key.test(k) && Number.isSafeInteger(v) && v > 0)) return fail(400,'invalid_revisions')
    guard('(SELECT count(*) FROM content_pages WHERE dirty=1)=(SELECT count(*) FROM json_each(?)) AND NOT EXISTS (SELECT 1 FROM content_pages p WHERE dirty=1 AND NOT EXISTS (SELECT 1 FROM json_each(?) j WHERE j.key=p.id AND j.value=p.revision))', JSON.stringify(versions), JSON.stringify(versions))
    audit = 'publish-all'
  } else if (route === 'pages' && id) {
    const revision = input.revision
    if (!Number.isSafeInteger(revision) || typeof revision !== 'number' || revision < 0) return fail(400,'invalid_revision')
    audit = action || 'save'
    if (!action && revision === 0) {
      guard('NOT EXISTS(SELECT 1 FROM content_pages WHERE id=?)',id)
    } else {
      guard('EXISTS(SELECT 1 FROM content_pages WHERE id=? AND revision=?)',id,revision)
    }
    if (!action) {
      if (!validDocument(input.document,id)) return fail(400,'invalid_document')
      const doc = JSON.stringify(input.document)
      if (new TextEncoder().encode(doc).length > 750_000) return fail(413,'document_too_large')
      batch.push(revision === 0 ? sql('INSERT INTO content_pages(id,draft) VALUES (?,?)',id,doc)
        : sql('UPDATE content_pages SET draft=?,revision=revision+1,dirty=1 WHERE id=?',doc,id))
    } else if (action === 'restore') {
      if (typeof input.version !== 'number' || !Number.isSafeInteger(input.version)) return fail(400,'invalid_version')
      guard('EXISTS(SELECT 1 FROM content_versions WHERE page=? AND revision=?)',id,input.version)
      batch.push(sql('UPDATE content_pages SET draft=(SELECT document FROM content_versions WHERE page=? AND revision=?),revision=revision+1,dirty=1 WHERE id=?',id,input.version,id))
    } else if (action === 'discard') {
      batch.push(sql('UPDATE content_pages SET draft=COALESCE((SELECT document FROM content_versions WHERE page=id AND revision=published),?),revision=revision+1,dirty=0 WHERE id=?',JSON.stringify(original(id) ?? (id === 'settings' ? emptySettings : empty)),id))
    } else if (action !== 'publish') return fail(404,'not_found')
  } else return fail(404,'not_found')
  if (audit === 'publish' || audit === 'publish-all') {
    const where = id ? 'dirty=1 AND p.id=?' : 'dirty=1'
    const args = id ? [id] : []
    if (id) guard('EXISTS(SELECT 1 FROM content_pages p WHERE '+where+')',...args)
    const sections = " FROM content_pages p,json_each(p.draft,'$.sections') s"
    const photos = `SELECT p.id,json_extract(s.value,'$.id'),json_extract(s.value,'$.photo')${sections}
        WHERE ${where} AND json_extract(s.value,'$.photo') IS NOT NULL
      UNION ALL SELECT p.id,json_extract(s.value,'$.id') || ':' || photo.key,photo.value${sections},
        json_each(s.value,'$.photos') photo WHERE ${where} AND photo.value IS NOT NULL AND photo.value NOT LIKE 'static:%' AND COALESCE(json_extract(s.value,'$.hidden'),0)=0`
    if (mediaUsage) {
      // D's foreign key resolves an immutable active approval in the same commit.
      batch.push(sql('DELETE FROM media_published_usage WHERE page_id IN (SELECT p.id FROM content_pages p WHERE '+where+')',...args),
        sql('INSERT INTO media_published_usage(page_id,slot_id,approval_id) '+photos,...args,...args))
    } else guard('NOT EXISTS('+photos+')',...args,...args)
    batch.push(sql('INSERT INTO content_versions(page,revision,document,actor) SELECT p.id,p.revision,p.draft,? FROM content_pages p WHERE '+where,actor.id,...args),
      sql('UPDATE content_pages AS p SET published=revision, revision=revision+1,dirty=0 WHERE '+where,...args))
  }
  if (id && audit !== 'publish') {
    batch.push(sql('INSERT INTO content_draft_revisions(page,revision,document,actor) SELECT id,revision,draft,? FROM content_pages WHERE id=?',actor.id,id))
  }
  batch.push(sql('INSERT INTO admin_activity(actor_id,action,object_id) VALUES (?,?,?)',actor.id,'content.'+audit,id || 'all'))
  try { await db.batch(batch) } catch (e) {
    if (String(e).includes('content_precondition')) return fail(409,'precondition_failed')
    if (mediaUsage && String(e).includes('FOREIGN KEY constraint failed')) return fail(409,'unresolved_reference')
    throw e
  }
  return data({revision: id ? Number(input.revision)+1 : null})
}
