import { harness, client } from './ui.ts'

const prefix = '/api/v1/admin/content'
const key = /^[a-zA-Z0-9_-]{1,64}$/
type Section = { id: string, type: 'copy', headline: string, body: string, photo: string | null }
type Document = { schema: 1, sections: Section[] }
const empty: Document = { schema: 1, sections: [] }

function valid(doc: Document) {
  if (!doc || Object.keys(doc).length !== 2 || doc.schema !== 1 || !Array.isArray(doc.sections) || doc.sections.length > 64) return false
  const ids = new Set<string>()
  for (const s of doc.sections) {
    if (!s || Object.keys(s).length !== 5 || typeof s.id !== 'string' || !key.test(s.id) || ids.has(s.id) ||
        s.type !== 'copy' || typeof s.headline !== 'string' || s.headline.length > 240 ||
        typeof s.body !== 'string' || s.body.length > 8000 ||
        !(s.photo === null || typeof s.photo === 'string' && key.test(s.photo))) return false
    ids.add(s.id)
  }
  return true
}

// The foundation router supplies the authenticated actor and generated request ID.
export async function contentRoute(req: Request, db: D1Database, actor: {id:string}, requestId: string, mediaUsage = false) {
  const headers = { 'Cache-Control': 'private, no-store', 'X-Request-Id': requestId, 'X-Content-Type-Options': 'nosniff' }
  const data = (value: unknown) => Response.json({ data: value, requestId }, { headers })
  const fail = (status: number, code: string) => Response.json({ error: {code}, requestId }, {status, headers})
  const path = new URL(req.url).pathname
  if (path !== prefix && !path.startsWith(prefix + '/')) return fail(404,'not_found')
  const [route, id, action, ...extra] = path.slice(prefix.length + 1).split('/')
  if (extra.length || (id !== undefined && !key.test(id))) return fail(404,'not_found')
  const sql = (q: string, ...args: (number|string)[]) => db.prepare(q).bind(...args)
  if (req.method === 'GET') {
    if ((route === '' || route === 'client.js') && !id) return new Response(route ? client : harness, { headers: {...headers,
      'Content-Type': route ? 'text/javascript' : 'text/html;charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; connect-src 'self'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'" } })
    if (route !== 'pages') return fail(404,'not_found')
    if (!id) return data((await sql('SELECT id,revision,published,dirty FROM content_pages ORDER BY id').all()).results)
    if (action === 'history') return data((await sql('SELECT revision,actor,created FROM content_versions WHERE page=? ORDER BY revision DESC',id).all()).results)
    if (action && action !== 'published') return fail(404,'not_found')
    const row = action ? await sql('SELECT v.revision,v.document FROM content_versions v JOIN content_pages p ON p.id=v.page AND p.published=v.revision WHERE p.id=?',id).first()
      : await sql('SELECT revision,draft AS document FROM content_pages WHERE id=?',id).first()
    return row ? data({...row, document: JSON.parse(String(row.document))}) : fail(404,'not_found')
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
      if (!valid(input.document as Document)) return fail(400,'invalid_document')
      const doc = JSON.stringify(input.document)
      batch.push(revision === 0 ? sql('INSERT INTO content_pages(id,draft) VALUES (?,?)',id,doc)
        : sql('UPDATE content_pages SET draft=?,revision=revision+1,dirty=1 WHERE id=?',doc,id))
    } else if (action === 'restore') {
      if (typeof input.version !== 'number' || !Number.isSafeInteger(input.version)) return fail(400,'invalid_version')
      guard('EXISTS(SELECT 1 FROM content_versions WHERE page=? AND revision=?)',id,input.version)
      batch.push(sql('UPDATE content_pages SET draft=(SELECT document FROM content_versions WHERE page=? AND revision=?),revision=revision+1,dirty=1 WHERE id=?',id,input.version,id))
    } else if (action === 'discard') {
      batch.push(sql('UPDATE content_pages SET draft=COALESCE((SELECT document FROM content_versions WHERE page=id AND revision=published),?),revision=revision+1,dirty=0 WHERE id=?',JSON.stringify(empty),id))
    } else if (action !== 'publish') return fail(404,'not_found')
  } else return fail(404,'not_found')
  if (audit === 'publish' || audit === 'publish-all') {
    const where = id ? 'dirty=1 AND p.id=?' : 'dirty=1'
    const args = id ? [id] : []
    if (id) guard('EXISTS(SELECT 1 FROM content_pages p WHERE '+where+')',...args)
    const photos = " FROM content_pages p,json_each(p.draft,'$.sections') s WHERE "+where+" AND json_extract(s.value,'$.photo') IS NOT NULL"
    if (mediaUsage) {
      // D's foreign key resolves an immutable active approval in the same commit.
      batch.push(sql('DELETE FROM media_published_usage WHERE page_id IN (SELECT p.id FROM content_pages p WHERE '+where+')',...args),
        sql("INSERT INTO media_published_usage(page_id,slot_id,approval_id) SELECT p.id,json_extract(s.value,'$.id'),json_extract(s.value,'$.photo')"+photos,...args))
    } else guard('NOT EXISTS(SELECT 1'+photos+')',...args)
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
