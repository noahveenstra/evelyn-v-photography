import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { build } from 'esbuild'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import { generateKeyPair, exportJWK, SignJWT } from 'jose'

// Reuse the repository's pinned browser tooling and the runner's installed browser.
const browserPath =
  process.env.CRM_CHROMIUM ||
  ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
test(
  'CRM admin, intake and scoped questionnaire in mobile and desktop Chromium',
  { skip: !browserPath && !process.env.CI },
  async (t) => {
    assert.ok(browserPath, 'Chromium executable required on CI')
    const { chromium } = createRequire(
      new URL('../admin/media/package.json', import.meta.url),
    )('playwright-core')
    const origin = 'https://localhost',
      issuer = 'https://synthetic-crm.cloudflareaccess.com'
    const keys = await generateKeyPair('RS256')
    const jwk = { ...(await exportJWK(keys.publicKey)), kid: 'fixture' }
    const jwt = await new SignJWT({ type: 'app' })
      .setProtectedHeader({ alg: 'RS256', kid: 'fixture' })
      .setSubject('fixture')
      .setIssuer(issuer)
      .setAudience('fixture')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(keys.privateKey)
    const bundle = await build({
      entryPoints: ['api/worker.ts'],
      bundle: true,
      write: false,
      format: 'esm',
      loader: { '.html': 'text' },
    })
    const outbound = []
    const mf = new Miniflare(
      convertV4MiniflareOptions({
        workers: [
          {
            name: 'crm-browser',
            modules: true,
            script: bundle.outputFiles[0].text,
            compatibilityDate: '2026-11-23',
            d1Databases: ['CMS_DB', 'CRM_DB'],
            bindings: {
              APP_ENV: 'local',
              ADMIN_ORIGIN: origin,
              ACCESS_MFA_POLICY: 'required',
              ACCESS_ISSUER: issuer,
              ACCESS_AUDIENCE: 'fixture',
            },
            outboundService(req) {
              outbound.push(req.url)
              assert.equal(req.url, issuer + '/cdn-cgi/access/certs')
              return Response.json({ keys: [jwk] })
            },
          },
        ],
      }),
    )
    t.after(() => mf.dispose())
    for (const [binding, migration] of [
      ['CMS_DB', 'cms/0002_admin'],
      ['CRM_DB', 'crm/0001_foundation'],
      ['CRM_DB', 'crm/0010_private_crm'],
    ]) {
      const db = await mf.getD1Database(binding)
      for (const sql of (
        await readFile('api/migrations/' + migration + '.sql', 'utf8')
      )
        .split(';')
        .filter((x) => x.trim()))
        await db.prepare(sql).run()
    }
    const cms = await mf.getD1Database('CMS_DB'),
      crm = await mf.getD1Database('CRM_DB')
    await cms
      .prepare("INSERT INTO admins(id,subject) VALUES('actor','fixture')")
      .run()
    const browser = await chromium.launch({
      executablePath: browserPath,
      args: ['--no-sandbox'],
    })
    t.after(() => browser.close())
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1440, height: 900 },
    ]) {
      const context = await browser.newContext({ viewport })
      try {
        const admin = await context.newPage(),
          client = await context.newPage()
        const name = 'Fixture ' + viewport.width
        await context.route('**/*', async (route) => {
          const req = route.request()
          if (new URL(req.url()).origin !== origin) return route.abort()
          const headers = { ...req.headers() }
          if (req.frame().page() === admin)
            headers['Cf-Access-Jwt-Assertion'] = jwt
          const response = await mf.dispatchFetch(req.url(), {
            method: req.method(),
            headers,
            body: req.postDataBuffer() ?? undefined,
          })
          await route.fulfill({
            status: response.status,
            headers: Object.fromEntries(response.headers),
            body: Buffer.from(await response.arrayBuffer()),
          })
        })
        for (const path of ['/admin/crm', '/api/v1/admin/crm/export'])
          assert.equal((await client.goto(origin + path)).status(), 401)
        await client.goto(origin + '/crm/inquiry')
        await client.keyboard.press('Tab')
        assert.equal(
          await client.locator(':focus').getAttribute('name'),
          'name',
        )
        await client.getByLabel('Fixture name').fill(name)
        await client.getByLabel('Fixture email').fill('fixture@example.invalid')
        await client.getByRole('button', { name: 'Submit' }).click()
        await client
          .getByRole('status')
          .filter({ hasText: 'Received' })
          .waitFor()
        await admin.goto(origin + '/admin/crm')
        await admin.locator('summary').filter({ hasText: 'inquiries' }).click()
        await admin.locator('pre').filter({ hasText: name }).first().waitFor()
        const form = (title) =>
          admin
            .locator('form')
            .filter({
              has: admin.getByRole('heading', { name: title, exact: true }),
            })
        async function save(title) {
          const button = form(title).getByRole('button')
          const completed = admin.waitForResponse(
            (r) =>
              r.url() === origin + '/api/v1/admin/crm' &&
              r.request().method() === 'GET',
          )
          await button.click()
          await completed
          await admin.waitForFunction(
            () =>
              document.querySelector('section button') &&
              ![...document.querySelectorAll('section button')].some(
                (b) => b.getAttribute('aria-disabled') === 'true',
              ),
          )
        }
        const template = form('Template version')
        await template.getByLabel('Field labels').fill(name + ' question')
        const profile = form('Client profile')
        await profile.getByLabel('name', { exact: true }).fill(name)
        await profile
          .getByLabel('email', { exact: true })
          .fill('fixture@example.invalid')
        await profile.getByLabel('inquiryId').selectOption({ label: name })
        await save('Client profile')
        assert.equal(
          await template.getByLabel('Field labels').inputValue(),
          name + ' question',
          'saving another form must preserve pending field labels',
        )
        assert.equal(
          await admin.locator(':focus').textContent(),
          'Client profile',
        )
        await save('Template version')
        const instance = form('Questionnaire')
        await instance.getByLabel('clientId').selectOption({ label: name })
        await instance.getByLabel('templateId').selectOption(
          await crm
            .prepare('SELECT id FROM crm_templates WHERE fields=?')
            .bind(JSON.stringify([name + ' question']))
            .first('id'),
        )
        await save('Questionnaire')
        const create = form('Create link')
        await create
          .locator('select')
          .selectOption(
            await crm
              .prepare(
                'SELECT i.id FROM crm_instances i JOIN crm_clients c ON c.id=i.client_id WHERE c.name=?',
              )
              .bind(name)
              .first('id'),
          )
        await save('Create link')
        const link = await admin.getByRole('status').textContent()
        assert.ok(
          await admin.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          'admin fits viewport with issued link',
        )
        await client.goto(link)
        await client
          .getByLabel(name + ' question')
          .fill('Synthetic answer ' + viewport.width)
        await client
          .getByRole('status')
          .filter({ hasText: /^Saved$/ })
          .waitFor()
        assert.equal(new URL(client.url()).hash, '')
        await client.reload()
        assert.equal(
          await client.getByLabel(name + ' question').inputValue(),
          'Synthetic answer ' + viewport.width,
        )
        await client.getByRole('button', { name: 'Submit' }).click()
        await client
          .getByRole('status')
          .filter({ hasText: 'Submitted' })
          .waitFor()
        const downloaded = admin.waitForEvent('download')
        await admin
          .getByRole('link', { name: 'Export clients and responses' })
          .click()
        assert.match(
          await readFile(await (await downloaded).path(), 'utf8'),
          new RegExp('Synthetic answer ' + viewport.width),
        )
        assert.equal(
          (await client.goto(origin + '/api/v1/admin/crm/export')).status(),
          401,
        )
      } finally {
        await context.close()
      }
    }
    assert.equal(
      await crm.prepare('SELECT count(*) n FROM crm_fake_receipts').first('n'),
      2,
    )
    assert.equal(
      await crm
        .prepare('SELECT count(*) n FROM crm_outbox WHERE sent=1')
        .first('n'),
      2,
    )
    assert.deepEqual([...new Set(outbound)], [issuer + '/cdn-cgi/access/certs'])
  },
)
