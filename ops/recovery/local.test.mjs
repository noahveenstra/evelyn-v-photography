import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash, randomBytes } from 'node:crypto'
import { access, mkdtemp, readdir, stat, readFile, rm, writeFile } from 'node:fs/promises'
import { getPlatformProxy } from 'wrangler'

test('local CLI preserves separated D1 and three R2 stores, detects damage and caps size', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'evp-drill-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const env = { ...process.env, EVP_CRM_KEY: randomBytes(32).toString('hex'), EVP_CONTENT_KEY: randomBytes(32).toString('hex') }
  const run = (cmd, src, dest) => promisify(execFile)(process.execPath,
    ['ops/recovery/local.mjs', cmd, join(dir, src), join(dir, dest)], { env })
  const failSafely = async (...args) => {
    const error = await run(...args).then(() => null, result => result)
    assert.ok(error)
    const output = String(error.stdout ?? '') + String(error.stderr ?? '')
    assert.match(output, /Local recovery operation failed/)
    assert.equal(output.includes(env.EVP_CRM_KEY), false)
    assert.equal(output.includes(env.EVP_CONTENT_KEY), false)
  }
  const bindings = name => getPlatformProxy({ configPath: 'api/wrangler.json', persist: { path: join(dir, name, 'v3') } })
  async function verifyState(name) {
    const target = await bindings(name)
    try {
      for (const bucket of ['ORIGINALS', 'STAGING', 'DERIVATIVES']) {
        const object = await target.env[bucket].get('same/key')
        assert.equal(object.customMetadata.label, bucket)
        assert.equal(await object.text(), bucket)
      }
      const max = await target.env.ORIGINALS.get('max')
      assert.equal(max.customMetadata.label, 'max')
      assert.equal(max.httpMetadata.contentType, 'application/octet-stream')
      assert.equal(createHash('sha256').update(Buffer.from(await max.arrayBuffer())).digest('hex'), largeHash)
      const staging = await target.env.STAGING.get('variant')
      const derivative = await target.env.DERIVATIVES.get('variant')
      assert.equal(staging.customMetadata.label, 'staging variant')
      assert.equal(derivative.customMetadata.label, 'approved variant')
      assert.equal(variantHash(Buffer.from(await staging.arrayBuffer())), variantHash(stagingVariant))
      assert.equal(variantHash(Buffer.from(await derivative.arrayBuffer())), variantHash(derivativeVariant))
      for (const scope of ['cms', 'crm']) {
        assert.equal(await target.env[scope.toUpperCase() + '_DB'].prepare('SELECT note FROM fixture').first('note'), 'synthetic ' + scope + '\nline two')
      }
    } finally { await target.dispose() }
  }
  const large = Buffer.alloc(32 * 1024 * 1024)
  for (let offset = 0; offset < large.length; offset += 65536) large.writeUInt32LE(offset, offset)
  const largeHash = createHash('sha256').update(large).digest('hex')
  const stagingVariant = Buffer.alloc(6 * 1024 * 1024, 0x53)
  const derivativeVariant = Buffer.alloc(2 * 1024 * 1024, 0x44)
  const variantHash = bytes => createHash('sha256').update(bytes).digest('hex')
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
    await source.env.ORIGINALS.put('max', large, { httpMetadata: { contentType: 'application/octet-stream' }, customMetadata: { label: 'max' } })
    await source.env.STAGING.put('variant', stagingVariant, { customMetadata: { label: 'staging variant' } })
    await source.env.DERIVATIVES.put('variant', derivativeVariant, { customMetadata: { label: 'approved variant' } })
  } finally { await source.dispose() }
  await run('backup', 'source', 'archive')
  const archive = join(dir, 'archive')
  assert.equal((await stat(archive)).mode & 0o077, 0)
  assert.equal((await stat(join(archive, 'chunks'))).mode & 0o077, 0)
  const files = await readdir(archive)
  assert.deepEqual(files.sort(), ['COMPLETE', 'checkpoint.json', 'chunks', 'cms.enc', 'crm.enc', 'media-v2.enc'])
  const chunkFiles = await readdir(join(archive, 'chunks'))
  for (const file of [...files.filter(file => file !== 'chunks'), ...chunkFiles.map(name => 'chunks/' + name)]) {
    const path = join(archive, file)
    const bytes = await readFile(path)
    for (const marker of ['synthetic cms', 'synthetic crm', 'same/key', env.EVP_CRM_KEY, env.EVP_CONTENT_KEY,
      large.subarray(0, 256), Buffer.alloc(64, 0x53), Buffer.alloc(64, 0x44)]) {
      assert.equal(bytes.includes(marker), false)
    }
    assert.equal((await stat(path)).mode & 0o077, 0)
  }
  await run('restore', 'archive', 'restored')
  for (const scope of ['cms', 'crm']) await assert.rejects(access(join(dir, 'restored', scope + '.sql')), { code: 'ENOENT' })
  await failSafely('restore', 'archive', 'restored')
  await verifyState('restored')
  await run('export', 'archive', 'portable')
  const manifest = JSON.parse(await readFile(join(dir, 'portable/manifest.json')))
  assert.equal(manifest.entries.length, 6)
  for (const record of manifest.entries) {
    const data = await readFile(join(dir, 'portable/objects', record.sha256))
    if (record.key === 'same/key') assert.equal(data.toString(), record.bucket)
    else if (record.key === 'max') assert.equal(createHash('sha256').update(data).digest('hex'), largeHash)
    else if (record.bucket === 'STAGING') assert.equal(createHash('sha256').update(data).digest('hex'), variantHash(stagingVariant))
    else assert.equal(createHash('sha256').update(data).digest('hex'), variantHash(derivativeVariant))
  }
  const file = join(dir, 'archive/chunks/0-0.enc')
  const damaged = await readFile(file)
  damaged[20] ^= 1
  await writeFile(file, damaged)
  await failSafely('export', 'archive', 'bad')
  await assert.rejects(access(join(dir, 'bad')))
  await failSafely('restore', 'archive', 'failed-restore')
  await assert.rejects(access(join(dir, 'failed-restore')), { code: 'ENOENT' })
  await verifyState('restored')
  await verifyState('source')
  const over = await bindings('source')
  try { await over.env.ORIGINALS.put('large-fixture', new Uint8Array(32 * 1024 * 1024 + 1)) } finally { await over.dispose() }
  await failSafely('backup', 'source', 'oversize')
  await assert.rejects(access(join(dir, 'oversize')))
})


