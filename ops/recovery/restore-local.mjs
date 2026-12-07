import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { getPlatformProxy } from 'wrangler'

const [sourceInput, targetInput] = process.argv.slice(2)
const bindings = ['ORIGINALS', 'STAGING', 'DERIVATIVES']
const fields = {
  CacheControl: 'cacheControl', ContentDisposition: 'contentDisposition', ContentEncoding: 'contentEncoding',
  ContentLanguage: 'contentLanguage', ContentType: 'contentType',
}
const digest = data => createHash('sha256').update(data).digest('hex')

async function restore() {
  if (!sourceInput || !targetInput) throw new Error('Supply a verified snapshot and a fresh local state path.')
  const source = resolve(sourceInput), target = resolve(targetInput), configPath = 'api/wrangler.json'
  execFileSync('python3', ['ops/recovery/hosted.py', 'verify', source], { stdio: ['ignore', 'ignore', 'ignore'] })
  const manifest = JSON.parse(await readFile(join(source, 'manifest.json'), 'utf8'))
  if (manifest.objects.some(item => item.bytes > 32 * 1024 * 1024))
    throw new Error('An object exceeds the local recovery limit.')
  await mkdir(target, { mode: 0o700 })
  try {
    for (const scope of ['cms', 'crm']) {
      execFileSync(process.execPath, [
        'node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', scope.toUpperCase() + '_DB',
        '--local', '--persist-to', target, '--config', configPath, '--file', join(source, scope + '.sql'),
      ], { stdio: 'ignore', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } })
    }
    const platform = await getPlatformProxy({ configPath, persist: { path: join(target, 'v3') }, remoteBindings: false })
    try {
      for (const name of ['cms', 'crm']) {
        const db = platform.env[name.toUpperCase() + '_DB']
        const result = await db.prepare('SELECT version FROM ' + name + '_schema WHERE version = 1').first()
        if (!result) throw new Error('A database schema could not be reopened.')
      }
      for (const item of manifest.objects) {
        if (!bindings.includes(item.binding)) throw new Error('Unknown bucket binding.')
        const bucket = platform.env[item.binding]
        const httpMetadata = Object.fromEntries(Object.entries(fields)
          .filter(([field]) => item.metadata[field] !== undefined)
          .map(([field, property]) => [property, item.metadata[field]]))
        const expires = item.metadata.ExpiresString ?? item.metadata.Expires
        if (expires) httpMetadata.cacheExpiry = new Date(expires)
        const data = await readFile(join(source, item.file))
        if (digest(data) !== item.sha256) throw new Error('An object changed before restore.')
        await bucket.put(item.key, data, { httpMetadata, customMetadata: item.metadata.Metadata })
        const object = await bucket.get(item.key)
        if (!object || digest(Buffer.from(await object.arrayBuffer())) !== item.sha256)
          throw new Error('A restored object failed the checksum check.')
      }
    } finally {
      await platform.dispose()
    }
    console.log('Restored and reopened both local D1 databases and verified ' + manifest.objects.length + ' media objects.')
  } catch (error) {
    await rm(target, { recursive: true, force: true })
    throw error
  }
}

restore().catch(() => {
  console.error('Local archive restore failed. Check the verified source and use a fresh destination.')
  process.exitCode = 1
})
