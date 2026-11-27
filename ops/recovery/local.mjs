import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { appendFile, mkdir, readFile, writeFile, stat, rm, realpath, access } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getPlatformProxy } from 'wrangler'

const root = fileURLToPath(new URL('../../', import.meta.url))
const configPath = join(root, 'api/wrangler.json')
const buckets = ['ORIGINALS', 'STAGING', 'DERIVATIVES']
const scopes = ['cms', 'crm', 'media-v2']
const partSize = 5 * 1024 * 1024 // R2 minimum size for non-final multipart parts.
const maxObject = 32 * 1024 * 1024
const maxMedia = 96 * 1024 * 1024
const maxBytes = 16 * 1024 * 1024
const maxFiles = 256
const maxArchive = 32 * 1024 * 1024
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const local = path => getPlatformProxy({ configPath, persist: { path: join(path, 'v3') }, remoteBindings: false })

function check(value) {
  if (!value) throw new Error('Invalid checkpoint or operational limit exceeded')
}
function key(scope) {
  const content = process.env.EVP_CONTENT_KEY ?? ''
  const crm = process.env.EVP_CRM_KEY ?? ''
  check([content, crm].every(k => /^[a-f0-9]{64}$/i.test(k)) && content.toLowerCase() !== crm.toLowerCase())
  return Buffer.from(scope === 'crm' ? crm : content, 'hex')
}
function encrypt(scope, checkpoint, value) {
  const nonce = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(scope), nonce)
  cipher.setAAD(Buffer.from('evp-v1/' + checkpoint + '/' + scope))
  const plain = Buffer.from(JSON.stringify(value))
  check(plain.length < maxArchive - 28)
  return Buffer.concat([nonce, cipher.update(plain), cipher.final(), cipher.getAuthTag()])
}
async function decrypt(dir, checkpoint, scope, limit = maxArchive) {
  const file = join(dir, scope + '.enc')
  check((await stat(file)).size <= limit)
  const data = await readFile(file)
  const cipher = createDecipheriv('aes-256-gcm', key(scope), data.subarray(0, 12))
  cipher.setAAD(Buffer.from('evp-v1/' + checkpoint + '/' + scope))
  cipher.setAuthTag(data.subarray(-16))
  return JSON.parse(Buffer.concat([cipher.update(data.subarray(12, -16)), cipher.final()]))
}
async function sqlExport(env, scope) {
  const db = env[scope.toUpperCase() + '_DB']
  check(await db.prepare('SELECT COUNT(*) AS n FROM ' + scope + '_schema').first('n') > 0)
  // Same SQLite export pragma used by the pinned Wrangler local D1 export command.
  const [lines] = await db.prepare('PRAGMA miniflare_d1_export(?,?,?);').bind(false, false).raw()
  const sql = lines.join('\n')
  check(Buffer.byteLength(sql) <= maxBytes)
  return { sql, sha256: digest(sql) }
}
async function readRange(bucket, item, offset, length) {
  const object = await bucket.get(item.key, { range: { offset, length } })
  check(object && object.etag === item.etag && object.size === item.size && object.range.length === length)
  const data = Buffer.from(await object.arrayBuffer())
  check(data.length === length)
  return data
}
function chunkName(index, part) {
  return 'chunks/' + index + '-' + part
}
async function mediaExport(env, dir, checkpoint) {
  await mkdir(join(dir, 'chunks'))
  let bytes = 0
  const entries = []
  for (const bucket of buckets) {
    let cursor
    do {
      const page = await env[bucket].list({ cursor, limit: 100 })
      for (const item of page.objects) {
        bytes += item.size
        check(item.size <= maxObject && bytes <= maxMedia && entries.length < maxFiles)
        const head = await env[bucket].head(item.key)
        check(head && head.etag === item.etag && head.size === item.size)
        const hash = createHash('sha256')
        for (let offset = 0; offset < item.size; offset += partSize) {
          const data = await readRange(env[bucket], item, offset, Math.min(partSize, item.size - offset))
          hash.update(data)
          const scope = chunkName(entries.length, offset / partSize)
          await writeFile(join(dir, scope + '.enc'), encrypt(scope, checkpoint, data.toString('base64')))
        }
        entries.push({ bucket, key: item.key, size: item.size, sha256: hash.digest('hex'),
          httpMetadata: head.httpMetadata, customMetadata: head.customMetadata })
      }
      cursor = page.truncated ? page.cursor : undefined
    } while (cursor)
  }
  return { entries, bytes }
}
async function recoverChunks(source, dir, checkpoint, entries, bytes, platform) {
  check(Array.isArray(entries) && entries.length <= maxFiles && bytes <= maxMedia)
  let total = 0
  const uniqueObjects = new Set()
  for (const entry of entries) {
    check(buckets.includes(entry.bucket) && typeof entry.key === 'string' && entry.key.length > 0 && entry.key.length <= 1024)
    check(/^[a-f0-9]{64}$/.test(entry.sha256))
    check(Number.isSafeInteger(entry.size) && entry.size >= 0 && entry.size <= maxObject)
    const identity = entry.bucket + '\0' + entry.key
    check(!uniqueObjects.has(identity))
    uniqueObjects.add(identity)
    total += entry.size
    check(total <= bytes)
  }
  check(total === bytes)

  for (const [index, entry] of entries.entries()) {
    const hash = createHash('sha256')
    for (let offset = 0; offset < entry.size; offset += partSize) {
      const length = Math.min(partSize, entry.size - offset)
      const scope = chunkName(index, offset / partSize)
      const encoded = await decrypt(source, checkpoint, scope, 4 * Math.ceil(length / 3) + 30)
      const data = Buffer.from(encoded, 'base64')
      check(data.length === length)
      hash.update(data)
    }
    check(hash.digest('hex') === entry.sha256)
  }

  for (const [index, entry] of entries.entries()) {
    const bucket = platform?.env[entry.bucket]
    const httpMetadata = { ...entry.httpMetadata }
    if (httpMetadata.cacheExpiry) httpMetadata.cacheExpiry = new Date(httpMetadata.cacheExpiry)
    const options = { httpMetadata, customMetadata: entry.customMetadata }
    const file = join(dir, 'objects', entry.sha256)
    if (!bucket) {
      await mkdir(join(dir, 'objects'), { recursive: true })
      await writeFile(file, '')
    }
    const upload = bucket && entry.size > partSize ? await bucket.createMultipartUpload(entry.key, options) : null
    const parts = []
    try {
      if (bucket && entry.size === 0) await bucket.put(entry.key, new Uint8Array(), options)
      for (let offset = 0; offset < entry.size; offset += partSize) {
        const length = Math.min(partSize, entry.size - offset)
        const scope = chunkName(index, offset / partSize)
        const encoded = await decrypt(source, checkpoint, scope, 4 * Math.ceil(length / 3) + 30)
        const data = Buffer.from(encoded, 'base64')
        check(data.length === length)
        if (upload) parts.push(await upload.uploadPart(parts.length + 1, data))
        else if (bucket) await bucket.put(entry.key, data, options)
        else await appendFile(file, data)
      }
      if (upload) await upload.complete(parts)
    } catch (error) {
      if (upload) await upload.abort()
      throw error
    }
    if (bucket) {
      const head = await bucket.head(entry.key)
      check(head && head.size === entry.size)
      const restored = createHash('sha256')
      for (let offset = 0; offset < head.size; offset += partSize) {
        restored.update(await readRange(bucket, head, offset, Math.min(partSize, head.size - offset)))
      }
      check(restored.digest('hex') === entry.sha256)
    }
  }
}
async function snapshot(source, dir) {
  await access(join(source, 'v3/d1'))
  const platform = await local(source)
  const checkpoint = randomUUID()
  try {
    const usage = {}
    for (const scope of scopes) {
      const value = scope === 'media-v2' ? await mediaExport(platform.env, dir, checkpoint) : await sqlExport(platform.env, scope)
      if (scope === 'media-v2') {
        usage.objects = value.entries.length
        usage.objectBytes = value.bytes
      } else usage[scope + 'SqlBytes'] = Buffer.byteLength(value.sql)
      await writeFile(join(dir, scope + '.enc'), encrypt(scope, checkpoint, value))
    }
    await writeFile(join(dir, 'checkpoint.json'), JSON.stringify({ version: 2, checkpoint }))
    return usage
  } finally { await platform.dispose() }
}
async function recover(command, source, dir) {
  await access(join(source, "COMPLETE"))
  const { checkpoint, version } = JSON.parse(await readFile(join(source, 'checkpoint.json')))
  check([1, 2].includes(version) && /^[0-9a-f-]{36}$/.test(checkpoint))
  for (const scope of ['cms', 'crm']) {
    const { sql, sha256 } = await decrypt(source, checkpoint, scope)
    check(digest(sql) === sha256)
    const file = join(dir, scope + '.sql')
    await writeFile(file, sql)
    if (command === 'restore') {
      execFileSync(process.execPath, [join(root, 'node_modules/wrangler/bin/wrangler.js'), 'd1', 'execute',
        scope.toUpperCase() + '_DB', '--config', configPath, '--local', '--persist-to', dir, '--file', file],
      { stdio: 'ignore', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } })
      await rm(file)
    }
  }
  const { entries, bytes } = await decrypt(source, checkpoint, version === 2 ? 'media-v2' : 'media')
  const platform = command === 'restore' ? await local(dir) : null
  try {
    const manifest = []
    if (version === 2) {
      await recoverChunks(source, dir, checkpoint, entries, bytes, platform)
      manifest.push(...entries)
    } else for (const entry of entries) {
      const { data, ...record } = entry
      const blob = Buffer.from(data, 'base64')
      check(buckets.includes(entry.bucket) && digest(blob) === entry.sha256)
      if (platform) {
        const bucket = platform.env[entry.bucket]
        const httpMetadata = { ...entry.httpMetadata }
        if (httpMetadata.cacheExpiry) httpMetadata.cacheExpiry = new Date(httpMetadata.cacheExpiry)
        await bucket.put(entry.key, blob, { httpMetadata, customMetadata: entry.customMetadata })
        check(digest(Buffer.from(await (await bucket.get(entry.key)).arrayBuffer())) === entry.sha256)
      } else {
        await mkdir(join(dir, 'objects'), { recursive: true })
        await writeFile(join(dir, 'objects', entry.sha256), blob)
        manifest.push(record)
      }
    }
    if (platform) {
      for (const scope of ['cms', 'crm']) {
        const expected = await decrypt(source, checkpoint, scope)
        check((await sqlExport(platform.env, scope)).sha256 === expected.sha256)
      }
    } else await writeFile(join(dir, 'manifest.json'), JSON.stringify({ checkpoint, entries: manifest }))
    return { objects: entries.length, objectBytes: bytes }
  } finally { await platform?.dispose() }
}
async function main() {
  const [command, from, to, ...extra] = process.argv.slice(2)
  check(['backup', 'restore', 'export'].includes(command) && from && to && !extra.length)
  process.env.WRANGLER_WRITE_LOGS = "false"
  process.env.WRANGLER_SEND_METRICS = "false"
  key('crm')
  const source = await realpath(from)
  const dir = join(await realpath(dirname(resolve(to))), basename(resolve(to)))
  check(!dir.startsWith(source + '/'))
  process.umask(0o077)
  await mkdir(dir, { mode: 0o700 }) // Exclusive ownership; never overwrite an existing destination.
  try {
    const usage = command === 'backup' ? await snapshot(source, dir) : await recover(command, source, dir)
    await writeFile(join(dir, 'COMPLETE'), '1\n')
    console.log(JSON.stringify({ operation: command, ...usage }))
  } catch (error) {
    await rm(dir, { recursive: true, force: true })
    throw error
  }
}
main().catch(() => { console.error('Local recovery operation failed; check inputs, keys, capacity and state.'); process.exitCode = 1 })
