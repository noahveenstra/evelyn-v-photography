import assert from 'node:assert/strict'
import test from 'node:test'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createDeflate } from 'node:zlib'
import { build } from 'esbuild'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import { SignJWT, exportJWK, generateKeyPair } from 'jose'
import { unstable_splitSqlQuery } from 'wrangler'

const digest = value => createHash('sha256').update(value).digest('hex')
const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value
  for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  return crc >>> 0
})

function pngChunk(name, data) {
  const type = Buffer.from(name)
  const chunk = Buffer.allocUnsafe(data.length + 12)
  chunk.writeUInt32BE(data.length, 0)
  type.copy(chunk, 4)
  data.copy(chunk, 8)
  let crc = 0xffffffff
  for (const part of [type, data]) {
    for (const byte of part) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  }
  chunk.writeUInt32BE((crc ^ 0xffffffff) >>> 0, chunk.length - 4)
  return chunk
}

async function maximumPng() {
  const width = 12000, height = 2000
  const row = Buffer.alloc(1 + width * 3)
  for (let x = 0; x < width; x++) {
    row[1 + x * 3] = 64
    row[2 + x * 3] = 144
    row[3 + x * 3] = 100
  }
  const deflate = createDeflate({ level: 1 })
  const compressedParts = []
  deflate.on('data', chunk => compressedParts.push(chunk))
  const compressedDone = new Promise((resolve, reject) => {
    deflate.once('end', () => resolve(Buffer.concat(compressedParts)))
    deflate.once('error', reject)
  })
  const streamFailure = new Promise((_, reject) => deflate.once('error', reject))
  for (let y = 0; y < height; y++) {
    if (!deflate.write(row)) await Promise.race([
      new Promise(resolve => deflate.once('drain', resolve)), streamFailure,
    ])
  }
  deflate.end()
  const compressed = await Promise.race([compressedDone, streamFailure])
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 2
  const ihdr = pngChunk('IHDR', header)
  const note = pngChunk('tEXt', Buffer.from('Software\0Evelyn synthetic max-size fixture'))
  const idat = pngChunk('IDAT', compressed)
  const end = pngChunk('IEND', Buffer.alloc(0))
  const fillerLength = 32 * 1024 * 1024 - signature.length - ihdr.length - note.length - idat.length - end.length - 12
  assert.ok(fillerLength > 8)
  const filler = Buffer.alloc(fillerLength, 0x41)
  Buffer.from('Comment\0').copy(filler)
  const png = Buffer.concat([signature, ihdr, note, idat, pngChunk('tEXt', filler), end])
  assert.equal(png.length, 32 * 1024 * 1024)
  return { png, width, height }
}

