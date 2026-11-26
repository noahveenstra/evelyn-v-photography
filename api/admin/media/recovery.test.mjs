import assert from 'node:assert/strict'
import test from 'node:test'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build } from 'esbuild'
import { getPlatformProxy } from 'wrangler'
import { SignJWT, exportJWK, generateKeyPair } from 'jose'
import jpeg from 'jpeg-js'

test('restore integrated content, media and CRM records to fresh local bindings', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'evp-features-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const bundle = await build({ entryPoints: ['api/worker.ts'], bundle: true, platform: 'browser',
    format: 'esm', loader: { '.html': 'text' }, write: false })
  const { default: worker } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
  const keys = await generateKeyPair('RS256')
  const jwk = await exportJWK(keys.publicKey)
  const issuer = 'https://recovery-fixture.cloudflareaccess.com'
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(String(url), issuer + '/cdn-cgi/access/certs')
    return Response.json({ keys: [{ ...jwk, kid: 'test' }] })
  })
  const token = await new SignJWT({ type: 'app' }).setProtectedHeader({ alg: 'RS256', kid: 'test' })
    .setSubject('subject').setIssuedAt().setExpirationTime('30m').setIssuer(issuer).setAudience('fixture').sign(keys.privateKey)
  const open = name => getPlatformProxy({ configPath: 'api/wrangler.json', remoteBindings: false,
    persist: { path: join(dir, name, 'v3') } })
  let platform = await open('source')
  t.after(async () => { if (platform) await platform.dispose() })
  for (const scope of ['cms', 'crm']) {
    const db = platform.env[scope.toUpperCase() + '_DB']
    const path = 'api/migrations/' + scope
    for (const name of (await readdir(path)).sort()) {
      const sql = await readFile(join(path, name), 'utf8')
      for (const statement of sql.split(';').filter(x => x.trim())) await db.prepare(statement).run()
    }
  }
  await platform.env.CMS_DB.prepare("INSERT INTO admins(id,subject) VALUES('actor','subject')").run()
  const origin = 'https://localhost'
  async function request(path, body, extraHeaders = {}, raw = false) {
    const headers = { 'Cf-Access-Jwt-Assertion': token, Origin: origin,
      'Content-Type': raw ? 'image/jpeg' : 'application/json', ...extraHeaders }
    const req = new Request(origin + path, { headers, method: body === undefined ? 'GET' : 'POST',
      body: raw ? body : JSON.stringify(body) })
    const env = Object.assign({}, platform.env, { APP_ENV: 'local', ADMIN_ORIGIN: origin, ACCESS_ISSUER: issuer,
      ACCESS_AUDIENCE: 'fixture', ACCESS_MFA_POLICY: 'required' })
    return worker.fetch(req, env)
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
  const bytes = jpeg.encode({ width: 8, height: 8, data: Buffer.alloc(256, 106) }, 80).data
  const asset = await json(media + '/upload?name=Fixture', bytes, {}, true)
  await json(media + '/' + asset.id + '/approve', { revision: 1 })
  const approval = (await json(media)).assets[0].approval_id
  const doc = title => ({ schema: 1, sections: [{ id: 'slot', type: 'copy', headline: title, body: '', photo: approval }] })
  const first = await json(content, { revision: 0, document: doc('Published') })
  await json(content + '/publish', { revision: first.revision })
  const current = await json(content)
  await json(content, { revision: current.revision, document: doc('Private draft') })
  await json('/api/v1/crm/inquiry', { name: 'Fixture', email: 'sample@example.invalid', requestKey: 'recover-1', challenge: 'synthetic-pass' })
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
  const digest = value => createHash('sha256').update(value).digest('hex')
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
  await platform.dispose()
  platform = null
  const secrets = { ...process.env, EVP_CRM_KEY: randomBytes(32).toString('hex'), EVP_CONTENT_KEY: randomBytes(32).toString('hex') }
  for (const [cmd, src, dst] of [['backup', 'source', 'checkpoint'], ['restore', 'checkpoint', 'fresh']]) {
    const started = Date.now()
    await promisify(execFile)(process.execPath, ['ops/recovery/local.mjs', cmd, join(dir, src), join(dir, dst)], { env: secrets })
    t.diagnostic(cmd + ' completed in ' + (Date.now() - started) + ' ms')
  }
  platform = await open('fresh')
  assert.deepEqual(await inventory(), expected)
  assert.equal((await json(content)).document.sections[0].headline, 'Private draft')
  assert.equal((await json(content + '/published')).document.sections[0].headline, 'Published')
  assert.equal((await json(content + '/history')).length, 1)
  assert.equal((await request(content + '/published/slots/slot/320')).status, 200)
  assert.deepEqual((await json(client, undefined, a.headers)).answers, { test: 'private answer' })
  assert.deepEqual((await json(client, undefined, b.headers)).answers, {})
  assert.equal((await request(client, undefined, revoked.headers)).status, 403)
  assert.deepEqual(await json(crm + '/outbox', {}), { processed: 1 })
  assert.deepEqual(await json(crm + '/outbox', {}), { processed: 0 })
  assert.equal(await platform.env.CRM_DB.prepare('SELECT COUNT(*) n FROM crm_fake_receipts').first('n'), 1)
  const found = (await json(media)).assets[0]
  await json(media + '/' + found.id + '/withdraw', { revision: found.revision })
  assert.equal((await request(content + '/published/slots/slot/320')).status, 404)
})
