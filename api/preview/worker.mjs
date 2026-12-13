const COOKIE = '__Host-evp-preview'
const SESSION_SECONDS = 12 * 60 * 60
const REMEMBERED_SESSION_SECONDS = 30 * 24 * 60 * 60
const LOGIN_WINDOW = 15 * 60
const MAX_ATTEMPTS = 10
const MAX_FORM_BYTES = 4096
const ITERATIONS = 100_000
const DUMMY_HASH = 'AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
const encoder = new TextEncoder()

const cookieOptions = 'Path=/; HttpOnly; Secure; SameSite=Lax'
const clearCookie = `${COOKIE}=; Max-Age=0; ${cookieOptions}`

function base64(bytes) {
  return btoa(String.fromCharCode(...bytes))
}

function fromBase64(value) {
  return Uint8Array.from(atob(value), char => char.charCodeAt(0))
}

async function digest(value) {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(value))
  return base64(new Uint8Array(hash))
}

async function derive(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, key, 256
  )
  return new Uint8Array(bits)
}

export async function hashPreviewPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return base64(salt) + '$' + base64(await derive(password, salt))
}

async function verifyPassword(password, stored) {
  const [salt, expected] = stored.split('$')
  const actual = await derive(password, fromBase64(salt))
  const bytes = fromBase64(expected)
  let difference = actual.length ^ bytes.length
  for (let i = 0; i < actual.length; i++) difference |= actual[i] ^ (bytes[i] ?? 0)
  return difference === 0
}

function secureResponse(body, status, headers) {
  const result = new Headers(headers)
  result.set('Cache-Control', 'private, no-store')
  result.set('X-Robots-Tag', 'noindex, nofollow')
  result.set('X-Content-Type-Options', 'nosniff')
  result.set('Referrer-Policy', 'same-origin')
  return new Response(body, { status, headers: result })
}

function redirect(location, cookie) {
  const headers = new Headers({ Location: location })
  if (cookie) headers.set('Set-Cookie', cookie)
  return secureResponse(null, 303, headers)
}

function targetUrl(origin, next) {
  try {
    const url = new URL(next ?? '/', origin)
    if (url.origin === origin && !['/sign-in', '/sign-out'].includes(url.pathname)) {
      return origin + url.pathname + url.search
    }
  } catch {}
  return new URL('/', origin).href
}

function sessionToken(request) {
  const cookie = request.headers.get('Cookie') ?? ''
  return /(?:^|;\s*)__Host-evp-preview=([\w-]{43})(?:;|$)/.exec(cookie)?.[1]
}

async function readForm(request) {
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/x-www-form-urlencoded') return null
  const reader = request.body?.getReader()
  if (!reader) return null
  const decoder = new TextDecoder()
  let size = 0
  let body = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return new URLSearchParams(body + decoder.decode())
    size += value.byteLength
    if (size > MAX_FORM_BYTES) {
      await reader.cancel()
      return null
    }
    body += decoder.decode(value, { stream: true })
  }
}

