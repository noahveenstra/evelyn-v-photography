import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { appendFile, open, rename, rm, stat } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'

const [mode, path, destination, database] = process.argv.slice(2)
const secret = process.env.DEPLOY_BACKUP_KEY ?? ''
if (!/^[a-f0-9]{64}$/i.test(secret)) throw new Error('Set DEPLOY_BACKUP_KEY to a 32-byte hex key.')
if (!['encrypt', 'decrypt'].includes(mode) || !path || !destination || !['cms','crm','archive'].includes(database))
  throw new Error('Supply encrypt or decrypt, the source, destination and checkpoint label.')
const key = Buffer.from(secret, 'hex')
const aad = Buffer.from(database === 'archive' ? 'evp-hosted-backup-v1' : 'evp-d1-checkpoint-v1:' + database)
const temporary = destination + '.partial'
try {
  if (mode === 'encrypt') {
    const nonce = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, nonce).setAAD(aad)
    const output = createWriteStream(temporary, { flags: 'wx', mode: 0o600 })
    output.write(nonce)
    await pipeline(createReadStream(path), cipher, output)
    await appendFile(temporary, cipher.getAuthTag())
  } else {
    const { size } = await stat(path)
    if (size <= 28) throw new Error('Checkpoint file is incomplete.')
    const file = await open(path, 'r')
    const nonce = Buffer.alloc(12), tag = Buffer.alloc(16)
    try {
      await file.read(nonce, 0, nonce.length, 0)
      await file.read(tag, 0, tag.length, size - tag.length)
    } finally {
      await file.close()
    }
    const decipher = createDecipheriv('aes-256-gcm', key, nonce).setAAD(aad).setAuthTag(tag)
    await pipeline(createReadStream(path, { start: 12, end: size - 17 }), decipher,
      createWriteStream(temporary, { flags: 'wx', mode: 0o600 }))
  }
  await rename(temporary, destination)
} catch (error) {
  await rm(temporary, { force: true })
  throw error
}
