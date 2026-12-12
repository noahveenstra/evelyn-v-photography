import { inquiryFields } from '../admin/crm/inquiry.ts'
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
      ['CRM_DB', 'crm/0011_inquiry_fields'],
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
        const page = (await readFile('concepts/editorial-starter/inquire/index.html', 'utf8'))
          .replace('{{inquiryFields}}', inquiryFields).replace('{{inquiryConfig}}', '')
        const keys = []
        await context.route('**/*', async (route) => {
          const req = route.request()
          if (new URL(req.url()).origin !== origin) return route.abort()
          const path = new URL(req.url()).pathname
          if (path === '/inquire/') return route.fulfill({ contentType: 'text/html',
            body: '<meta name="viewport" content="width=device-width, initial-scale=1">' +
              '<link rel="stylesheet" href="/site.css">' + page + '<script type="module" src="/site.js"></script>' })
          if (path === '/site.js' || path === '/site.css') return route.fulfill({ path: 'concepts/editorial-starter' + path })
          if (/^\/(images|paper|fonts)\//.test(path)) return route.abort()
          const headers = { ...req.headers() }
          if (req.frame().page() === admin)
            headers['Cf-Access-Jwt-Assertion'] = jwt
          const response = await mf.dispatchFetch(req.url(), {
            method: req.method(),
            headers,
            body: req.postDataBuffer() ?? undefined,
          })
          if (path === '/api/v1/crm/inquiry') {
            keys.push(req.postDataJSON().requestKey)
            assert.equal(response.status, 200)
            // Simulate losing the first response after D1 has accepted the submission.
            if (keys.length === 1) return route.abort()
          }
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
        await client.goto(origin + '/inquire/')
        const send = client.getByRole('button', { name: 'Send inquiry' })
        await send.click()
        assert.equal(await client.locator(':focus').getAttribute('name'), 'name')
        assert.equal(await client.locator('[name=pronouns]').count(), 0)
        const answers = {
          name: 'Fixture', lastName: String(viewport.width), email: 'fixture@example.invalid',
          message: 'Dinner outdoors <b>with friends</b>', why: 'The portraits', questions: 'What if it rains?',
          budget: 'Undecided', location: 'Garden', partner: 'Test', partnerLastName: 'Partner',
          referral: 'A friend', instagram: 'sample', phone: 'Test',
        }
        for (const [key, value] of Object.entries(answers)) await client.fill('[name="' + key + '"]', value)
        await client.selectOption('[name=service]', 'Wedding')
        await client.selectOption('[name=flexible]', { index: 2 })
        await send.click()
        assert.equal(await client.locator(':focus').getAttribute('name'), 'date')
        assert.equal(keys.length, 0)
        await client.fill('[name=date]', 'Autumn')
        await send.click()
        await client.getByRole('status').filter({ hasText: 'confirm delivery' }).waitFor()
        assert.equal(await client.inputValue('[name=message]'), answers.message)
        await send.click()
        await client.locator('#receipt:visible').waitFor()
        assert.equal(keys.length, 2)
        assert.equal(keys[0], keys[1])
        assert.equal(await client.evaluate(() => document.documentElement.scrollWidth), viewport.width)
        await admin.goto(origin + '/admin/crm')
        await admin.locator('#records-inquiries').getByRole('heading', { name, exact: true }).waitFor()
        const inquiry = admin.locator('#records-inquiries article').filter({ hasText: name })
        await inquiry.locator('summary').click()
        assert.equal(await inquiry.locator('dd').count(), 17)
        assert.ok((await inquiry.innerText()).includes(answers.message))
        assert.equal(await inquiry.locator('b').count(), 0)
        assert.equal(await inquiry.getByRole('link', { name: 'Reply by email' }).getAttribute('href'), 'mailto:fixture@example.invalid')
        assert.equal(await admin.evaluate(() => document.documentElement.scrollWidth), viewport.width)
        async function section(group) {
          const link = admin.getByRole('navigation', { name: 'Admin navigation' }).locator('#tab-' + group)
          await link.click()
          await admin.locator('#panel-' + group).waitFor()
          assert.equal(await link.getAttribute('aria-current'), 'location')
          assert.equal(new URL(admin.url()).hash, '#' + group)
        }
        const disclosure = title => admin.locator('.crm-disclosure').filter({
          has: admin.locator('summary').filter({ hasText: title }),
        })
        const form = title => disclosure(title).locator('form')
        async function open(title) {
          if (await disclosure(title).getAttribute('open') === null)
            await disclosure(title).locator('summary').click()
          return form(title)
        }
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
        await section('questionnaires')
        const template = await open('Create or revise a template')
        await template.getByLabel('Questions, one per line').fill(name + ' question')
        await section('inquiries')
        await admin.locator('#records-inquiries article').filter({ hasText: name })
          .getByRole('button', { name: 'Add as client' }).click()
        const profile = form('Add client')
        assert.equal(await profile.getByLabel('Name', { exact: true }).inputValue(), name)
        assert.equal(await profile.getByLabel('Email', { exact: true }).inputValue(), 'fixture@example.invalid')
        assert.equal(await profile.getByLabel('Linked inquiry').locator('option:checked').textContent(), name)
        await save('Add client')
        assert.equal(
          await admin.locator(':focus').textContent(),
          'Add client',
        )
        await section('questionnaires')
        assert.equal(
          await template.getByLabel('Questions, one per line').inputValue(),
          name + ' question',
          'saving another form must preserve pending field labels',
        )
        await save('Create or revise a template')
        const instance = await open('Assign questionnaire')
        await instance.getByLabel('Client').selectOption({ label: name })
        await instance.getByLabel('Template').selectOption(
          await crm
            .prepare('SELECT id FROM crm_templates WHERE fields=?')
            .bind(JSON.stringify([name + ' question']))
            .first('id'),
        )
        await save('Assign questionnaire')
        const create = await open('Share a questionnaire')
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
        await save('Share a questionnaire')
        const link = await admin.getByLabel('Questionnaire link').inputValue()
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
