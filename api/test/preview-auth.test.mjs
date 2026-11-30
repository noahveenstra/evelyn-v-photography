import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import preview, { hashPreviewPassword } from '../preview/worker.mjs'

const origin = 'https://preview.example.test'
const cookieApi = 'https://auth.site.example.test'
const frontend = 'https://pages.example.test'
const customFrontend = 'https://site.example.test'
const account = 'owner@example.test'
const password = 'local-only test credential'
const assetPaths = ['/', '/about/', '/about/index.html', '/site.css', '/fonts/font-1.ttf', '/images/photo-04.webp', '/_worker.js']

test('preview fails closed without the database', async () => {
  const response = await preview.fetch(new Request(origin + '/about/'), {
    ASSETS: { fetch: () => assert.fail('the asset binding must stay private') },
  })
  assert.equal(response.status, 503)
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store')
})

test('preview login protects pages and assets, limits attempts and revokes sessions', async t => {
  const served = []
  const mf = new Miniflare(convertV4MiniflareOptions({
    workers: [{
      name: 'preview-auth-test',
      modules: true,
      scriptPath: 'api/preview/worker.mjs',
      compatibilityDate: '2026-11-23',
      d1Databases: ['PREVIEW_DB'],
      bindings: { FRONTEND_ORIGIN: frontend, CUSTOM_FRONTEND_ORIGIN: customFrontend, PREVIEW_COOKIE_API_ORIGIN: cookieApi },
      serviceBindings: {
        ASSETS(request) {
          const path = new URL(request.url).pathname
          served.push(path)
          return new Response(request.method === 'HEAD' ? null : path, {
            headers: { 'Cache-Control': 'public, max-age=300' },
          })
        },
      },
    }],
  }))
  t.after(() => mf.dispose())
  const db = await mf.getD1Database('PREVIEW_DB')
  const schema = await readFile('api/preview/schema.sql', 'utf8')
  for (const statement of schema.trim().split(/\n\n+/)) await db.prepare(statement).run()
  await db.prepare('INSERT INTO preview_accounts VALUES (?, ?)').bind(account, await hashPreviewPassword(password)).run()
  const reviewer = 'reviewer@example.test'
  const reviewerPassword = 'separate local test credential'
  await db.prepare('INSERT INTO preview_accounts VALUES (?, ?)').bind(reviewer, await hashPreviewPassword(reviewerPassword)).run()

  const request = (path, init = {}) => mf.dispatchFetch(origin + path, { redirect: 'manual', ...init })
  const submit = (path, email, input, headers = {}) => request(path, {
    method: 'POST',
    headers: { Origin: origin, 'CF-Connecting-IP': '192.0.2.1', ...headers },
    body: new URLSearchParams({ email, password: input }),
  })

  for (const path of assetPaths) {
    const response = await request(path)
    assert.equal(response.status, 303, path)
    assert.equal(new URL(response.headers.get('Location')).pathname, '/sign-in', path)
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store')
  }
  assert.equal((await request('/images/photo-04.webp', { method: 'HEAD' })).status, 303)
  assert.deepEqual(served, [])

  const login = await request('/sign-in?next=/about/')
  assert.equal(login.status, 200)
  assert.match(await login.text(), /Sign in to the preview/)
  assert.match(login.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/)
  assert.equal((await submit('/sign-in', account, password, { Origin: 'https://foreign.example' })).status, 403)
  assert.equal((await submit('/sign-in', account, 'x'.repeat(4200))).status, 400)

  const wrong = await submit('/sign-in', account, 'wrong')
  const unknown = await submit('/sign-in', 'unknown@example.test', 'wrong')
  assert.equal(wrong.status, 401)
  assert.equal(unknown.status, 401)
  assert.equal(await wrong.text(), await unknown.text())

  const signIn = await submit('/sign-in?next=%2Fabout%2F', account.toUpperCase(), password)
  assert.equal(signIn.status, 303)
  assert.equal(signIn.headers.get('Location'), origin + '/about/')
  const cookie = signIn.headers.get('Set-Cookie')
  assert.match(cookie, /^__Host-evp-preview=[\w-]{43}; Max-Age=43200; Path=\/; HttpOnly; Secure; SameSite=Lax$/)
  const Cookie = cookie.split(';')[0]
  const accepted = await request('/about/', { headers: { Cookie } })
  assert.equal(await accepted.text(), '/about/')
  assert.equal(accepted.headers.get('Cache-Control'), 'private, no-store')
  const image = await request('/images/photo-04.webp', { method: 'HEAD', headers: { Cookie } })
  assert.equal(image.status, 200)
  assert.equal(await image.text(), '')
  assert.equal((await request('/_worker.js', { headers: { Cookie } })).status, 404)
  assert(!served.includes('/_worker.js'))
  const forged = Cookie.replace(/=./, Cookie[Cookie.indexOf('=') + 1] === 'a' ? '=b' : '=a')
  assert.equal((await request('/about/', { headers: { Cookie: forged } })).status, 303)

  const crossSiteLogout = await request('/sign-out', {
    method: 'POST', headers: { Cookie, Origin: 'https://foreign.example' },
  })
  assert.equal(crossSiteLogout.status, 405)
  assert.equal((await request('/about/', { headers: { Cookie } })).status, 200)
  const logout = await request('/sign-out', { method: 'POST', headers: { Cookie, Origin: origin } })
  assert.equal(logout.status, 303)
  assert.match(logout.headers.get('Set-Cookie'), /Max-Age=0/)
  assert.equal((await request('/about/', { headers: { Cookie } })).status, 303)

  const external = await submit('/sign-in?next=%2F%2Fforeign.example%2F', account, password)
  assert.equal(external.headers.get('Location'), origin + '/')
  const rotatingCookie = external.headers.get('Set-Cookie').split(';')[0]
  const second = await submit('/sign-in', reviewer, reviewerPassword, { 'CF-Connecting-IP': '192.0.2.2' })
  assert.equal(second.status, 303)
  const reviewerCookie = second.headers.get('Set-Cookie').split(';')[0]
  await db.prepare('UPDATE preview_accounts SET password_hash = ? WHERE email = ?')
    .bind(await hashPreviewPassword('another local-only test credential'), account).run()
  assert.equal((await request('/about/', { headers: { Cookie: rotatingCookie } })).status, 303)
  assert.equal((await request('/about/', { headers: { Cookie: reviewerCookie } })).status, 200)
  await db.prepare('DELETE FROM preview_accounts WHERE email = ?').bind(reviewer).run()
  assert.equal((await request('/about/', { headers: { Cookie: reviewerCookie } })).status, 303)
  assert.equal((await submit('/sign-in', account, password)).status, 401)

  const attempts = await Promise.all(Array.from({ length: 8 }, () => submit('/sign-in', account, 'wrong')))
  assert.equal(attempts.filter(response => response.status === 401).length, 4)
  assert.equal(attempts.filter(response => response.status === 429).length, 4)
  await db.prepare('UPDATE preview_login_limits SET reset_at = 0').run()
  const fresh = await submit('/sign-in', account, 'another local-only test credential')
  assert.equal(fresh.status, 303)
  const freshCookie = fresh.headers.get('Set-Cookie').split(';')[0]
  await db.prepare('UPDATE preview_sessions SET expires_at = 0').run()
  assert.equal((await request('/about/', { headers: { Cookie: freshCookie } })).status, 303)

  const preflight = await request('/about/', { method: 'OPTIONS', headers: { Origin: frontend } })
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), frontend)
  assert.equal(preflight.headers.get('Access-Control-Allow-Headers'), 'Authorization')
  assert.equal((await request('/images/photo-04.webp', { headers: { Origin: frontend } })).status, 401)
  assert.equal((await request('/about/', { headers: { Origin: 'https://foreign.example' } }))
    .headers.get('Access-Control-Allow-Origin'), null)
  const rejectedOrigin = await request('/sign-in?client=github-pages&origin=https://foreign.example')
  assert.equal(rejectedOrigin.status, 403)
  const embeddedPath = '/sign-in?client=github-pages&embed=1&origin=' + encodeURIComponent(customFrontend)
  const embeddedForm = await request(embeddedPath)
  assert.equal(embeddedForm.status, 200)
  assert.ok(embeddedForm.headers.get('Content-Security-Policy').includes('frame-ancestors ' + customFrontend))
  assert.equal((await request('/sign-in?client=github-pages&embed=1&origin=https://foreign.example')).status, 403)
  const wrongEmbedded = await submit(embeddedPath, account, 'wrong')
  assert.equal(wrongEmbedded.status, 401)
  assert.ok(wrongEmbedded.headers.get('Content-Security-Policy').includes('frame-ancestors ' + customFrontend))
  assert.match(await wrongEmbedded.text(), /email or password isn’t right/)
  const embedded = await submit(embeddedPath, account, 'another local-only test credential')
  assert.equal(embedded.status, 200)
  assert.equal(embedded.headers.get('Set-Cookie'), null)
  assert.ok(embedded.headers.get('Content-Security-Policy').includes('frame-ancestors ' + customFrontend))
  const embeddedHtml = await embedded.text()
  assert.match(embeddedHtml, /window.parent !== window/)
  const embeddedToken = /"token":"([\w-]{43})"/.exec(embeddedHtml)?.[1]
  assert.ok(embeddedToken)
  const embeddedHeaders = { Origin: customFrontend, Authorization: `Bearer ${embeddedToken}` }
  assert.equal((await request('/about/', { headers: embeddedHeaders })).status, 200)
  assert.equal((await request('/sign-out', { method: 'POST', headers: embeddedHeaders })).status, 204)
  assert.equal((await request('/about/', { headers: embeddedHeaders })).status, 401)
  const customHandoff = await submit(
    '/sign-in?client=github-pages&origin=' + encodeURIComponent(customFrontend),
    account,
    'another local-only test credential',
  )
  assert.equal(customHandoff.status, 200)
  const customHtml = await customHandoff.text()
  assert.ok(customHtml.includes(JSON.stringify(customFrontend)))
  const customToken = /"token":"([\w-]{43})"/.exec(customHtml)?.[1]
  assert.ok(customToken)
  const customView = await request('/about/', { headers: { Origin: customFrontend, Authorization: `Bearer ${customToken}` } })
  assert.equal(customView.status, 200)
  assert.equal(customView.headers.get('Access-Control-Allow-Origin'), customFrontend)

  const handoff = await submit('/sign-in?client=github-pages', account, 'another local-only test credential')
  assert.equal(handoff.status, 200)
  assert.match(handoff.headers.get('Content-Security-Policy'), /script-src 'nonce-/)
  const html = await handoff.text()
  const bearer = /"token":"([\w-]{43})"/.exec(html)?.[1]
  assert.ok(bearer)
  assert.ok(html.includes(JSON.stringify(frontend)))
  const headers = { Origin: frontend, Authorization: `Bearer ${bearer}` }
  const view = await request('/about/', { headers })
  assert.equal(view.status, 200)
  assert.equal(view.headers.get('Access-Control-Allow-Origin'), frontend)
  assert.equal(view.headers.get('Cache-Control'), 'private, no-store')
  assert.equal((await request('/about/', { headers: { ...headers, Origin: 'https://foreign.example' } })).status, 303)
  assert.equal((await request('/sign-out', { method: 'POST', headers })).status, 204)
  assert.equal((await request('/about/', { headers })).status, 401)

  const rememberedRequest = (path, init = {}) => mf.dispatchFetch(cookieApi + path, { redirect: 'manual', ...init })
  const rememberedLogin = () => rememberedRequest(embeddedPath, {
    method: 'POST',
    headers: { Origin: cookieApi, 'CF-Connecting-IP': '192.0.2.3' },
    body: new URLSearchParams({ email: account, password: 'another local-only test credential' }),
  })
  const signedOut = await rememberedRequest('/about/', { headers: { Origin: customFrontend } })
  assert.equal(signedOut.status, 401)
  assert.equal(signedOut.headers.get('Access-Control-Allow-Credentials'), 'true')
  assert.equal(signedOut.headers.get('Access-Control-Allow-Origin'), customFrontend)
  assert.match(await (await rememberedRequest(embeddedPath)).text(), /up to 30 days/)

  const remembered = await rememberedLogin()
  assert.equal(remembered.status, 200)
  const savedCookie = remembered.headers.get('Set-Cookie')
  assert.match(savedCookie, /^__Host-evp-preview=[\w-]{43}; Max-Age=2592000; Path=\/; HttpOnly; Secure; SameSite=Lax$/)
  const rememberedHtml = await remembered.text()
  assert.match(rememberedHtml, /evp-preview-ready/)
  assert(!rememberedHtml.includes(savedCookie.split(';')[0].split('=')[1]))
  const rememberedHeaders = { Origin: customFrontend, Cookie: savedCookie.split(';')[0] }
  assert.equal((await rememberedRequest('/about/', { headers: rememberedHeaders })).status, 200)
  assert.equal((await rememberedRequest('/images/photo-04.webp', { headers: rememberedHeaders })).status, 200)
  const otherFrontend = await rememberedRequest('/about/', { headers: { ...rememberedHeaders, Origin: frontend } })
  assert.equal(otherFrontend.status, 401)
  assert.equal(otherFrontend.headers.get('Access-Control-Allow-Credentials'), null)
  const deniedLogout = await rememberedRequest('/sign-out', {
    method: 'POST', headers: { ...rememberedHeaders, Origin: 'https://foreign.example' },
  })
  assert.equal(deniedLogout.status, 405)
  const rememberedLogout = await rememberedRequest('/sign-out', { method: 'POST', headers: rememberedHeaders })
  assert.equal(rememberedLogout.status, 204)
  assert.match(rememberedLogout.headers.get('Set-Cookie'), /Max-Age=0/)
  assert.equal((await rememberedRequest('/about/', { headers: rememberedHeaders })).status, 401)

  const expiring = await rememberedLogin()
  const expiringCookie = expiring.headers.get('Set-Cookie').split(';')[0]
  const expiringHeaders = { Origin: customFrontend, Cookie: expiringCookie }
  assert.equal((await rememberedRequest('/about/', { headers: expiringHeaders })).status, 200)
  await db.prepare('UPDATE preview_sessions SET expires_at = 0').run()
  assert.equal((await rememberedRequest('/about/', { headers: expiringHeaders })).status, 401)
})
