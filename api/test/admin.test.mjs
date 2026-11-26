import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { SignJWT, generateKeyPair, exportJWK } from 'jose'
import { getPlatformProxy } from 'wrangler'
import worker from '../worker.ts'

test('synthetic Access sessions use separate active admins and enforce revocation', async t => {
  const platform = await getPlatformProxy({ configPath: 'api/wrangler.json', persist: false })
  t.after(() => platform.dispose())
  const issuer = 'https://synthetic-team.cloudflareaccess.com'
  const origin = 'https://fixture.example.invalid'
  const env = { ...platform.env, ACCESS_ISSUER: issuer, ACCESS_AUDIENCE: 'fixture-app',
    ADMIN_ORIGIN: origin, ACCESS_MFA_POLICY: 'required' }
  const db = platform.env.CMS_DB
  env.CMS_DB = db
  // D1 exec accepts one statement per line.
  const migration = await readFile('api/migrations/cms/0002_admin.sql', 'utf8')
  for (const statement of migration.split(';').map(sql => sql.trim()).filter(Boolean))
    await db.prepare(statement).run()
  for (const id of ['a', 'b'])
    await db.prepare('INSERT INTO admins(id, subject) VALUES (?, ?)').bind(id, 'fixture-' + id).run()
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const jwk = { ...await exportJWK(publicKey), kid: 'fixture' }
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(String(url), issuer + '/cdn-cgi/access/certs')
    return Response.json({ keys: [jwk] })
  })
  const now = Math.floor(Date.now() / 1000)
  async function issue(sub, options = {}) {
    return new SignJWT({ type: 'app' }).setProtectedHeader({ alg: 'RS256', kid: 'fixture' })
      .setSubject(sub).setIssuer(options.issuer ?? issuer).setAudience(options.aud ?? env.ACCESS_AUDIENCE)
      .setIssuedAt(now - 2).setExpirationTime(options.exp ?? now + 100).sign(options.signingKey ?? privateKey)
  }
  async function session(token, options = {}) {
    const headers = new Headers(options.headers)
    if (token) headers.set('Cf-Access-Jwt-Assertion', token)
    return worker.fetch(new Request((options.origin ?? origin) + '/api/v1/admin/session',
      { method: options.method ?? 'GET', headers }), env)
  }
  const token = await issue('fixture-a')
  for (const id of ['a', 'b']) {
    const response = await session(await issue('fixture-' + id))
    assert.equal(response.status, 200)
    assert.deepEqual((await response.json()).data, { actorId: id, role: 'admin', canPublish: true })
  }
  const contentMigration = await readFile('api/migrations/cms/0010_content.sql', 'utf8')
  for (const statement of contentMigration.split(';').map(sql => sql.trim()).filter(Boolean))
    await db.prepare(statement).run()
  const prefix = origin + '/api/v1/admin/content'
  for (const path of ['', '/client.js', '/pages', '/pages/sample/published']) {
    assert.equal((await worker.fetch(new Request(prefix + path), env)).status, 401)
  }
  const authenticated = { 'Cf-Access-Jwt-Assertion': token }
  const pages = await worker.fetch(new Request(prefix + '/pages', { headers: authenticated }), env)
  assert.equal(pages.status, 200)
  assert.match(pages.headers.get('Cache-Control'), /no-store/)
  const body = await pages.json()
  assert.deepEqual(body.data, [])
  assert.equal(body.requestId, pages.headers.get('X-Request-Id'))
  assert.equal((await worker.fetch(new Request(prefix + '/pages/sample', {
    method: 'POST', headers: authenticated
  }), env)).status, 403)
  assert.equal((await worker.fetch(new Request(prefix + '-other', { headers: authenticated }), env)).status, 404)
  const separateSigner = await generateKeyPair('RS256')
  assert.equal((await session(await issue('fixture-a', { signingKey: separateSigner.privateKey }))).status, 401)
  assert.equal((await session(await issue('fixture-a', { issuer: origin }))).status, 401)
  assert.equal((await session()).status, 401)
  assert.equal((await session(await issue('fixture-a', { exp: now - 1 }))).status, 401)
  assert.equal((await session(await issue('fixture-a', { aud: 'other' }))).status, 401)
  assert.equal((await session(await issue('uninvited'))).status, 403)
  assert.equal((await session(token, { origin: 'https://alias.example.invalid' })).status, 503)
  assert.equal((await session(token, { method: 'POST' })).status, 403)
  await db.prepare('UPDATE admins SET revoked_through = ? WHERE id = ?').bind(now, 'a').run()
  assert.equal((await session(token)).status, 403)
  await db.prepare("UPDATE admins SET active = 0 WHERE id = 'b'").run()
  assert.equal((await session(await issue('fixture-b'))).status, 403)
  assert.deepEqual((await db.prepare('SELECT actor_id FROM admin_activity ORDER BY id').all()).results,
    [{ actor_id: 'a' }, { actor_id: 'b' }])
})
