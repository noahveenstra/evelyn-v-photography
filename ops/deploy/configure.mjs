import { readFile, writeFile } from 'node:fs/promises'

const [environment, output] = process.argv.slice(2)
if (!['preview', 'production'].includes(environment) || !output) throw new Error('Supply a target environment and output path.')
const config = JSON.parse(await readFile('api/wrangler.json', 'utf8'))
const target = config.env[environment]
const approvedOrigin = target.vars.ADMIN_ORIGIN
const requestedOrigin = process.env.API_ORIGIN || approvedOrigin
let origin
try {
  origin = new URL(requestedOrigin)
} catch {
  throw new Error('Set API_ORIGIN to the exact HTTPS origin for this environment.')
}
if (origin.protocol !== 'https:' || origin.origin !== requestedOrigin || origin.port)
  throw new Error('Set API_ORIGIN to the exact HTTPS origin for this environment.')
if (!process.env.CLOUDFLARE_ACCOUNT_ID || !/^[a-f0-9]{32}$/i.test(process.env.CLOUDFLARE_ACCOUNT_ID))
  throw new Error('Set CLOUDFLARE_ACCOUNT_ID for this environment.')
config.account_id = process.env.CLOUDFLARE_ACCOUNT_ID

for (const binding of target.d1_databases) {
  const id = process.env[binding.binding + '_ID'] || binding.database_id
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) ||
      config.d1_databases.some(db => db.database_id === id) ||
      config.env[environment === 'preview' ? 'production' : 'preview'].d1_databases.some(db => db.database_id === id))
    throw new Error('Provide a dedicated ' + binding.binding + ' ID for ' + environment + '.')
  binding.database_id = id
}
if (new Set(target.d1_databases.map(db => db.database_id)).size !== target.d1_databases.length)
  throw new Error('The CMS and CRM must use separate D1 databases.')
if (origin.hostname.endsWith('.workers.dev')) {
  if (environment !== 'preview' || origin.origin !== approvedOrigin)
    throw new Error('Use the configured Workers preview origin.')
  target.workers_dev = true
  delete target.routes
} else {
  target.workers_dev = false
  target.routes = [{ pattern: origin.hostname, custom_domain: true }]
}
target.vars.ADMIN_ORIGIN = origin.origin
target.vars.ADMIN_AUTH_MODE = 'password'
if (environment === 'preview' && (process.env.PUBLIC_CONTENT || target.vars.PUBLIC_CONTENT) === 'enabled') {
  const siteOrigin = process.env.PUBLIC_SITE_ORIGIN || target.vars.PUBLIC_SITE_ORIGIN
  const site = new URL(siteOrigin ?? '')
  if (site.protocol !== 'https:' || site.origin !== siteOrigin)
    throw new Error('Set PUBLIC_SITE_ORIGIN to the exact HTTPS website origin.')
  target.vars.PUBLIC_CONTENT = 'enabled'
  target.vars.PUBLIC_SITE_ORIGIN = site.origin
} else {
  delete target.vars.PUBLIC_CONTENT
  delete target.vars.PUBLIC_SITE_ORIGIN
}
if (process.env.CRM_ENABLED === 'enabled') target.vars.CRM_ENABLED = 'enabled'
if (process.env.CRM_INTAKE === 'enabled') {
  const site = new URL(process.env.INQUIRY_ORIGIN ?? '')
  if (target.vars.CRM_ENABLED !== 'enabled' || site.protocol !== 'https:' || site.origin !== process.env.INQUIRY_ORIGIN)
    throw new Error('Enable the CRM and set the exact HTTPS INQUIRY_ORIGIN before opening intake.')
  target.vars.CRM_INTAKE = 'enabled'
  target.vars.INQUIRY_ORIGIN = site.origin
  target.triggers = { crons: ['*/5 * * * *'] }
}
await writeFile(output, JSON.stringify(config, null, 2), { mode: 0o600, flag: 'wx' })
