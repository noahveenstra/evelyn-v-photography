import { readFile } from 'node:fs/promises'
import { hashPreviewPassword } from '../api/preview/worker.mjs'

const actor = process.argv[2]
const email = (process.argv[3] ?? '').trim().toLowerCase()
if (!/^[a-z0-9_-]{1,64}$/.test(actor ?? '') || email.length > 254 ||
    !/^[^\s'@]+@[^\s'@]+\.[^\s'@]+$/.test(email)) {
  throw new Error('Supply a stable admin actor ID and an email address.')
}
if (process.stdin.isTTY) throw new Error('Provide the password over standard input from an approved secret source.')
const password = (await readFile('/dev/stdin', 'utf8')).replace(/\r?\n$/, '')
if (password.length < 8 || password.length > 256) throw new Error('Use a password between 8 and 256 characters.')
const hash = await hashPreviewPassword(password)
process.stdout.write(`INSERT INTO admins (id, subject) VALUES ('${actor}', 'password:${actor}') ON CONFLICT(id) DO NOTHING;
INSERT INTO admin_passwords (actor_id, email, password_hash) VALUES ('${actor}', '${email}', '${hash}')
ON CONFLICT(actor_id) DO UPDATE SET email=excluded.email,password_hash=excluded.password_hash;\n`)
