import type { Bindings } from '../../worker.ts'
import { MediaInput, render, sizes } from './render.ts'
import { retainSource } from './source.ts'
import { photographs } from '../content/site.ts'
import library from './library.html'
import { studioEnd, studioStart, studioStyles } from '../studio.ts'

const prefix = '/api/v1/admin/media'
type Env = Pick<Bindings, 'CMS_DB' | 'ORIGINALS' | 'STAGING' | 'DERIVATIVES'>
type Asset = {
  id: string
  working_key?: string
  checksum: string
  width: number
  height: number
  name: string
  revision: number
  crop: string
  focal: string
  render_id: string
  alt: string
  caption: string
  favorite: number
  rating: number | null
}
type Input = Record<string, unknown>
const assetQuery =
  'SELECT a.*, p.id AS approval_id, p.alt AS approved_alt FROM media_assets a LEFT JOIN media_approvals p ON p.asset_id=a.id AND p.render_id=a.render_id AND p.alt=a.alt AND p.caption=a.caption AND p.focal=a.focal'
const key = (id: string, size: number) => id + '/' + size + '.png'
function clean(value: unknown, max: number) {
  if (typeof value !== 'string' || value.length > max) throw new MediaInput()
  return value.trim()
}
function coords(value: unknown, count: number): number[] {
  if (
    !Array.isArray(value) ||
    value.length !== count ||
    value.some(
      (n) => typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 1,
    )
  )
    throw new MediaInput()
  if (
    count === 4 &&
    (!value[2] ||
      !value[3] ||
      value[0] + value[2] > 1 ||
      value[1] + value[3] > 1)
  )
    throw new MediaInput()
  return value
}
async function bounded(request: Request, limit: number) {
  const reader = request.body?.getReader()
  if (!reader) throw new MediaInput()
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let length = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    length += value.length
    if (length > limit) {
      await reader.cancel()
      throw new MediaInput()
    }
    chunks.push(new Uint8Array(value))
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer())
}
async function input(request: Request): Promise<Input> {
  const bytes = await bounded(request, 16384)
  try {
    const value = JSON.parse(new TextDecoder().decode(bytes))
    if (!value || typeof value !== 'object' || Array.isArray(value))
      throw new MediaInput()
    return value
  } catch {
    throw new MediaInput()
  }
}
async function stage(env: Env, bytes: Uint8Array, crop: number[], id: string, prepared=false) {
  const result = await render(bytes, crop, prepared)
  for (const output of result.outputs)
    await env.STAGING.put(key(id, output.size), output.bytes)
  return result
}