test('256 small media objects restore and overflow preserves the verified checkpoint', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'evp-count-drill-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const env = { ...process.env, EVP_CRM_KEY: randomBytes(32).toString('hex'), EVP_CONTENT_KEY: randomBytes(32).toString('hex') }
  const run = (cmd, src, dest) => promisify(execFile)(process.execPath,
    ['ops/recovery/local.mjs', cmd, join(dir, src), join(dir, dest)], { env })
  const failSafely = async (...args) => {
    const error = await run(...args).then(() => null, result => result)
    assert.ok(error)
    const output = String(error.stdout ?? '') + String(error.stderr ?? '')
    assert.match(output, /Local recovery operation failed/)
    assert.equal(output.includes(env.EVP_CRM_KEY), false)
    assert.equal(output.includes(env.EVP_CONTENT_KEY), false)
  }
  const bindings = name => getPlatformProxy({ configPath: 'api/wrangler.json', persist: { path: join(dir, name, 'v3') } })
  const source = await bindings('source')
  const fixture = Buffer.from('bounded media fixture')
  const expected = new Map()
  try {
    for (const scope of ['cms', 'crm']) {
      await source.env[scope.toUpperCase() + '_DB'].exec(await readFile('api/migrations/' + scope + '/0001_foundation.sql', 'utf8'))
    }
    for (let i = 0; i < 256; i++) {
      const bucket = ['ORIGINALS', 'STAGING', 'DERIVATIVES'][i % 3]
      const objectKey = 'fixture/' + String(i).padStart(3, '0')
      const data = Buffer.from(fixture.toString() + '/' + i)
      expected.set(bucket + '/' + objectKey, data.toString('hex'))
      await source.env[bucket].put(objectKey, data, { customMetadata: { sequence: String(i) } })
    }
  } finally { await source.dispose() }
  const sourceCheck = await bindings('source')
  let sourceCount = 0
  try {
    for (const bucket of ['ORIGINALS', 'STAGING', 'DERIVATIVES']) {
      const page = await sourceCheck.env[bucket].list({ limit: 300 })
      sourceCount += page.objects.length
    }
  } finally { await sourceCheck.dispose() }
  assert.equal(sourceCount, 256)
  const backupResult = await run('backup', 'source', 'verified')
  assert.equal(JSON.parse(backupResult.stdout).objects, 256)
  assert.ok(JSON.parse(backupResult.stdout).objectBytes < 16 * 1024 * 1024)
  const checkpointBytes = await readFile(join(dir, 'verified/media-v2.enc'))
  const checkpointManifest = await readFile(join(dir, 'verified/checkpoint.json'))
  const verifiedEntries = await readdir(join(dir, 'verified/chunks'))
  const verifiedChunks = new Map()
  for (const name of verifiedEntries) verifiedChunks.set(name, await readFile(join(dir, 'verified/chunks', name)))

  const overflowSource = await bindings('source')
  try { await overflowSource.env.ORIGINALS.put('fixture/overflow', fixture) } finally { await overflowSource.dispose() }
  await failSafely('backup', 'source', 'overflow')
  await assert.rejects(access(join(dir, 'overflow')), { code: 'ENOENT' })
  assert.deepEqual(await readFile(join(dir, 'verified/media-v2.enc')), checkpointBytes)
  assert.deepEqual(await readFile(join(dir, 'verified/checkpoint.json')), checkpointManifest)
  for (const [name, contents] of verifiedChunks) assert.deepEqual(await readFile(join(dir, 'verified/chunks', name)), contents)
  assert.deepEqual(await readFile(join(dir, 'verified/checkpoint.json')), checkpointManifest)
  const changedSource = await bindings('source')
  try {
    let sourceCountAfterFailure = 0
    for (const bucket of ['ORIGINALS', 'STAGING', 'DERIVATIVES']) {
      const sourcePage = await changedSource.env[bucket].list({ limit: 300 })
      sourceCountAfterFailure += sourcePage.objects.length
      if (bucket === 'ORIGINALS') assert.ok(sourcePage.objects.some(object => object.key === 'fixture/overflow'))
    }
    assert.equal(sourceCountAfterFailure, 257)
  } finally { await changedSource.dispose() }
  const restoreResult = await run('restore', 'verified', 'recovered')
  assert.equal(JSON.parse(restoreResult.stdout).objects, 256)
  const recovered = await bindings('recovered')
  try {
    for (const [identity, expectedHex] of expected) {
      const separator = identity.indexOf('/')
      const bucket = identity.slice(0, separator)
      const objectKey = identity.slice(separator + 1)
      const object = await recovered.env[bucket].get(objectKey)
      assert.ok(object, 'missing restored object ' + identity)
      assert.equal(Buffer.from(await object.arrayBuffer()).toString('hex'), expectedHex)
      assert.equal(object.customMetadata.sequence, String(Number(objectKey.slice(-3))))
    }
    assert.equal(expected.size, 256)
    assert.equal((await recovered.env.ORIGINALS.get('fixture/overflow')), null)
  } finally { await recovered.dispose() }
  await failSafely('backup', 'source', 'verified')
  assert.deepEqual(await readFile(join(dir, 'verified/media-v2.enc')), checkpointBytes)
  assert.deepEqual(await readFile(join(dir, 'verified/checkpoint.json')), checkpointManifest)
  for (const [name, contents] of verifiedChunks) assert.deepEqual(await readFile(join(dir, 'verified/chunks', name)), contents)
})
