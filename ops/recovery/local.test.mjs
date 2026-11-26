import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { access, mkdtemp, readdir, stat, readFile, rm, writeFile } from 'node:fs/promises'
import { getPlatformProxy } from 'wrangler'

test('local CLI preserves separated D1 and three R2 stores, detects damage and caps size', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'evp-drill-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const env = { ...process.env, EVP_CRM_KEY: randomBytes(32).toString('hex'), EVP_CONTENT_KEY: randomBytes(32).toString('hex') }
  const run = (cmd, src, dest) => promisify(execFile)(process.execPath,
    ['ops/recovery/local.mjs', cmd, join(dir, src), join(dir, dest)], { env })
  const bindings = name => getPlatformProxy({ configPath: 'api/wrangler.json', persist: { path: join(dir, name, 'v3') } })
  async function verifyState(name) {
    const target = await bindings(name)
    try {
      for (const bucket of ['ORIGINALS', 'STAGING', 'DERIVATIVES']) {
        const object = await target.env[bucket].get('same/key')
        assert.equal(object.customMetadata.label, bucket)
        assert.equal(await object.text(), bucket)
      }
      for (const scope of ['cms', 'crm']) {
        assert.equal(await target.env[scope.toUpperCase() + '_DB'].prepare('SELECT note FROM fixture').first('note'), 'synthetic ' + scope + '\nline two')
      }
    } finally { await target.dispose() }
  }
  const source = await bindings('source')
  try {
    for (const scope of ['cms', 'crm']) {
      const db = source.env[scope.toUpperCase() + '_DB']
      await db.exec(await readFile('api/migrations/' + scope + '/0001_foundation.sql', 'utf8'))
      await db.prepare('CREATE TABLE fixture (id INTEGER PRIMARY KEY, note TEXT)').run()
      await db.prepare('INSERT INTO fixture(note) VALUES (?)').bind('synthetic ' + scope + '\nline two').run()
    }
    for (const bucket of ['ORIGINALS', 'STAGING', 'DERIVATIVES']) {
      await source.env[bucket].put('same/key', bucket, { customMetadata: { label: bucket } })
    }
  } finally { await source.dispose() }
  await run('backup', 'source', 'archive')
  const archive = join(dir, 'archive')
  const files = await readdir(archive)
  assert.deepEqual(files.sort(), ['COMPLETE', 'checkpoint.json', 'cms.enc', 'crm.enc', 'media.enc'])
  for (const file of files) {
    const path = join(archive, file)
    const bytes = await readFile(path)
    for (const marker of ['synthetic cms', 'synthetic crm', 'same/key', env.EVP_CRM_KEY, env.EVP_CONTENT_KEY]) {
      assert.equal(bytes.includes(marker), false)
    }
    assert.equal((await stat(path)).mode & 0o077, 0)
  }
  await run('restore', 'archive', 'restored')
  for (const scope of ['cms', 'crm']) await assert.rejects(access(join(dir, 'restored', scope + '.sql')), { code: 'ENOENT' })
  await assert.rejects(run('restore', 'archive', 'restored'))
  await verifyState('restored')
  await run('export', 'archive', 'portable')
  const manifest = JSON.parse(await readFile(join(dir, 'portable/manifest.json')))
  assert.equal(manifest.entries.length, 3)
  for (const record of manifest.entries) assert.equal(await readFile(join(dir, 'portable/objects', record.sha256), 'utf8'), record.bucket)
  const file = join(dir, 'archive/crm.enc')
  const damaged = await readFile(file)
  damaged[20] ^= 1
  await writeFile(file, damaged)
  await assert.rejects(run('export', 'archive', 'bad'))
  await assert.rejects(access(join(dir, 'bad')))
  await assert.rejects(run('restore', 'archive', 'failed-restore'))
  await assert.rejects(access(join(dir, 'failed-restore')), { code: 'ENOENT' })
  await verifyState('restored')
  await verifyState('source')
  const over = await bindings('source')
  try { await over.env.ORIGINALS.put('large-fixture', new Uint8Array(16 * 1024 * 1024)) } finally { await over.dispose() }
  await assert.rejects(run('backup', 'source', 'oversize'))
  await assert.rejects(access(join(dir, 'oversize')))
})
