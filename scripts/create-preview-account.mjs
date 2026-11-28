import { readFile } from 'node:fs/promises'
import { hashPreviewPassword } from '../api/preview/worker.mjs'

const email = (process.argv[2] ?? '').trim().toLowerCase()
if (email.length > 254 || !/^[^\s'@]+@[^\s'@]+\.[^\s'@]+$/.test(email)) {
  throw new Error('Supply the preview account email as the only command argument.')
}
if (process.stdin.isTTY) throw new Error('Pipe the password from a hidden prompt or password manager.')
const password = (await readFile('/dev/stdin', 'utf8')).replace(/\r?\n$/, '')
if (password.length < 16 || password.length > 256) {
  throw new Error('Use a unique password between 16 and 256 characters.')
}
const hash = await hashPreviewPassword(password)
process.stdout.write(`INSERT INTO preview_accounts (email, password_hash) VALUES ('${email}', '${hash}')
ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash;\n`)
