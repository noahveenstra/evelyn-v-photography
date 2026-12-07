import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:https'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { test } from 'node:test'
import { getPlatformProxy, unstable_splitSqlQuery } from 'wrangler'
import { hashPreviewPassword } from '../preview/worker.mjs'
import worker from '../worker.ts'

const browserPath = process.env.MEDIA_CHROMIUM ||
  ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)

test('admin form submits and signs out through normal Chromium navigation', { skip: !browserPath && !process.env.CI }, async t => {
  assert.ok(browserPath, 'Chromium executable required on CI')
  const { chromium } = createRequire(new URL('../admin/media/package.json', import.meta.url))('playwright-core')
  const platform = await getPlatformProxy({ configPath: 'api/wrangler.json', persist: false })
  t.after(() => platform.dispose())
  const db = platform.env.CMS_DB
  for (const file of ['0002_admin', '0003_admin_passwords']) {
    const sql = await readFile('api/migrations/cms/' + file + '.sql', 'utf8')
    for (const statement of unstable_splitSqlQuery(sql)) await db.prepare(statement).run()
  }
  const email = 'browser-fixture@example.invalid'
  const password = 'synthetic-browser-password'
  await db.prepare("INSERT INTO admins (id,subject) VALUES ('browser-fixture','browser-fixture')").run()
  await db.prepare("INSERT INTO admin_passwords VALUES ('browser-fixture',?,?)")
    .bind(email, await hashPreviewPassword(password)).run()

  const directory = await mkdtemp(join(tmpdir(), 'evp-admin-browser-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const key = join(directory, 'key.pem'), cert = join(directory, 'cert.pem')
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
    '-subj', '/CN=127.0.0.1', '-keyout', key, '-out', cert], { stdio: 'ignore' })
  const posts = []
  const server = createServer({ key: await readFile(key), cert: await readFile(cert) }, async (request, reply) => {
    const method = request.method
    const body = method === 'POST' ? Readable.toWeb(request) : undefined
    const response = await worker.fetch(new Request(origin + request.url, {
      method, headers: request.headers, body, duplex: 'half',
    }), env)
    if (method === 'POST') posts.push({ origin: request.headers.origin, status: response.status })
    reply.writeHead(response.status, Object.fromEntries(response.headers))
    reply.end(Buffer.from(await response.arrayBuffer()))
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => {
    server.close()
    server.closeAllConnections()
  })
  const origin = 'https://127.0.0.1:' + server.address().port
  const env = { ...platform.env, APP_ENV: 'preview', ADMIN_ORIGIN: origin, ADMIN_AUTH_MODE: 'password' }
  const browser = await chromium.launch({ executablePath: browserPath, args: ['--no-sandbox'] })
  t.after(() => browser.close())
  const context = await browser.newContext({ ignoreHTTPSErrors: true })
  const page = await context.newPage()
  let downloads = 0
  page.on('download', () => { downloads++ })
  const submit = (button, path) => Promise.all([
    page.waitForResponse(response => response.request().method() === 'POST' && new URL(response.url()).pathname === path),
    page.getByRole('button', { name: button }).click(),
  ])
  await page.goto(origin + '/')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('incorrect-password')
  await submit('Sign in', '/admin/sign-in')
  assert.deepEqual(posts.at(-1), { origin, status: 401 })
  await page.getByRole('alert').filter({ hasText: 'That email or password' }).waitFor()

  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await submit('Sign in', '/admin/sign-in')
  assert.deepEqual(posts.at(-1), { origin, status: 303 })
  const heading = page.getByRole('heading', { name: 'Website admin' })
  await heading.waitFor()
  const navigation = page.getByRole('navigation', { name: 'Admin navigation' })
  const overview = navigation.getByRole('link', { name: 'Overview' })
  const pages = navigation.getByRole('link', { name: /^(Website pages|Pages)$/ })
  assert.equal(await overview.getAttribute('aria-current'), 'page')
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 850 })
    const [rail, title, first, second] = await Promise.all([
      navigation.boundingBox(), heading.boundingBox(), overview.boundingBox(), pages.boundingBox(),
    ])
    assert.ok(rail.x + rail.width <= title.x, `navigation must sit left of content at ${width}px`)
    assert.ok(second.y >= first.y + first.height, `navigation must stack vertically at ${width}px`)
  }
  await submit('Sign out', '/admin/sign-out')
  assert.deepEqual(posts.at(-1), { origin, status: 303 })
  await page.getByRole('heading', { name: 'Sign in to admin' }).waitFor()
  assert.equal(downloads, 0)
})
