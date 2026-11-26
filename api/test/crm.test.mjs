import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { Script } from 'node:vm'
import { SignJWT, generateKeyPair, exportJWK } from 'jose'
import { getPlatformProxy } from 'wrangler'
import crm from '../admin/crm/entry.ts'
import { drain, localProviders } from '../admin/crm/fixtures.ts'

test('Phase E local entry exercises private intake, CRM and scoped responses', async (t) => {
  const platform = await getPlatformProxy({
    configPath: 'api/wrangler.json',
    persist: false,
  })
  t.after(() => platform.dispose())
  const origin = 'https://localhost',
    issuer = 'https://fixture-crm.cloudflareaccess.com'
  const db = platform.env.CRM_DB,
    cms = platform.env.CMS_DB
  const env = {
    CRM_DB: db,
    CMS_DB: cms,
    APP_ENV: 'local',
    ADMIN_ORIGIN: origin,
    ACCESS_MFA_POLICY: 'required',
    ACCESS_ISSUER: issuer,
    ACCESS_AUDIENCE: 'fixture',
  }
  for (const [binding, name] of [
    [cms, 'cms/0002_admin'],
    [db, 'crm/0001_foundation'],
    [db, 'crm/0010_private_crm'],
  ])
    for (const sql of (
      await readFile('api/migrations/' + name + '.sql', 'utf8')
    )
      .split(';')
      .filter((x) => x.trim()))
      await binding.prepare(sql).run()
  await cms
    .prepare("INSERT INTO admins(id,subject) VALUES('actor','fixture')")
    .run()
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const jwk = { ...(await exportJWK(publicKey)), kid: 'fixture' }
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(String(url), issuer + '/cdn-cgi/access/certs')
    return Response.json({ keys: [jwk] })
  })
  const jwt = await new SignJWT({ type: 'app' })
    .setProtectedHeader({ alg: 'RS256', kid: 'fixture' })
    .setIssuer(issuer)
    .setAudience('fixture')
    .setSubject('fixture')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(privateKey)
  const admin = '/api/v1/admin/crm',
    client = '/api/v1/crm/questionnaire',
    intake = '/api/v1/crm/inquiry'
  function request(path, body, headers = {}, environment = env) {
    return crm.fetch(
      new Request(origin + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          Origin: origin,
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify(body),
      }),
      environment,
    )
  }
  const auth = { 'Cf-Access-Jwt-Assertion': jwt }
  async function data(path, body, headers = auth) {
    const r = await request(path, body, headers),
      reply = await r.json()
    assert.equal(r.status, 200, JSON.stringify(reply))
    assert.match(r.headers.get('Cache-Control'), /no-store/)
    return reply.data
  }
  for (const path of [admin, admin + '/export', '/admin/crm'])
    assert.equal((await request(path)).status, 401)
  assert.equal(
    (await request(intake, {}, {}, { ...env, APP_ENV: 'preview' })).status,
    404,
  )
  for (const path of ['/admin/crm', '/crm/questionnaire']) {
    const r = await request(path, undefined, auth)
    assert.equal(r.status, 200)
    new Script(
      (await r.text()).match(/<script nonce="[^"]+">([\s\S]+)<\/script>/)[1],
    )
  }
  const item = {
    name: 'Fixture',
    email: 'fixture@example.invalid',
    requestKey: 'fixture-1',
    challenge: 'synthetic-pass',
  }
  assert.equal(
    (await request(intake, { ...item, email: 'invalid' })).status,
    400,
  )
  assert.equal(
    (await request(intake, { ...item, challenge: 'invalid' })).status,
    403,
  )
  await Promise.all([data(intake, item, {}), data(intake, item, {})])
  assert.equal((await request(intake, { ...item, name: 'Other' })).status, 409)
  const [inquiry] = (await data(admin)).inquiries
  assert.equal(
    (await db.prepare('SELECT COUNT(*) AS n FROM crm_outbox').first()).n,
    1,
  )
  const retry = await drain(db, {
    ...localProviders(db),
    notifyInquiry: async () => {
      throw Error('fixture failure')
    },
  })
  assert.deepEqual(retry, { retry: true })
  await db.prepare('UPDATE crm_outbox SET due=0').run()
  await Promise.all([data(admin + '/outbox', {}), data(admin + '/outbox', {})])
  assert.equal(
    (await db.prepare('SELECT COUNT(*) AS n FROM crm_fake_receipts').first()).n,
    1,
  )
  const post = (action, body) => data(admin + '/' + action, body)
  await post('status', { id: inquiry.id, status: 'review' })
  const { id: clientId } = await post('clients', {
    inquiryId: inquiry.id,
    name: '=Fixture',
    email: item.email,
  })
  await post('notes', { clientId, body: 'Private fixture' })
  const booking = await post('bookings', {
    clientId,
    status: 'test',
    eventDate: '2027-01-01',
  })
  await post('bookings', {
    id: booking.id,
    clientId,
    status: 'updated',
    eventDate: '2027-02-01',
  })
  const template = await post('templates', {
    version: 0,
    fields: ['Fixture A'],
  })
  const instance = await post('instances', {
    clientId,
    templateId: template.id,
    version: 1,
  })
  await post('templates', {
    id: template.id,
    version: 1,
    fields: ['Fixture B'],
  })
  const other = await post('instances', {
    clientId,
    templateId: template.id,
    version: 2,
  })
  async function link(id) {
    const { link } = await post('links', { id, seconds: 60 })
    return { Authorization: 'Bearer ' + link.split('#')[1] }
  }
  const grant = await link(instance.id),
    otherGrant = await link(other.id)
  assert.equal((await request(client)).status, 403)
  const save = {
    revision: 0,
    answers: { 'Fixture A': 'line,"one"' },
    submit: false,
  }
  await data(client, save, grant)
  assert.equal((await request(client, save, grant)).status, 409)
  assert.deepEqual((await data(client, undefined, grant)).answers, save.answers)
  assert.deepEqual((await data(client, undefined, otherGrant)).answers, {})
  await data(client, { ...save, revision: 1, submit: true }, grant)
  assert.equal(
    (await request(client, { ...save, revision: 2 }, grant)).status,
    409,
  )
  await post('revoke', { id: instance.id })
  assert.equal((await request(client, undefined, grant)).status, 403)
  await db
    .prepare('UPDATE crm_links SET expires=0 WHERE instance_id=?')
    .bind(other.id)
    .run()
  assert.equal((await request(client, undefined, otherGrant)).status, 403)
  const csv = await (await request(admin + '/export', undefined, auth)).text()
  assert.match(csv, /"'=Fixture"/)
  assert.match(csv, /"line,""one"""/)
  assert.equal(
    (
      await db
        .prepare("SELECT COUNT(*) n FROM crm_activity WHERE actor='actor'")
        .first()
    ).n > 10,
    true,
  )
  assert.deepEqual(
    (
      await cms
        .prepare("SELECT name FROM sqlite_master WHERE name LIKE 'crm_%'")
        .all()
    ).results,
    [],
  )
  await db
    .prepare("UPDATE crm_limits SET hits=20 WHERE bucket='local-intake'")
    .run()
  assert.equal((await request(intake, item)).status, 429)
})
