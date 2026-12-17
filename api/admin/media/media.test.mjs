import { checkEditorKeyboard } from '../content/keyboard-check.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { crc32 } from 'node:zlib'
import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import { generateKeyPair, exportJWK, SignJWT } from 'jose'
import jpeg from 'jpeg-js'
import { readPlacedVariant } from './published.ts'

test('authenticated media workflow through bundled Worker, local D1 and three private buckets', async (t) => {
  const origin = 'https://media.example.invalid',
    issuer = 'https://synthetic-media.cloudflareaccess.com'
  const { privateKey, publicKey } = await generateKeyPair('RS256')
  const jwk = { ...(await exportJWK(publicKey)), kid: 'test' }
  const bundle = await build({
    entryPoints: ['api/worker.ts'],
    bundle: true,
    loader: { '.html': 'text' },
    write: false,
    format: 'esm',
    platform: 'browser',
  })
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      workers: [
        {
          name: 'media',
          modules: true,
          script: bundle.outputFiles[0].text,
          compatibilityDate: '2026-11-23',
          d1Databases: ['CMS_DB'],
          r2Buckets: ['ORIGINALS', 'STAGING', 'DERIVATIVES'],
          bindings: {
            APP_ENV: 'local',
            ACCESS_ISSUER: issuer,
            ACCESS_AUDIENCE: 'synthetic',
            ADMIN_ORIGIN: origin,
            ACCESS_MFA_POLICY: 'required',
          },
          outboundService: (request) => {
            assert.equal(request.url, issuer + '/cdn-cgi/access/certs')
            return Response.json({ keys: [jwk] })
          },
        },
      ],
    }),
  )
  t.after(() => mf.dispose())
  const db = await mf.getD1Database('CMS_DB'),
    stores = {}
  for (const name of ['ORIGINALS', 'STAGING', 'DERIVATIVES'])
    stores[name] = await mf.getR2Bucket(name)
  for (const migration of ['0001_foundation', '0002_admin', '0010_content', '0020_media', '0021_media_preparation', '0022_media_snapshots']) {
    for (const statement of (
      await readFile('api/migrations/cms/' + migration + '.sql', 'utf8')
    )
      .split(';')
      .filter((s) => s.trim()))
      await db.prepare(statement).run()
  }
  await db
    .prepare("INSERT INTO admins(id,subject) VALUES ('actor','fixture')")
    .run()
  const token = await new SignJWT({ type: 'app' })
    .setProtectedHeader({ alg: 'RS256', kid: 'test' })
    .setSubject('fixture')
    .setIssuer(issuer)
    .setAudience('synthetic')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(privateKey)
  const root = origin + '/api/v1/admin/media'
  const headers = { 'Cf-Access-Jwt-Assertion': token, Origin: origin }
  const get = (path) => mf.dispatchFetch(root + path, { headers })
  const post = (path, body) =>
    mf.dispatchFetch(root + path, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  const data = async (response, status = 200) => {
    const r = await response,
      b = await r.json()
    assert.equal(r.status, status, JSON.stringify(b))
    return b.data
  }
  assert.equal((await mf.dispatchFetch(root + '/library')).status, 401)
  assert.ok((await (await get('/library')).text()).includes('Upload photos'))
  if (process.env.MEDIA_CHROMIUM) {
    const { chromium } = await import('playwright-core')
    const browser = await chromium.launch({
      executablePath: process.env.MEDIA_CHROMIUM,
      args: ['--no-sandbox'],
    })
    try {
      const page = await browser.newPage()
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.context().route('**/*', async (route) => {
        const req = route.request()
        if (new URL(req.url()).origin !== origin) return route.abort()
        const response = await mf.dispatchFetch(req.url(), {
          method: req.method(),
          headers: { ...req.headers(), 'Cf-Access-Jwt-Assertion': token },
          body: req.postDataBuffer() ?? undefined,
        })
        await route.fulfill({
          status: response.status,
          headers: Object.fromEntries(response.headers),
          body: Buffer.from(await response.arrayBuffer()),
        })
      })
      await page.goto(root + '/library')
      const fixture = jpeg.encode(
        { width: 32, height: 24, data: Buffer.alloc(32 * 24 * 4, 80) },
        80,
      ).data
      await page.locator('#files').setInputFiles({
        name: 'UI fixture.jpg',
        mimeType: 'image/jpeg',
        buffer: fixture,
      })
      await page
        .getByRole('button', { name: 'Details' })
        .click({ timeout: 5000 })
        .catch(async (e) => {
          throw Error(
            (await page.locator('main').innerText()) + JSON.stringify(errors),
            { cause: e },
          )
        })
      await page.locator('#alt').fill('Generated UI rectangle')
      await page.getByRole('button', { name: 'Save edits' }).click()
      await page.getByRole('button', { name: 'View', exact: true }).click()
      await page.getByRole('dialog').waitFor()
      await page.getByRole('button', { name: 'Close viewer' }).click()
      await page.reload()
      await page.getByRole('button', { name: 'Details' }).click()
      assert.equal(
        await page.locator('#alt').inputValue(),
        'Generated UI rectangle',
      )
      assert.equal(await page.locator('#approve').count(), 0)
      assert.equal(await page.getByText('Needs review', {exact:true}).count(), 0)
      if (process.env.EVP_SCREENSHOT_DIR) {
        await page.screenshot({path:process.env.EVP_SCREENSHOT_DIR+'/photo-details.png'})
        await page.locator('#dismiss').click()
        for (const width of [390,1440]) {
          await page.setViewportSize({width,height:900})
          await page.screenshot({path:process.env.EVP_SCREENSHOT_DIR+'/library-'+width+'.png'})
        }
      }
      await page.goto(origin + '/api/v1/admin/content')
      await page.locator('#newId').fill('picker-fixture')
      await page.locator('#create').click()
      await page.waitForFunction(
        () => document.querySelector('#pages').value === 'picker-fixture',
      )
      await page.locator('#add').click()
      const opened = page.waitForEvent('popup')
      await page.getByRole('button', { name: 'Choose library photo' }).click()
      const popup = await opened
      await popup.getByRole('button', { name: 'Details' }).click()
      await popup.locator('#pick').evaluate((button) => button.click())
      await page.waitForFunction(
        () =>
          document.querySelector('#canvas section label:last-of-type input')
            ?.value,
      )
      await page.waitForFunction(
        () => document.querySelector('#canvas img')?.naturalWidth === 32,
      )
      await page.locator('#publish').click()
      await page.waitForFunction(
        () => document.querySelector('#status').textContent === 'Published',
      )
      const publication = await mf.dispatchFetch(
        origin + '/api/v1/admin/content/pages/picker-fixture/published',
        { headers },
      )
      const publishedSection = (await publication.json()).data.document
        .sections[0]
      assert.ok(publishedSection.photo)
      const selected = page.getByLabel('Photo reference')
      assert.equal(await selected.inputValue(), publishedSection.photo)
      const base = origin + '/api/v1/admin/content/pages/picker-fixture'
      const snapshot = async () =>
        (
          await (
            await mf.dispatchFetch(base + '/published', { headers })
          ).json()
        ).data
      const original = (await snapshot()).revision
      const photoURL = base + '/published/slots/' + publishedSection.id + '/320'
      const placed = await mf.dispatchFetch(photoURL, { headers })
      assert.equal(placed.status, 200)
      assert.equal(Buffer.from(await placed.arrayBuffer()).readUInt32BE(16), 32)
      const draftPreview = root + '/approved-preview/' + publishedSection.photo
      assert.equal((await mf.dispatchFetch(draftPreview)).status, 401)
      for (const [viewport, width, name] of [
        [1440, 1200, 'Desktop'],
        [820, 768, 'Tablet'],
        [390, 375, 'Mobile'],
      ]) {
        await page.setViewportSize({ width: viewport, height: 850 })
        await page.getByLabel('Preview width').selectOption(String(width))
        await page.getByLabel('Headline').fill(name + ' fixture heading')
        await page.getByLabel('Body', { exact: true }).fill(name + ' body')
        await page.waitForFunction(
          () => document.querySelector('#status').textContent === 'Draft saved',
        )
        const metrics = await page.evaluate(() => ({
          viewport: innerWidth,
          body: document.documentElement.scrollWidth,
          canvas: document.querySelector('#canvas').clientWidth,
        }))
        assert.ok(metrics.canvas > 0 && metrics.canvas <= width)
        await page.waitForFunction(
          () => document.querySelector('#canvas img')?.naturalWidth === 32,
        )
        assert.equal(metrics.body, viewport)
        await page.reload()
        await page.waitForFunction(
          (name) =>
            document.querySelector('#canvas input')?.value ===
            name + ' fixture heading',
          name,
        )
        assert.equal((await snapshot()).revision, original)
      }
      await page.locator('#publish').click()
      await page.waitForFunction(
        () => document.querySelector('#status').textContent === 'Published',
      )
      const latest = await snapshot()
      assert.equal(
        latest.document.sections[0].headline,
        'Mobile fixture heading',
      )
      await page.getByText('Draft and version history', { exact: true }).click()
      await page.locator('#versions').selectOption(String(original))
      await page.locator('#restore').click()
      await page.waitForFunction(
        () => document.querySelector('#status').textContent === 'Draft updated',
      )
      assert.equal(await page.getByLabel('Headline').inputValue(), '')
      assert.equal((await snapshot()).revision, latest.revision)
      assert.equal(await selected.inputValue(), publishedSection.photo)
      await page.locator('#discard').click()
      await page.waitForFunction(
        () =>
          document.querySelector('#canvas input')?.value ===
          'Mobile fixture heading',
      )

      await page.goto(root + '/library')
      await page.getByRole('button', { name: 'Details' }).click()
      const uploaded = (await data(get(''))).assets[0]
      await data(post('/' + uploaded.id + '/withdraw', {revision: uploaded.revision}))
      await page.locator('#dismiss').click()
      assert.equal(
        (await mf.dispatchFetch(draftPreview, { headers })).status,
        404,
      )
      // Native canvas generates the only camera-sized inputs used in this suite.
      for (const format of ['png', 'jpeg']) {
        await page.locator('#stars').selectOption('0')
        const base64 = await page.evaluate((format) => {
          const canvas = document.createElement('canvas')
          canvas.width = format === 'png' ? 12000 : 6000
          canvas.height = format === 'png' ? 2000 : 4000
          const ctx = canvas.getContext('2d')
          ctx.fillStyle = '#409064'
          ctx.fillRect(0, 0, canvas.width / 2, canvas.height)
          return canvas.toDataURL('image/' + format).split(',')[1]
        }, format)
        let bytes = Buffer.from(base64, 'base64')
        if (format === 'png') {
          const payload = Buffer.from(
            'tEXtDescription\0Generated metadata marker',
          )
          const size = Buffer.alloc(4),
            crc = Buffer.alloc(4)
          size.writeUInt32BE(payload.length - 4)
          crc.writeUInt32BE(crc32(payload))
          const padding = Buffer.concat([
            Buffer.from('tEXtPadding\0'),
            Buffer.alloc(32 * 1024 * 1024 - bytes.length - payload.length - 16 - Buffer.byteLength('tEXtPadding\0'), 65),
          ])
          const paddingSize = Buffer.alloc(4),
            paddingCRC = Buffer.alloc(4)
          paddingSize.writeUInt32BE(padding.length - 4)
          paddingCRC.writeUInt32BE(crc32(padding))
          bytes = Buffer.concat([
            bytes.subarray(0, 33),
            size,
            payload,
            crc,
            bytes.subarray(33, -12),
            paddingSize,
            padding,
            paddingCRC,
            bytes.subarray(-12),
          ])
        }
        if (format === 'png') assert.equal(bytes.length, 32 * 1024 * 1024)
        const name = 'Prepared fixture.' + format,
          checksum = createHash('sha256').update(bytes).digest('hex')
        for (const segment of ['source', 'prepared']) {
          const signedOut = await mf.dispatchFetch(root + '/' + segment + '/' + checksum, { method: 'POST' })
          assert.equal(signedOut.status, 401)
          assert.match(signedOut.headers.get('Cache-Control'), /no-store/)
        }
        const fixture = { name, mimeType: 'image/' + format, buffer: bytes }
        await page.locator('#files').setInputFiles(fixture)
        await page
          .getByText(name, { exact: true })
          .waitFor({ timeout: 30000 })
          .catch(async (e) => {
            throw Error(await page.locator('#status').innerText(), { cause: e })
          })
        const asset = (await data(get(''))).assets.find((a) => a.name === name)
        assert.ok(asset.working_key)
        assert.equal(asset.width, 1600)
        assert.deepEqual(
          Buffer.from(
            await (await stores.ORIGINALS.get(checksum)).arrayBuffer(),
          ),
          bytes,
        )
        await data(
          post('/' + asset.id + '/edit', {
            revision: asset.revision,
            crop: [0, 0, 0.5, 1],
            rating: 4,
          }),
        )
        const thumb = Buffer.from(
          await (await get('/' + asset.id + '/preview/320')).arrayBuffer(),
        )
        assert.ok(!thumb.includes('Generated metadata marker'))
        assert.deepEqual([thumb.readUInt32BE(16), thumb.readUInt32BE(20)],
          format === 'png' ? [320, 107] : [240, 320])
        await page.reload()
        await page.locator('#stars').selectOption('5')
        assert.equal(await page.getByText(name, { exact: true }).count(), 0)
        await page.locator('#stars').selectOption('4')
        await page.getByText(name, { exact: true }).waitFor()
        await page.locator('#files').setInputFiles(fixture)
        await page.waitForFunction(() =>
          document
            .querySelector('#progress')
            .textContent.startsWith('1 completed'),
        )
        assert.equal(
          (await data(get(''))).assets.filter((a) => a.checksum === checksum)
            .length,
          1,
        )
      }
      const oversize = Buffer.from(
        await page.evaluate(() => {
          const c = document.createElement('canvas')
          c.width = 5000
          c.height = 5000
          return c.toDataURL('image/png').split(',')[1]
        }),
        'base64',
      )
      const oversizeHash = createHash('sha256').update(oversize).digest('hex')
      const denied = await mf.dispatchFetch(root + '/source/' + oversizeHash, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'image/png' },
        body: oversize,
      })
      assert.equal(denied.status, 400)
      assert.equal(await stores.ORIGINALS.head(oversizeHash), null)
      assert.equal(
        (await stores.STAGING.list({ prefix: 'incoming/' })).objects.length,
        0,
      )
      await checkEditorKeyboard(page, origin)
      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
  const initialOriginals = (await stores.ORIGINALS.list()).objects.length
  const generated = jpeg.encode(
    {
      width: 640,
      height: 32,
      data: Buffer.alloc(640 * 32 * 4, 126),
      comments: ['synthetic metadata'],
    },
    82,
  ).data
  const upload = (bytes) =>
    mf.dispatchFetch(root + '/upload?name=Generated', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'image/jpeg' },
      body: bytes,
    })
  assert.equal((await upload(new Uint8Array([1, 2]))).status, 400)
  const { id } = await data(upload(generated), 201)
  assert.deepEqual(await data(upload(generated)), { id, duplicate: true })
  const checksum = createHash('sha256').update(generated).digest('hex')
  assert.deepEqual(
    Buffer.from(await (await stores.ORIGINALS.get(checksum)).arrayBuffer()),
    generated,
  )
  assert.equal(
    (await stores.ORIGINALS.list()).objects.length,
    initialOriginals + 1,
  )
  assert.ok((await stores.DERIVATIVES.list()).objects.length > 0)
  const preview = await get('/' + id + '/preview/320'),
    thumb = Buffer.from(await preview.arrayBuffer())
  assert.equal(thumb.readUInt32BE(16), 320)
  assert.equal(thumb.readUInt32BE(20), 16)
  assert.ok(!thumb.includes('synthetic metadata'))
  let revision = 1
  const change = (op, fields = {}) =>
    data(post('/' + id + '/' + op, { ...fields, revision: revision++ }))
  await change('edit', {
    caption: 'Fixture',
    alt: 'Gray rectangle',
    rating: 4,
    favorite: true,
    crop: [0, 0, 0.5, 1],
    focal: [0.3, 0.5],
  })
  assert.equal((await post('/' + id + '/edit', { revision: 1 })).status, 409)
  for (const kind of ['category', 'collection', 'collection']) {
    const g = await data(
      post('/groups', { kind, name: 'Fixture ' + revision }),
      201,
    )
    await change('membership', { group: g.id, position: 10 })
    await data(post('/reorder', { group: g.id, before: [id], order: [id] }))
  }
  await change('approve')
  const state = await data(get('')),
    approval = state.assets[0].approval_id
  assert.equal(state.members.length, 3)
  assert.equal(state.assets[0].rating, 4)
  const env = { CMS_DB: db, DERIVATIVES: stores.DERIVATIVES },
    placed = () =>
      readPlacedVariant(env, 'fixture-page', 'hero', approval, 1280)
  assert.equal(await placed(), null)
  const pageUrl = origin + '/api/v1/admin/content/pages/fixture-page'
  const contentPost = (url, body) => mf.dispatchFetch(url, {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  })
  await data(contentPost(pageUrl, { revision: 0, document: { schema: 1, sections: [
    { type: 'copy', id: 'hero', photo: approval, headline: 'Fixture', body: '' }
  ] } }))
  await data(contentPost(pageUrl + '/publish', { revision: 1 }))
  const imageUrl = pageUrl + '/published/slots/hero/320'
  assert.equal((await mf.dispatchFetch(imageUrl)).status, 401)
  const publishedImage = await mf.dispatchFetch(imageUrl, { headers })
  assert.equal(publishedImage.status, 200)
  assert.match(publishedImage.headers.get('Cache-Control'), /no-store/)
  const snapshot = await placed()
  assert.equal(snapshot.alt, 'Gray rectangle')
  assert.equal(
    Buffer.from(await new Response(snapshot.body).arrayBuffer()).readUInt32BE(
      16,
    ),
    320,
  )
  assert.equal((await data(get(''))).usage[0].slot_id, 'hero')
  await assert.rejects(
    db.batch([
      db.prepare(
        "DELETE FROM media_published_usage WHERE page_id='fixture-page'",
      ),
      db.prepare(
        "INSERT INTO media_published_usage VALUES ('fixture-page','hero','missing-approval')",
      ),
    ]),
  )
  assert.equal((await placed()).alt, 'Gray rectangle')
  await change('withdraw')
  assert.equal((await mf.dispatchFetch(imageUrl, { headers })).status, 404)
  assert.equal(await placed(), null)
  for (const size of [320,1280]) assert.equal(await stores.DERIVATIVES.head(approval+'/'+size+'.png'), null)
  assert.equal((await data(get(''))).usage.length, 0)
  assert.deepEqual(
    Buffer.from(await (await stores.ORIGINALS.get(checksum)).arrayBuffer()),
    generated,
  )
  assert.equal(
    (await db.prepare('SELECT DISTINCT actor_id FROM admin_activity').all())
      .results[0].actor_id,
    'actor',
  )
  await change('approve')
  assert.equal(await placed(), null)
  assert.equal((await data(get(''))).usage.length, 0)
  await db.prepare("UPDATE admins SET active=0 WHERE id='actor'").run()
  assert.equal((await get('/' + id + '/preview/320')).status, 403)
})
