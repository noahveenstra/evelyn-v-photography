import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { getPlatformProxy } from 'wrangler'
import worker from '../worker.ts'
import { fakeProviders } from './providers.ts'

test('Worker port, private stores and independent migrations', async t => {
  const platform = await getPlatformProxy({ configPath: 'api/wrangler.json', persist: false })
  t.after(() => platform.dispose())
  const { env } = platform
  for (const scope of ['cms', 'crm']) {
    const db = env[scope.toUpperCase() + '_DB']
    await db.exec(await readFile('api/migrations/' + scope + '/0001_foundation.sql', 'utf8'))
    assert.equal(await db.prepare('SELECT version FROM ' + scope + '_schema').first('version'), 1)
    const other = scope === 'cms' ? 'crm' : 'cms'
    assert.equal(await db.prepare('SELECT name FROM sqlite_master WHERE name = ?').bind(other + '_schema').first(), null)
  }
  const stores = [env.ORIGINALS, env.STAGING, env.DERIVATIVES]
  for (const [i, bucket] of stores.entries()) await bucket.put('sample', 'fixture-' + i)
  for (const [i, bucket] of stores.entries()) assert.equal(await (await bucket.get('sample')).text(), 'fixture-' + i)
  for (const [url, method, status] of [
    ['http://localhost/api/v1/health', 'GET', 200],
    ['http://localhost/api/v1/health', 'POST', 405],
    ['http://localhost/api/v1/admin', 'GET', 404],
    ['https://alternate.example.invalid/api/v1/health', 'GET', 503]
  ]) {
    const response = await worker.fetch(new Request(url, { method }), env)
    assert.equal(response.status, status)
    assert.equal((await response.json()).requestId, response.headers.get('X-Request-Id'))
    assert.equal(response.headers.get('Cache-Control'), 'no-store')
    assert.match(response.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/)
    assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer')
    assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff')
    assert.equal(response.headers.get('Strict-Transport-Security'), url.startsWith('https:') ? 'max-age=31536000' : null)
  }
  for (const APP_ENV of ['preview', 'production', undefined]) {
    assert.equal((await worker.fetch(new Request('http://localhost/api/v1/health'), { APP_ENV })).status, 503)
  }
  const providers = fakeProviders()
  assert.equal(await providers.verifyChallenge('synthetic-pass'), true)
  assert.equal(await providers.verifyChallenge(''), false)
  await providers.notifyInquiry('fixture-1')
  assert.deepEqual(providers.notifications, ['fixture-1'])
})
