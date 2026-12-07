import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { getPlatformProxy, unstable_splitSqlQuery } from 'wrangler'
import { hashPreviewPassword } from '../preview/worker.mjs'
import worker from '../worker.ts'

test('separate email and password admin logins, rotation, logout and request controls', async t => {
  const platform = await getPlatformProxy({ configPath: 'api/wrangler.json', persist: false })
  t.after(() => platform.dispose())
  const db = platform.env.CMS_DB
  for (const file of ['0002_admin', '0003_admin_passwords']) {
    const sql = await readFile('api/migrations/cms/' + file + '.sql', 'utf8')
    for (const statement of unstable_splitSqlQuery(sql)) await db.prepare(statement).run()
  }
  const origin = 'https://admin.example.invalid'
  const env = { ...platform.env, APP_ENV: 'preview', ADMIN_ORIGIN: origin, ADMIN_AUTH_MODE: 'password' }
  const password = { one: 'synthetic-one', two: 'synthetic-two' }
  for (const id of ['one', 'two']) {
    await db.prepare('INSERT INTO admins (id,subject) VALUES (?,?)').bind(id, id).run()
    await db.prepare('INSERT INTO admin_passwords VALUES (?,?,?)')
      .bind(id, id + '@example.invalid', await hashPreviewPassword(password[id])).run()
  }
  function call(path, options) {
    return worker.fetch(new Request(origin + path, options), env)
  }
  function login(email, secret, ip = '192.0.2.1', from = origin) {
    return call('/admin/sign-in', { method: 'POST', headers: { Origin: from, 'CF-Connecting-IP': ip },
      body: new URLSearchParams({ email, password: secret }) })
  }
  const session = cookie => call('/api/v1/admin/session', { headers: { Cookie: cookie } })
  const cookie = response => response.headers.get('Set-Cookie').split(';')[0]
  for (const path of ['/', '/admin/']) {
    const response = await call(path)
    assert.equal(response.status, 303)
    assert.equal(response.headers.get('Location'), '/admin')
    assert.match(response.headers.get('Cache-Control'), /no-store/)
    assert.equal((await call(path, { method: 'POST' })).status, 405)
  }
  assert.equal((await call('/admin')).headers.get('Location'), '/admin/sign-in')
  const signIn = await call('/admin/sign-in')
  assert.match(await signIn.text(), /autocomplete="current-password"/)
  assert.match(signIn.headers.get('Content-Security-Policy'), /form-action 'self'/)
  assert.equal(signIn.headers.get('Strict-Transport-Security'), 'max-age=31536000')
  assert.equal(signIn.headers.get('Referrer-Policy'), 'same-origin')
  assert.equal((await session('__Host-evp-preview=' + 'a'.repeat(43))).status, 401)
  for (const origin of ['https://other.invalid', 'null']) {
    const blocked = await login('one@example.invalid', password.one, '192.0.2.1', origin)
    assert.equal(blocked.status, 403)
    assert.equal(blocked.headers.get('Set-Cookie'), null)
    assert.match(blocked.headers.get('Content-Type'), /^text\/html/)
    assert.match(await blocked.text(), /role="alert"/)
  }
  assert.equal((await login('one@example.invalid', password.two)).status, 401)
  const one = await login('ONE@example.invalid', password.one)
  const two = await login('two@example.invalid', password.two)
  assert.equal(one.status, 303)
  assert.equal(two.status, 303)
  assert.match(one.headers.get('Set-Cookie'), /Max-Age=43200; Path=\/; HttpOnly; Secure; SameSite=Lax/)
  assert.equal((await (await session(cookie(one))).json()).data.actorId, 'one')
  assert.equal((await (await session(cookie(two))).json()).data.actorId, 'two')
  assert.equal((await call('/api/v1/admin/content', { method: 'POST', headers: {
    Cookie: cookie(one), Origin: 'https://other.invalid',
  } })).status, 403)
  assert.equal((await call('/admin/sign-out', { method: 'POST', headers: { Cookie: cookie(one), Origin: origin } })).status, 303)
  assert.equal((await session(cookie(one))).status, 401)
  await db.prepare('UPDATE admin_passwords SET password_hash=? WHERE actor_id=?')
    .bind(await hashPreviewPassword('synthetic-replacement'), 'two').run()
  assert.equal((await session(cookie(two))).status, 401)
  for (let attempt = 0; attempt < 10; attempt++) {
    assert.equal((await login('unknown@example.invalid', password.one, '192.0.2.2')).status, 401)
  }
  assert.equal((await login('one@example.invalid', password.one, '192.0.2.2')).status, 429)
})