test('restore integrated content, media and CRM records to fresh local bindings', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'evp-features-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const bundle = await build({ entryPoints: ['api/worker.ts'], bundle: true, platform: 'browser',
    format: 'esm', loader: { '.html': 'text' }, write: false })
  const keys = await generateKeyPair('RS256')
  const jwk = await exportJWK(keys.publicKey)
  const issuer = 'https://recovery-fixture.cloudflareaccess.com'
  const token = await new SignJWT({ type: 'app' }).setProtectedHeader({ alg: 'RS256', kid: 'test' })
    .setSubject('subject').setIssuedAt().setExpirationTime('30m').setIssuer(issuer).setAudience('fixture').sign(keys.privateKey)
  const open = async name => {
    const runtime = new Miniflare(convertV4MiniflareOptions({
      resourcePersistencePath: join(dir, name, 'v3'),
      workers: [{
        name: 'evp-api-local', modules: true, script: bundle.outputFiles[0].text,
        compatibilityDate: '2026-11-23',
        d1Databases: {
          CMS_DB: { id: '00000000-0000-4000-8000-000000000001' },
          CRM_DB: { id: '00000000-0000-4000-8000-000000000002' },
        },
        r2Buckets: {
          ORIGINALS: { id: 'evp-local-originals' },
          STAGING: { id: 'evp-local-staging' },
          DERIVATIVES: { id: 'evp-local-derivatives' },
        },
        bindings: { APP_ENV: 'local', ADMIN_ORIGIN: 'https://localhost', ACCESS_ISSUER: issuer,
          ACCESS_AUDIENCE: 'fixture', ACCESS_MFA_POLICY: 'required' },
        outboundService: request => {
          assert.equal(request.url, issuer + '/cdn-cgi/access/certs')
          return Response.json({ keys: [{ ...jwk, kid: 'test' }] })
        },
      }],
    }))
    const env = {
      CMS_DB: await runtime.getD1Database('CMS_DB'),
      CRM_DB: await runtime.getD1Database('CRM_DB'),
      ORIGINALS: await runtime.getR2Bucket('ORIGINALS'),
      STAGING: await runtime.getR2Bucket('STAGING'),
      DERIVATIVES: await runtime.getR2Bucket('DERIVATIVES'),
    }
    return { env, dispatchFetch: runtime.dispatchFetch.bind(runtime), dispose: () => runtime.dispose() }
  }
  let platform = await open('source')
  t.after(async () => { if (platform) await platform.dispose() })
  for (const scope of ['cms', 'crm']) {
    const db = platform.env[scope.toUpperCase() + '_DB']
    const path = 'api/migrations/' + scope
    for (const name of (await readdir(path)).sort()) {
      const sql = await readFile(join(path, name), 'utf8')
      for (const statement of unstable_splitSqlQuery(sql)) await db.prepare(statement).run()
    }
  }
  await platform.env.CMS_DB.prepare("INSERT INTO admins(id,subject) VALUES('actor','subject')").run()
  const origin = 'https://localhost'
  async function request(path, body, extraHeaders = {}, raw = false) {
    const headers = { Origin: origin, 'Content-Type': raw ? 'image/jpeg' : 'application/json' }
    if (!Object.hasOwn(extraHeaders, 'Cf-Access-Jwt-Assertion')) headers['Cf-Access-Jwt-Assertion'] = token
    for (const [name, value] of Object.entries(extraHeaders)) {
      if (value === null) delete headers[name]
      else headers[name] = value
    }
    return platform.dispatchFetch(origin + path, { headers, method: body === undefined ? 'GET' : 'POST',
      body: raw ? body : JSON.stringify(body) })
  }
  async function json(...args) {
    const res = await request(...args)
    const reply = await res.json()
    assert.ok(res.ok, JSON.stringify(reply))
    return reply.data
  }
  const media = '/api/v1/admin/media'
  const content = '/api/v1/admin/content/pages/restore'
  const crm = '/api/v1/admin/crm'
  const client = '/api/v1/crm/questionnaire'
  const { png, width: originalWidth, height: originalHeight } = await maximumPng()
  const checksum = digest(png)
  const dimensions = await json(media + '/source/' + checksum, png, {
    'Content-Type': 'image/png', 'Content-Length': String(png.length),
  }, true)
  assert.deepEqual(dimensions, { width: originalWidth, height: originalHeight })
  const workingWidth = 1600, workingHeight = 267
  const working = Buffer.alloc(8 + workingWidth * workingHeight * 4)
  working.writeUInt32BE(workingWidth, 0)
  working.writeUInt32BE(workingHeight, 4)
  for (let offset = 8; offset < working.length; offset += 4) working.writeUInt32BE(0x409064ff, offset)
  const asset = await json(media + '/prepared/' + checksum + '?name=Maximum', working, {
    'Content-Type': 'application/octet-stream', 'Content-Length': String(working.length),
  }, true)
  await json(media + '/' + asset.id + '/approve', { revision: 1 })
  const approval = (await json(media)).assets[0].approval_id
  const doc = title => ({ schema: 1, sections: [{ id: 'slot', type: 'copy', headline: title, body: '', photo: approval }] })
  const first = await json(content, { revision: 0, document: doc('Published') })
  await json(content + '/publish', { revision: first.revision })
  const current = await json(content)
  const second = await json(content, { revision: current.revision, document: doc('Edited and published') })
  await json(content + '/publish', { revision: second.revision })
  const latest = await json(content)
  await json(content, { revision: latest.revision, document: doc('Private draft') })
  await json('/api/v1/crm/inquiry', { name: 'Fixture', lastName: 'Client', service: 'Portraits', message: 'Fixture recovery', email: 'sample@example.invalid', requestKey: 'recover-1', challenge: 'synthetic-pass' })
  const [inquiry] = (await json(crm)).inquiries
  const { id: clientId } = await json(crm + '/clients', { inquiryId: inquiry.id, name: 'Test', email: 'sample@example.invalid' })
  const template = await json(crm + '/templates', { version: 0, fields: ['test'] })
  async function grant() {
    const { id } = await json(crm + '/instances', { clientId, templateId: template.id, version: 1 })
    const { link } = await json(crm + '/links', { id, seconds: 600 })
    return { id, headers: { Authorization: 'Bearer ' + link.split('#')[1] } }
  }
  const a = await grant(), b = await grant(), revoked = await grant()
  await json(client, { revision: 0, answers: { test: 'private answer' }, submit: false }, a.headers)
  await json(crm + '/revoke', { id: revoked.id })
  async function inventory() {
    const checksums = {}
    for (const name of ['ORIGINALS', 'STAGING', 'DERIVATIVES']) {
      const store = platform.env[name]
      const entries = (await store.list()).objects
      assert.ok(entries.length)
      for (const entry of entries) checksums[name + '/' + entry.key] = digest(Buffer.from(await (await store.get(entry.key)).arrayBuffer()))
    }
    return checksums
  }
  const expected = await inventory()
  const originalHead = await platform.env.ORIGINALS.head(checksum)
  assert.equal(originalHead.size, 32 * 1024 * 1024)
  assert.deepEqual(originalHead.customMetadata, {
    prepared: '1', type: 'image/png', width: String(originalWidth), height: String(originalHeight),
  })
  const expectedOriginalMetadata = { ...originalHead.customMetadata }
  assert.equal((await platform.env.CMS_DB.prepare('SELECT COUNT(*) n FROM media_published_usage WHERE page_id=? AND slot_id=? AND approval_id=?').bind('restore', 'slot', approval).first('n')), 1)
  assert.equal(await platform.env.CRM_DB.prepare('SELECT COUNT(*) n FROM crm_fake_receipts').first('n'), 1)
  png.fill(0)
  await platform.dispose()
  platform = null
  const secrets = { ...process.env, EVP_CRM_KEY: randomBytes(32).toString('hex'), EVP_CONTENT_KEY: randomBytes(32).toString('hex') }
  const run = (cmd, src, dst) => promisify(execFile)(process.execPath,
    ['ops/recovery/local.mjs', cmd, join(dir, src), join(dir, dst)], { env: secrets })
  const started = Date.now()
  await run('backup', 'source', 'checkpoint')
  t.diagnostic('Integrated max-photo backup completed in ' + (Date.now() - started) + ' ms')
  async function checkpointFiles() {
    const result = new Map()
    async function walk(folder, prefix = '') {
      for (const entry of await readdir(folder, { withFileTypes: true })) {
        const relative = prefix ? prefix + '/' + entry.name : entry.name
        const path = join(folder, entry.name)
        if (entry.isDirectory()) await walk(path, relative)
        else result.set(relative, await readFile(path))
      }
    }
    await walk(join(dir, 'checkpoint'))
    return result
  }
  const verifiedCheckpoint = await checkpointFiles()
  const invalidSource = await open('source')
  try { await invalidSource.env.STAGING.put('fixture/over-limit', new Uint8Array(32 * 1024 * 1024 + 1)) }
  finally { await invalidSource.dispose() }
  const failedBackup = await run('backup', 'source', 'refused').then(() => null, error => error)
  assert.ok(failedBackup, 'backup must refuse a single object above its hard cap')
  const failureOutput = String(failedBackup.stdout ?? '') + String(failedBackup.stderr ?? '')
  assert.match(failureOutput, /Local recovery operation failed/)
  assert.equal(failureOutput.includes(secrets.EVP_CRM_KEY), false)
  assert.equal(failureOutput.includes(secrets.EVP_CONTENT_KEY), false)
  assert.deepEqual(await checkpointFiles(), verifiedCheckpoint)
  await assert.rejects(readFile(join(dir, 'refused')))
  const sourceAfterRefusal = await open('source')
  try { await sourceAfterRefusal.env.STAGING.delete('fixture/over-limit') }
  finally { await sourceAfterRefusal.dispose() }
  const restoreStarted = Date.now()
  await run('restore', 'checkpoint', 'fresh')
  t.diagnostic('Integrated max-photo restore completed in ' + (Date.now() - restoreStarted) + ' ms')
  platform = await open('fresh')
  assert.deepEqual(await inventory(), expected)
  const recoveredAsset = (await json(media)).assets[0]
  assert.equal(recoveredAsset.width, workingWidth)
  assert.equal(recoveredAsset.height, workingHeight)
  assert.equal(recoveredAsset.approval_id, approval)
  const recoveredOriginal = await platform.env.ORIGINALS.get(checksum)
  assert.equal(recoveredOriginal.size, 32 * 1024 * 1024)
  assert.equal(digest(Buffer.from(await recoveredOriginal.arrayBuffer())), checksum)
  assert.deepEqual(recoveredOriginal.customMetadata, expectedOriginalMetadata)
  const recoveredWorking = await platform.env.STAGING.get(recoveredAsset.working_key)
  assert.equal(recoveredWorking.size, working.length)
  assert.equal(digest(Buffer.from(await recoveredWorking.arrayBuffer())), digest(working))
  for (const size of [320, 1280]) {
    const staged = await platform.env.STAGING.get(recoveredAsset.render_id + '/' + size + '.png')
    const approved = await platform.env.DERIVATIVES.get(approval + '/' + size + '.png')
    assert.ok(staged?.size > 0)
    assert.ok(approved?.size > 0)
    assert.equal(digest(Buffer.from(await staged.arrayBuffer())), digest(Buffer.from(await approved.arrayBuffer())))
  }
  assert.equal((await json(content)).document.sections[0].headline, 'Private draft')
  assert.equal((await json(content)).document.sections[0].photo, approval)
  assert.equal((await json(content + '/published')).document.sections[0].headline, 'Edited and published')
  assert.equal((await json(content + '/published')).document.sections[0].photo, approval)
  const history = await json(content + '/history')
  assert.deepEqual(history.map(row => row.revision), [3, 1])
  assert.ok(history.every(row => row.actor === 'actor'))
  const versions = await platform.env.CMS_DB.prepare('SELECT revision,document FROM content_versions WHERE page=? ORDER BY revision').bind('restore').all()
  assert.deepEqual(versions.results.map(row => JSON.parse(row.document).sections[0].headline), ['Published', 'Edited and published'])
  assert.ok(versions.results.every(row => JSON.parse(row.document).sections[0].photo === approval))
  const draftHistory = await platform.env.CMS_DB.prepare('SELECT revision,document FROM content_draft_revisions WHERE page=? ORDER BY revision').bind('restore').all()
  assert.deepEqual(draftHistory.results.map(row => row.revision), [1, 3, 5])
  assert.ok(draftHistory.results.every(row => JSON.parse(row.document).sections[0].photo === approval))
  assert.deepEqual(draftHistory.results.map(row => JSON.parse(row.document).sections[0].headline), ['Published', 'Edited and published', 'Private draft'])
  assert.equal((await request(content + '/published/slots/slot/320')).status, 200)
  assert.equal((await request(crm, undefined, { 'Cf-Access-Jwt-Assertion': null })).status, 401)
  assert.deepEqual((await json(client, undefined, a.headers)).answers, { test: 'private answer' })
  assert.deepEqual((await json(client, undefined, b.headers)).answers, {})
  assert.equal((await request(client, undefined)).status, 403)
  assert.equal((await request(client, undefined, revoked.headers)).status, 403)
  assert.deepEqual(await json(crm + '/outbox', {}), { processed: 0 })
  assert.deepEqual(await json(crm + '/outbox', {}), { processed: 0 })
  assert.equal(await platform.env.CRM_DB.prepare('SELECT COUNT(*) n FROM crm_fake_receipts').first('n'), 1)
  const found = (await json(media)).assets[0]
  await json(media + '/' + found.id + '/withdraw', { revision: found.revision })
  assert.equal((await request(content + '/published/slots/slot/320')).status, 404)
  assert.equal(await platform.env.CMS_DB.prepare('SELECT COUNT(*) n FROM media_published_usage WHERE approval_id=?').bind(approval).first('n'), 0)
  for (const size of [320, 1280]) assert.equal(await platform.env.DERIVATIVES.head(approval + '/' + size + '.png'), null)
})