function signInPage(status = 200, error = '', head = false, frameOrigin, remember = false) {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign in | Evelyn V Photography</title>
<style>
  * { box-sizing: border-box; }
  body { display: grid; place-items: center; min-height: 100svh; margin: 0; padding: ${frameOrigin ? '.375rem' : '1.5rem'}; background: #f7f2e7; color: #312e24; font: 1rem/1.5 system-ui, sans-serif; }
  main { width: min(100%, 27rem); padding: clamp(1rem, 5vw, 2.25rem); border-block: 1px solid #cbbda6; }
  h1 { margin: .35rem 0 .7rem; font: clamp(1.75rem, 7vw, 2.35rem)/1.1 Georgia, serif; }
  p { margin: 0; }
  .brand { color: #893e2d; font-size: .8rem; font-weight: 600; }
  label { display: block; margin: 1rem 0 .2rem; }
  input, button { min-height: 2.75rem; width: 100%; padding: .5rem .65rem; border: 1px solid #625a4b; border-radius: 0; font: inherit; }
  input { background: #fffaf0; color: #312e24; }
  button { margin-top: 1.35rem; background: #384131; color: #f7f2e7; cursor: pointer; }
  button:hover { background: #312e24; }
  .session-note { margin-top: .75rem; color: #625a4b; font-size: .875rem; }
  :focus-visible { outline: 2px solid #893e2d; outline-offset: 3px; }
  [role="alert"] { margin-top: .85rem; color: #893e2d; }
</style></head><body><main>
<p class="brand">Evelyn V Photography</p><h1>Sign in to the preview</h1>
<p>Use the email and password for your preview account.</p>
${error ? `<p role="alert">${error}</p>` : ''}
<form method="post">
  <label for="email">Email</label><input id="email" name="email" type="email" autocomplete="username" spellcheck="false" maxlength="254" required>
  <label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" maxlength="256" required>
  <button type="submit">Sign in</button>
  ${remember ? '<p class="session-note">This browser stays signed in for up to 30 days.</p>' : ''}
</form></main></body></html>`
  return secureResponse(head ? null : html, status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors ${frameOrigin ?? "'none'"}`,
    'Referrer-Policy': 'no-referrer',
  })
}

function handoffPage(token, origin, cookie, embedded, remember) {
  const nonce = base64(crypto.getRandomValues(new Uint8Array(18)))
  const message = JSON.stringify(remember ? { type: 'evp-preview-ready' } : { type: 'evp-preview-session', token })
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Evelyn V Photography</title><p>${embedded ? 'Loading the preview…' : 'You’re signed in. Return to the preview tab.'}</p>
<script nonce="${nonce}">
  const target = ${embedded ? 'window.parent !== window && window.parent' : 'window.opener'};
  if (target) {
    target.postMessage(${message}, ${JSON.stringify(origin)});
    ${embedded ? '' : 'window.close();'}
  }
</script></html>`
  return secureResponse(html, 200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; frame-ancestors ${embedded ? origin : "'none'"}; base-uri 'none'`,
    'Referrer-Policy': 'no-referrer',
    ...(!embedded || remember ? { 'Set-Cookie': cookie } : {}),
  })
}

async function signIn(request, url, db, now, handoffOrigin, embedded, remember) {
  const problem = (status, error) => signInPage(status, error, false, embedded ? handoffOrigin : undefined, remember)
  const client = await digest(request.headers.get('CF-Connecting-IP') ?? 'unknown')
  const [, limit] = await db.batch([
    db.prepare('DELETE FROM preview_login_limits WHERE reset_at <= ?').bind(now),
    db.prepare(`INSERT INTO preview_login_limits (client_hash, attempts, reset_at) VALUES (?, 1, ?)
      ON CONFLICT(client_hash) DO UPDATE SET attempts = attempts + 1 WHERE attempts < ? RETURNING attempts`)
      .bind(client, now + LOGIN_WINDOW, MAX_ATTEMPTS),
  ])
  if (!limit.results.length) return problem(429, 'Too many attempts. Try again in a few minutes.')
  const form = await readForm(request)
  const email = form?.get('email')?.trim().toLowerCase() ?? ''
  const password = form?.get('password') ?? ''
  if (!email || email.length > 254 || !password || password.length > 256) {
    return problem(400, 'Enter your email and password.')
  }

  const account = await db.prepare('SELECT password_hash FROM preview_accounts WHERE email = ?').bind(email).first()
  const valid = await verifyPassword(password, account?.password_hash ?? DUMMY_HASH)
  if (!account || !valid) return problem(401, 'That email or password isn’t right.')

  const token = base64(crypto.getRandomValues(new Uint8Array(32))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
  const lifetime = remember ? REMEMBERED_SESSION_SECONDS : SESSION_SECONDS
  const [, session] = await db.batch([
    db.prepare('DELETE FROM preview_sessions WHERE expires_at <= ?').bind(now),
    db.prepare(`INSERT INTO preview_sessions (token_hash, email, expires_at)
      SELECT ?, email, ? FROM preview_accounts WHERE email = ? AND password_hash = ?`)
      .bind(await digest(token), now + lifetime, email, account.password_hash),
  ])
  if (!session.meta.changes) return problem(401, 'That email or password isn’t right.')
  const cookie = `${COOKIE}=${token}; Max-Age=${lifetime}; ${cookieOptions}`
  if (handoffOrigin) return handoffPage(token, handoffOrigin, cookie, embedded, remember)
  return redirect(targetUrl(url.origin, url.searchParams.get('next')), cookie)
}

async function handle(request, env, frontendOrigins, fromFrontend, cookieSite) {
  const { PREVIEW_DB: db, ASSETS: assets } = env
  if (!db || !assets) return secureResponse('The preview is unavailable.', 503)
  const url = new URL(request.url)
  const { method } = request
  const now = Math.floor(Date.now() / 1000)
  const useCookie = cookieSite && request.headers.get('Origin') === cookieSite
  const token = fromFrontend && !useCookie
    ? /^Bearer ([\w-]{43})$/.exec(request.headers.get('Authorization') ?? '')?.[1]
    : sessionToken(request)
  const safeMethod = method === 'GET' || method === 'HEAD'
  const sameOrigin = request.headers.get('Origin') === url.origin

  if (fromFrontend && method === 'OPTIONS') return secureResponse(null, 204, {
    'Access-Control-Allow-Methods': 'GET, HEAD, POST',
    'Access-Control-Allow-Headers': useCookie && url.pathname === '/api/v1/crm/inquiry' ? 'Content-Type' : 'Authorization',
  })

  if (url.pathname === '/sign-in') {
    let handoffOrigin
    if (url.searchParams.get('client') === 'github-pages' && frontendOrigins.length) {
      handoffOrigin = url.searchParams.get('origin') ?? frontendOrigins[0]
      if (!frontendOrigins.includes(handoffOrigin)) return secureResponse('This preview URL is unavailable.', 403)
    }
    const embedded = !!handoffOrigin && url.searchParams.get('embed') === '1'
    const remember = !!cookieSite && (!handoffOrigin || (embedded && handoffOrigin === cookieSite))
    if (safeMethod) return signInPage(200, '', method === 'HEAD', embedded ? handoffOrigin : undefined, remember)
    if (method === 'POST' && sameOrigin) return signIn(request, url, db, now, handoffOrigin, embedded, remember)
    return secureResponse('Sign-in must come from this preview.', 403)
  }
  if (url.pathname === '/sign-out' && method === 'POST' && (sameOrigin || fromFrontend)) {
    if (token) await db.prepare('DELETE FROM preview_sessions WHERE token_hash = ?').bind(await digest(token)).run()
    if (fromFrontend) return secureResponse(null, 204, useCookie ? { 'Set-Cookie': clearCookie } : undefined)
    return redirect('/sign-in', clearCookie)
  }

  const inquiry = method === 'POST' && url.pathname === '/api/v1/crm/inquiry' &&
    useCookie && fromFrontend && env.INTAKE && request.headers.get('Content-Type') === 'application/json'
  if (!safeMethod && !inquiry) return secureResponse('This action is unavailable.', 405, { Allow: 'GET, HEAD' })
  const session = token && await db.prepare('SELECT 1 FROM preview_sessions WHERE token_hash = ? AND expires_at > ?')
    .bind(await digest(token), now).first()
  if (!session) {
    if (fromFrontend) return secureResponse('Sign in to view the preview.', 401)
    const login = new URL('/sign-in', url.origin)
    login.searchParams.set('next', url.pathname + url.search)
    return redirect(login.href)
  }
  if (inquiry) {
    const result = await env.INTAKE.fetch(url.origin + url.pathname, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: request.body,
    })
    return secureResponse(result.body, result.status, result.headers)
  }
  if (url.pathname.startsWith('/api/v1/public/')) {
    if (!env.SITE || method !== 'GET') return secureResponse(null, 404)
    // Never forward a preview credential, request headers, or a query string.
    const snapshot = await env.SITE.fetch(url.origin + url.pathname)
    return secureResponse(snapshot.body, snapshot.status, snapshot.headers)
  }
  if (url.pathname === '/_worker.js') return secureResponse(null, 404)
  const result = await assets.fetch(request)
  return secureResponse(result.body, result.status, result.headers)
}

export default {
  async fetch(request, env) {
    const frontendOrigins = [env.FRONTEND_ORIGIN, env.CUSTOM_FRONTEND_ORIGIN].filter(Boolean)
    const origin = request.headers.get('Origin')
    const fromFrontend = frontendOrigins.includes(origin)
    const cookieSite = new URL(request.url).origin === env.PREVIEW_COOKIE_API_ORIGIN ? env.CUSTOM_FRONTEND_ORIGIN : undefined
    let result
    try {
      result = await handle(request, env, frontendOrigins, fromFrontend, cookieSite)
    } catch {
      result = secureResponse('The preview is unavailable.', 503)
    }
    result.headers.append('Vary', 'Origin')
    if (fromFrontend) result.headers.set('Access-Control-Allow-Origin', origin)
    if (cookieSite && origin === cookieSite) result.headers.set('Access-Control-Allow-Credentials', 'true')
    return result
  }
}