// Called only inside the shared authenticated admin dispatch. No public route.
export async function handleMedia(
  request: Request,
  env: Env,
  actor: { id: string },
  requestId: string,
) {
  const url = new URL(request.url),
    path = url.pathname.slice(prefix.length),
    method = request.method
  const headers = {
    'Cache-Control': 'private, no-store',
    'X-Request-Id': requestId,
    'X-Content-Type-Options': 'nosniff',
  }
  const reply = (data: unknown, status = 200) =>
    Response.json({ data, requestId }, { status, headers })
  const error = (code: string, status: number) =>
    Response.json({ error: { code }, requestId }, { status, headers })
  const db = env.CMS_DB
  const sql = (q: string, ...args: (string | number | null)[]) =>
    db.prepare(q).bind(...args)
  const audit = (action: string, id: string) =>
    sql(
      'INSERT INTO admin_activity(actor_id,action,object_id) VALUES (?,?,?)',
      actor.id,
      'media.' + action,
      id,
    )
  // Snapshots stay immutable: later edits create a new selection without changing
  // images already referenced by a draft or published page.
  const ready = async (id: string) => {
    const asset = await sql(assetQuery + ' WHERE a.id=?', id).first<Asset & { approval_id: string | null }>()
    if (!asset) throw new Error('missing_asset')
    if (asset.approval_id) return asset.approval_id
    const approval = crypto.randomUUID()
    try {
      for (const size of sizes) {
        const object = await env.STAGING.get(key(asset.render_id, size))
        if (!object) throw new Error('missing_variant')
        await env.DERIVATIVES.put(key(approval, size), await object.arrayBuffer())
      }
      await db.batch([
        sql('INSERT INTO media_write_guard SELECT EXISTS(SELECT 1 FROM media_assets WHERE id=? AND revision=?)', id, asset.revision),
        db.prepare('DELETE FROM media_write_guard'),
        sql('INSERT INTO media_approvals VALUES(?,?,?,?,?,?)', approval, id, asset.render_id, asset.alt, asset.caption, asset.focal),
        audit('ready', id),
      ])
      return approval
    } catch (error) {
      await env.DERIVATIVES.delete(sizes.map(size => key(approval, size)))
      // A concurrent upload/readiness request may have completed the same version.
      const current = await sql(assetQuery + ' WHERE a.id=?', id).first<{ approval_id: string | null }>()
      if (current?.approval_id) return current.approval_id
      throw error
    }
  }
  try {
    if (method === 'POST' && path === '/ready') {
      const pending = await db.prepare(assetQuery + ' WHERE p.id IS NULL ORDER BY a.rowid LIMIT 10').all<Asset>()
      for (const asset of pending.results) await ready(asset.id)
      const remaining = await db.prepare('SELECT count(*) n FROM (' + assetQuery + ' WHERE p.id IS NULL)').first<number>('n')
      return reply({ prepared: pending.results.length, remaining })
    }
    const original = /^\/studio-preview\/([\w-]+\.(?:webp|jpg))$/.exec(path)
    if (method === 'GET' && original && Object.hasOwn(photographs, 'static:' + original[1])) {
      const thumb = await env.DERIVATIVES.get('studio-previews/' + original[1] + '.webp')
      if (!thumb) return error('not_found', 404)
      return new Response(thumb.body, { headers: { ...headers, 'Content-Type': 'image/webp' } })
    }
    const preview = /^\/approved-preview\/([a-zA-Z0-9_-]{1,64})$/.exec(path)
    if (method === 'GET' && preview) {
      const approval = await sql('SELECT id FROM media_approvals WHERE id=?', preview[1]).first<string>('id')
      if (!approval) return error('not_found', 404)
      const image = await env.DERIVATIVES.get(key(approval, 1280))
      if (!image) return error('unavailable', 503)
      return new Response(image.body, { headers: { ...headers, 'Content-Type': 'image/png' } })
    }
    if (method === 'GET' && path === '/library') {
      const nonce = crypto.randomUUID()
      const html = library.replace('<style>', () => '<style nonce="' + nonce + '">' + studioStyles)
        .replace('<script>', '<script nonce="' + nonce + '">')
        .replace('<!--studio-start-->', studioStart('photos'))
        .replace('<!--studio-end-->', studioEnd)
      return new Response(html, {
        headers: {
          ...headers,
          'Content-Type': 'text/html;charset=utf-8',
          'Referrer-Policy': 'same-origin',
          'Content-Security-Policy': "default-src 'none'; script-src 'nonce-" + nonce +
            "'; style-src 'nonce-" + nonce + "'; font-src data:; img-src 'self' blob: data:; connect-src 'self'; " +
            "form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
        },
      })
    }
    if (method === 'GET' && !path) {
      const [assets, groups, members, usage] = await db.batch([
        db.prepare(assetQuery + ' ORDER BY a.rowid DESC'),
        db.prepare('SELECT * FROM media_groups ORDER BY name'),
        db.prepare('SELECT * FROM media_members ORDER BY position,asset_id'),
        db.prepare(
          'SELECT u.*,p.asset_id FROM media_published_usage u JOIN media_approvals p ON p.id=u.approval_id',
        ),
      ])
      return reply({
        assets: assets.results,
        groups: groups.results,
        members: members.results,
        usage: usage.results,
      })
    }
    const source = /^\/source\/([a-f0-9]{64})$/.exec(path)
    if (method === 'POST' && source) {
      const existing = await sql(
        'SELECT id FROM media_assets WHERE checksum=?',
        source[1],
      ).first<{ id: string }>()
      const dimensions = await retainSource(request, env, source[1], Boolean(existing))
      if (existing) await ready(existing.id)
      return reply(existing ? { ...existing, duplicate: true } : dimensions)
    }
    const prepared = /^\/prepared\/([a-f0-9]{64})$/.exec(path)
    if (method === 'POST' && (path === '/upload' || prepared)) {
      if (
        request.headers.get('Content-Type') !==
        (prepared ? 'application/octet-stream' : 'image/jpeg')
      )
        return error('unsupported_type', 415)
      const bytes = await bounded(
        request,
        prepared ? 8 + 1600 * 1600 * 4 : 8 * 1024 * 1024,
      )
      const hash =
        prepared?.[1] ??
        Array.from(
          new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
          (n) => n.toString(16).padStart(2, '0'),
        ).join('')
      const existing = () =>
        sql('SELECT id FROM media_assets WHERE checksum=?', hash).first<{
          id: string
        }>()
      const found = await existing()
      if (found) {
        await ready(found.id)
        return reply({ ...found, duplicate: true })
      }
      const id = crypto.randomUUID(),
        name = clean(url.searchParams.get('name') ?? 'Photo', 180)
      const renderId = prepared ? id : hash
      if (prepared) {
        const metadata = (await env.ORIGINALS.head(hash))?.customMetadata
        if (metadata?.prepared !== '1') return error('missing_source', 409)
        const width = Number(metadata.width),
          height = Number(metadata.height)
        const scale = Math.min(1, 1600 / Math.max(width, height))
        const expected = [width, height]
          .map((n) => Math.max(1, Math.round(n * scale)))
          .sort((a, b) => a - b)
        if (bytes.length < 8) throw new MediaInput()
        const header = new DataView(bytes.buffer, bytes.byteOffset, 8)
        const actual = [header.getUint32(0), header.getUint32(4)].sort(
          (a, b) => a - b,
        )
        if (actual[0] !== expected[0] || actual[1] !== expected[1])
          throw new MediaInput()
      }
      const result = await stage(
        env,
        bytes,
        [0, 0, 1, 1],
        renderId,
        Boolean(prepared),
      )
      const workingKey = 'working/' + id + '.rgba'
      if (prepared) await env.STAGING.put(workingKey, bytes)
      else await env.ORIGINALS.put(hash, bytes)
      try {
        await db.batch([
          sql(
            'INSERT INTO media_assets(id,checksum,name,width,height,render_id,working_key) VALUES(?,?,?,?,?,?,?)',
            id,
            hash,
            name,
            result.width,
            result.height,
            renderId,
            prepared ? workingKey : null,
          ),
          audit('upload', id),
        ])
      } catch (e) {
        const winner = await existing()
        if (winner) {
          await ready(winner.id)
          return reply({ ...winner, duplicate: true })
        }
        throw e
      }
      await ready(id)
      return reply({ id, duplicate: false }, 201)
    }
    if (method === 'POST' && path === '/groups') {
      const body = await input(request),
        name = clean(body.name, 100),
        kind = body.kind
      if (!name || (kind !== 'collection' && kind !== 'category'))
        throw new MediaInput()
      const id = crypto.randomUUID()
      await db.batch([
        sql('INSERT INTO media_groups VALUES(?,?,?)', id, kind, name),
        audit('group.create', id),
      ])
      return reply({ id }, 201)
    }
    if (method === 'POST' && path === '/reorder') {
      const body = await input(request),
        group = clean(body.group, 64)
      const { before, order } = body
      if (
        !Array.isArray(before) ||
        !Array.isArray(order) ||
        !before.length ||
        before.length > 150 ||
        before.length !== order.length ||
        new Set(order).size !== order.length ||
        order.some((id) => typeof id !== 'string' || !before.includes(id))
      )
        throw new MediaInput()
      const ordered =
        'SELECT asset_id FROM media_members WHERE group_id=? ORDER BY position,asset_id'
      await db.batch([
        sql(
          'INSERT INTO media_write_guard SELECT (SELECT json_group_array(asset_id) FROM (' +
            ordered +
            '))=?',
          group,
          JSON.stringify(before),
        ),
        db.prepare('DELETE FROM media_write_guard'),
        ...order.map((id, i) =>
          sql(
            'UPDATE media_members SET position=? WHERE group_id=? AND asset_id=?',
            i,
            group,
            id,
          ),
        ),
        audit('group.reorder', group),
      ])
      return reply({ id: group })
    }
    const [, id, op, arg, extra] = path.split('/')
    if (!id || extra !== undefined) return error('not_found', 404)
    const asset = await sql(assetQuery + ' WHERE a.id=?', id).first<
      Asset & { approval_id: string | null }
    >()
    if (!asset) return error('not_found', 404)
    if (
      method === 'GET' &&
      op === 'preview' &&
      sizes.some((size) => String(size) === arg)
    ) {
      const object = await env.STAGING.get(key(asset.render_id, Number(arg)))
      if (!object) return error('unavailable', 503)
      return new Response(object.body, {
        headers: { ...headers, 'Content-Type': 'image/png' },
      })
    }
    if (method !== 'POST' || arg !== undefined)
      return error('method_not_allowed', 405)
    const body = await input(request)
    if (body.revision !== asset.revision) return error('conflict', 409)
    const statements = [
      sql(
        'INSERT INTO media_write_guard SELECT EXISTS(SELECT 1 FROM media_assets WHERE id=? AND revision=?)',
        id,
        asset.revision,
      ),
      db.prepare('DELETE FROM media_write_guard'),
    ]
    // Persist cleanup with withdrawal. Retrying after an R2 failure is safe,
    // including after a new, independently keyed approval has been created.
    const drain = async () => {
      const pending = await sql(
        'SELECT approval_id FROM media_derivative_cleanup WHERE asset_id=?',
        id,
      ).all<{ approval_id: string }>()
      for (const row of pending.results) {
        await env.DERIVATIVES.delete(
          sizes.map((size) => key(row.approval_id, size)),
        )
        await sql(
          'DELETE FROM media_derivative_cleanup WHERE approval_id=?',
          row.approval_id,
        ).run()
      }
    }
    if (op === 'edit') {
      const crop = coords(body.crop ?? JSON.parse(asset.crop), 4),
        focal = coords(body.focal ?? JSON.parse(asset.focal), 2)
      const caption = clean(body.caption ?? asset.caption, 1000),
        alt = clean(body.alt ?? asset.alt, 500)
      const favorite = body.favorite ?? Boolean(asset.favorite),
        rating = body.rating === undefined ? asset.rating : body.rating
      if (
        typeof favorite !== 'boolean' ||
        (rating !== null &&
          (typeof rating !== 'number' ||
            !Number.isInteger(rating) ||
            rating < 1 ||
            rating > 5))
      )
        throw new MediaInput()
      let renderId = asset.render_id
      if (JSON.stringify(crop) !== asset.crop) {
        const original = asset.working_key ? await env.STAGING.get(asset.working_key) : await env.ORIGINALS.get(asset.checksum)
        if (!original) return error('unavailable', 503)
        renderId = crypto.randomUUID()
        await stage(
          env,
          new Uint8Array(await original.arrayBuffer()),
          crop,
          renderId,
          Boolean(asset.working_key),
        )
      }
      // Existing selections retain their immutable snapshot; saving prepares a new selection.
      statements.push(
        sql(
          'UPDATE media_assets SET caption=?,alt=?,favorite=?,rating=?,crop=?,focal=?,render_id=? WHERE id=?',
          caption,
          alt,
          Number(favorite),
          rating,
          JSON.stringify(crop),
          JSON.stringify(focal),
          renderId,
          id,
        ),
      )
    } else if (op === 'membership') {
      const group = clean(body.group, 64),
        position = body.position
      if (position === null)
        statements.push(
          sql(
            'DELETE FROM media_members WHERE group_id=? AND asset_id=?',
            group,
            id,
          ),
        )
      else {
        if (typeof position !== 'number' || !Number.isSafeInteger(position))
          throw new MediaInput()
        statements.push(
          sql(
            'INSERT INTO media_members VALUES(?,?,?) ON CONFLICT(group_id,asset_id) DO UPDATE SET position=excluded.position',
            group,
            id,
            position,
          ),
        )
      }
    } else if (op === 'approve') {
      // Compatibility with older open admin tabs; preparation is automatic.
      await ready(id)
    } else if (op === 'withdraw') {
      statements.push(sql('INSERT OR IGNORE INTO media_derivative_cleanup SELECT id,asset_id FROM media_approvals WHERE asset_id=?', id))
      statements.push(sql('DELETE FROM media_approvals WHERE asset_id=?', id))
    } else return error('not_found', 404)
    statements.push(
      sql('UPDATE media_assets SET revision=revision+1 WHERE id=?', id),
      audit(op, id),
    )
    await db.batch(statements)
    if (op === 'withdraw') await drain()
    if (op === 'edit') await ready(id)
    return reply({ id, revision: asset.revision + 1 })
  } catch (e) {
    if (e instanceof MediaInput) return error('invalid_input', 400)
    if (
      /media_revision_conflict|UNIQUE constraint|FOREIGN KEY constraint/.test(
        String(e),
      )
    )
      return error('conflict', 409)
    return error('unavailable', 503)
  }
}
