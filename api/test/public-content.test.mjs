import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { getPlatformProxy, unstable_splitSqlQuery } from 'wrangler'
import { contentRoute } from '../admin/content/routes.ts'
import worker from '../worker.ts'

test('public preview reads published snapshots and only currently placed derivatives', async t => {
  const platform = await getPlatformProxy({ configPath: 'api/wrangler.json', persist: false })
  t.after(() => platform.dispose())
  const env = { ...platform.env, APP_ENV: 'preview', PUBLIC_CONTENT: 'enabled', PUBLIC_SITE_ORIGIN: 'https://site.example.invalid' }
  const { CMS_DB: db, DERIVATIVES: derivatives, ORIGINALS: originals } = env
  for (const migration of ['0001_foundation', '0002_admin', '0010_content', '0020_media','0021_media_preparation','0022_media_snapshots']) {
    const sql = await readFile('api/migrations/cms/' + migration + '.sql', 'utf8')
    for (const statement of unstable_splitSqlQuery(sql)) await db.prepare(statement).run()
  }
  await db.prepare("INSERT INTO admins(id,subject) VALUES ('fixture','fixture')").run()
  for (const id of ['placed','unused']) {
    await db.prepare('INSERT INTO media_assets(id,checksum,name,width,height,render_id) VALUES(?,?,?,320,320,?)')
      .bind(id,id,id,id).run()
    await db.prepare("INSERT INTO media_approvals VALUES (?,?,?,'Accessible caption','','[0.5,0.5]')")
      .bind(id,id,id).run()
    await derivatives.put(id + '/320.png', 'synthetic derivative')
    await originals.put(id + '/320.png', 'private test original')
  }
  const origin = 'https://api.example.invalid'
  function admin(suffix, body) {
    return contentRoute(new Request(origin + '/api/v1/admin/content/pages/' + suffix, { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
      db, { id: 'fixture' }, 'request-id', true)
  }
  function read(path, overrides = {}, from = env.PUBLIC_SITE_ORIGIN) {
    return worker.fetch(new Request(origin + '/api/v1/public/' + path, { headers: { Origin: from } }), { ...env, ...overrides })
  }
  const document = { schema: 1, sections: [
    { id: 'photos', type: 'gallery', headline: 'Published title', photos: ['placed'] },
  ] }
  assert.equal((await admin('home', { revision: 0, document })).status, 200)
  assert.equal((await read('pages/home')).status, 404)
  assert.equal((await read('media/placed/320')).status, 404)
  assert.equal((await admin('home/publish', { revision: 1 })).status, 200)
  const draft = { ...document, sections: [{ ...document.sections[0], headline: 'private draft' }] }
  assert.equal((await admin('home', { revision: 2, document: draft })).status, 200)
  const published = await read('pages/home')
  assert.equal(published.headers.get('Access-Control-Allow-Origin'), env.PUBLIC_SITE_ORIGIN)
  assert.equal(published.headers.get('Cache-Control'), 'public, max-age=60')
  assert.deepEqual((await published.json()).data, { revision: 1, document,
    photos: [{ slot: 'photos:0', approvalId: 'placed', alt: 'Accessible caption', caption: '', focal: '[0.5,0.5]' }] })
  assert.equal((await read('pages/home', {}, 'https://other.example.invalid')).headers.has('Access-Control-Allow-Origin'), false)
  assert.equal((await read('pages/home', { PUBLIC_CONTENT: undefined })).status, 404)
  assert.equal((await read('pages/home', { APP_ENV: 'production' })).status, 404)
  const derivative = await read('media/placed/320')
  assert.equal(derivative.headers.get('Cache-Control'), 'no-store')
  assert.equal(await derivative.text(), 'synthetic derivative')
  assert.equal((await read('media/unused/320')).status, 404)
  assert.equal((await read('media/placed/original')).status, 404)
  await db.prepare("DELETE FROM media_approvals WHERE id='placed'").run()
  assert.equal((await read('media/placed/320')).status, 404)
  assert.deepEqual((await (await read('pages/home')).json()).data.photos, [])
})
