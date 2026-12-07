import type { Bindings } from '../worker.ts'
import { studioEnd, studioStart, studioStyles } from './studio.ts'
import deskPhoto from './desk-photo.ts'
import { key as pageKey } from './content/model.ts'

const cookieName = '__Host-evp-admin'
const cookieOptions = 'Path=/; HttpOnly; Secure; SameSite=Lax'
const sessionSeconds = 12 * 60 * 60
const dummyHash = 'AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
const encoder = new TextEncoder()
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
}

function base64(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
}
async function digest(value: string) {
  return base64(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))))
}
async function verify(password: string, stored: string) {
  const [salt, expected] = stored.split('$')
  if (!/^[A-Za-z0-9+/]{22}==$/.test(salt) || !/^[A-Za-z0-9+/]{43}=$/.test(expected)) return false
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const actual = new Uint8Array(await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', iterations: 100_000, salt: Uint8Array.from(atob(salt), c => c.charCodeAt(0)),
  }, key, 256))
  const bytes = atob(expected)
  let difference = 0
  for (let i = 0; i < actual.length; i++) difference |= actual[i] ^ bytes.charCodeAt(i)
  return difference === 0
}
function configured(request: Request, env: Bindings) {
  return env.ADMIN_ORIGIN === new URL(request.url).origin && env.ADMIN_ORIGIN.startsWith('https://')
}
function token(request: Request) {
  return /(?:^|;\s*)__Host-evp-admin=([A-Za-z0-9_-]{43})(?:;|$)/.exec(request.headers.get('Cookie') ?? '')?.[1]
}
export async function authenticatePassword(request: Request, env: Bindings) {
  if (!configured(request, env)) return { status: 503 } as const
  const session = token(request)
  if (!session) return { status: 401 } as const
  if (!['HEAD','GET'].includes(request.method) && request.headers.get('Origin') !== env.ADMIN_ORIGIN)
    return { status: 403 } as const
  const actor = await env.CMS_DB.prepare(`
    SELECT a.id FROM admin_password_sessions s JOIN admins a ON a.id=s.actor_id
    WHERE s.token_hash=? AND s.expires_at>unixepoch() AND a.active=1 AND s.issued_at>a.revoked_through
  `).bind(await digest(session)).first<{id: string}>()
  return actor ? { status: 200, actor } as const : { status: 401 } as const
}
const deskStyles = `
  .desk-title { padding-block: 0 .65rem }
  .desk-title h1 { font-size: clamp(2.8rem, 5.9vw, 5.4rem) }
  .desk { display: grid; grid-template-columns: minmax(0,1.6fr) minmax(16rem,1fr); gap: clamp(1.5rem,5vw,5rem); align-items: start; margin-top: 1.65rem }
  .desk-index { border-top: 3px solid var(--ink) }
  .desk-index > header { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: .5rem 1.2rem; padding-block: .8rem }
  .desk-pages { list-style: none; padding: 0; margin: 0; border-bottom: 1px solid var(--rule) }
  .desk-pages a { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: .8rem; align-items: center; min-height: 3.5rem; padding: .55rem .15rem; border-top: 1px solid var(--rule); text-decoration: none }
  .desk-pages a:hover strong { text-decoration: underline; text-underline-offset: .2em }
  .desk-pages strong { font-weight: 600; overflow-wrap: anywhere }
  .desk-pages small { color: var(--primary); text-align: right }
  .desk-photo { display: block; width: 100%; height: auto; background: var(--wash); filter: none }
  .desk-links { display: grid; margin-top: .75rem }
  .desk-links a { display: flex; align-items: center; justify-content: space-between; gap: .75rem; min-height: 3.55rem; padding: .55rem 0; border-bottom: 1px solid var(--line); text-decoration: none; font-weight: 650 }
  .desk-links a:hover { color: var(--primary); text-decoration: underline }
  .desk-links small { text-align: right; font-weight: 400 }
  .studio .entry { min-height: 100vh; display: grid; grid-template-columns: minmax(14rem,.8fr) minmax(0,1.2fr); border-top: 4px solid var(--primary) }
  .entry-brand { background: var(--primary); color: #fff6ed; display: grid; place-content: center; padding: 1.5rem; text-align: center }
  .entry-brand .login-mark { font-size: clamp(2.65rem,6.4vw,6rem); letter-spacing: -.065em; line-height: .95 }
  .entry-brand small { color: #f4e2e8; font-size: 1rem; margin-top: .2rem }
  .studio .entry .login { min-height: 0; width: 100%; justify-items: center }
  .entry .credentials { display: grid; gap: 1.55rem; width: min(100%,24rem) }
  .studio .entry h1 { font-size: clamp(2.25rem,4vw,3.5rem); text-wrap: normal }
  .entry .credentials form { gap: 1.05rem }
  .entry .credentials button { justify-self: start; min-width: 8rem }
  @media(max-width: 690px) {
    .desk { grid-template-columns: minmax(0,1fr); margin-top: .85rem }
    .desk-photo { max-height: 17rem; object-fit: cover }
    .studio .entry { grid-template-columns: minmax(0,1fr); grid-template-rows: auto 1fr }
    .entry-brand { place-content: start; text-align: left; padding: 1.5rem }
    .studio .entry .login { align-content: start; padding-block: 2rem }
  }
`

function page(title: string, content: string, status = 200, layout: 'entry'|'desk'|'message' = 'message') {
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | Evelyn V Photography</title>
    <style>${studioStyles}${deskStyles}</style>${layout === 'desk' ? content : layout === 'entry' ?
      '<body class="studio"><div class="entry"><div class="entry-brand"><span class="login-mark">Evelyn V</span><small>Photography</small></div>' +
      '<main class="login"><div class="credentials"><h1>' + title + '</h1>' + content + '</div></main></div>' :
      '<body class="studio"><main class="login"><div class="panel"><h1>' + title + '</h1>' + content + '</div></main>'}</body></html>`, {
    status,
    // Native form POSTs need Origin. Send the referrer only within this admin origin.
    headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8', 'Referrer-Policy': 'same-origin' },
  })
}
function signInPage(status = 200, error = '') {
  return page('Sign in to admin', `${error ? '<p role="alert">' + error + '</p>' : ''}
    <form action="/admin/sign-in" method="post">
    <label>Email <input type="email" name="email" autocomplete="username" maxlength="254" required></label>
    <label>Password <input type="password" name="password" autocomplete="current-password" minlength="8" maxlength="256" required></label>
    <button class="primary" type="submit">Sign in</button></form>`, status, 'entry')
}
async function dashboard(db: D1Database, showClients: boolean) {
  type Page = { id: string; dirty: number; published: number | null }
  const pages = await db.prepare('SELECT id,dirty,published FROM content_pages ORDER BY dirty DESC,id LIMIT 8')
    .all<Page>().then(result => result.results, () => null)
  return studioStart('overview', showClients) + `
    <header class="desk-title"><h1>Website admin</h1></header>
    <div class="desk">
      <section class="desk-index"><header><h2>Website pages</h2><a class="text-link" href="/api/v1/admin/content">Open page editor</a></header>
      ${pages?.length ? `<ul class="desk-pages">${pages.filter(page => pageKey.test(page.id)).map(page => `
        <li><a href="/api/v1/admin/content?page=${encodeURIComponent(page.id)}"><strong>${page.id === 'settings' ? 'Site settings' : page.id.replace(/[-_]+/g, ' ').replace(/^./, c => c.toUpperCase())}</strong>
        <small>${page.published ? (page.dirty ? 'Changes to publish' : 'Published') : 'Draft'}</small></a></li>`).join('')}</ul>` :
      `<div class="empty"><strong>${pages ? 'No pages in the editor yet' : 'The page list is unavailable'}</strong>
      <span>${pages ? 'Create a page in the editor to start a draft.' : 'Open the page editor to try again.'}</span></div>`}</section>
      <aside><img class="desk-photo" src="${deskPhoto}" width="650" height="460" alt="">
      <div class="desk-links"><a href="/api/v1/admin/media/library">Photo library <small>Upload and organize photos</small></a>
      ${showClients ? '<a href="/admin/crm">Clients <small>Inquiries and bookings</small></a>' : ''}</div></aside>
    </div>` + studioEnd
}
function redirect(location: string, cookie?: string) {
  const result = new Headers({ ...headers, Location: location })
  if (cookie) result.set('Set-Cookie', cookie)
  return new Response(null, { status: 303, headers: result })
}
async function readForm(request: Request) {
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/x-www-form-urlencoded') return null
  const reader = request.body?.getReader()
  if (!reader) return null
  const decoder = new TextDecoder()
  let size = 0, source = ''
  for (;;) {
    const chunk = await reader.read()
    if (chunk.done) return new URLSearchParams(source + decoder.decode())
    size += chunk.value.byteLength
    if (size > 4096) {
      await reader.cancel()
      return null
    }
    source += decoder.decode(chunk.value, { stream: true })
  }
}
export async function adminPasswordRoute(request: Request, env: Bindings) {
  if (!configured(request, env)) return page('Admin unavailable', '<p>Open the configured admin website and try again.</p>', 503)
  const { pathname } = new URL(request.url)
  const db = env.CMS_DB
  if (pathname === '/' || pathname === '/admin/') {
    if (!['GET', 'HEAD'].includes(request.method))
      return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } })
    return redirect('/admin')
  }
  if (request.method === 'GET' && pathname === '/admin/sign-in') return signInPage()
  if (request.method === 'GET' && pathname === '/admin') {
    const auth = await authenticatePassword(request, env)
    if (auth.status !== 200) return redirect('/admin/sign-in')
    return page('Website admin', await dashboard(db, env.CRM_ENABLED === 'enabled'), 200, 'desk')
  }
  if (request.method !== 'POST' || pathname === '/admin') return new Response(null, {status: 405, headers})
  if (request.headers.get('Origin') !== env.ADMIN_ORIGIN) {
    if (pathname === '/admin/sign-in') return signInPage(403, 'Reload the admin sign-in page and try again.')
    return page('Request blocked', '<p><a href="/admin">Return to website admin</a> and try again.</p>', 403)
  }
  if (pathname === '/admin/sign-out') {
    const session = token(request)
    if (session) await db.prepare('DELETE FROM admin_password_sessions WHERE token_hash=?').bind(await digest(session)).run()
    return redirect('/admin/sign-in', cookieName + '=; Max-Age=0; ' + cookieOptions)
  }
  const now = Math.floor(Date.now() / 1000)
  const client = await digest(request.headers.get('CF-Connecting-IP') ?? 'unknown')
  const [, limit] = await db.batch([
    db.prepare('DELETE FROM admin_login_limits WHERE resets_at<=?').bind(now),
    db.prepare(`INSERT INTO admin_login_limits VALUES (?,1,?)
      ON CONFLICT(client_hash) DO UPDATE SET attempts=attempts+1 WHERE attempts<10 RETURNING attempts`)
      .bind(client, now + 900),
  ])
  if (!limit.results.length) return signInPage(429, 'Too many attempts. Try again in 15 minutes.')
  const form = await readForm(request)
  const email = form?.get('email')?.trim().toLowerCase() ?? ''
  const password = form?.get('password') ?? ''
  if (!email || email.length > 254 || password.length < 8 || password.length > 256)
    return signInPage(400, 'Enter your email and password.')
  const account = await db.prepare(`
    SELECT a.id,p.password_hash FROM admin_passwords p JOIN admins a ON a.id=p.actor_id
    WHERE p.email=? AND a.active=1 AND a.revoked_through<?
  `).bind(email, now).first<{id:string,password_hash:string}>()
  const valid = await verify(password, account?.password_hash ?? dummyHash)
  if (!account || !valid) return signInPage(401, 'That email or password isn’t right.')
  const session = base64(crypto.getRandomValues(new Uint8Array(32))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
  const sessionHash = await digest(session)
  const [, created] = await db.batch([
    db.prepare('DELETE FROM admin_password_sessions WHERE expires_at<=?').bind(now),
    db.prepare(`INSERT INTO admin_password_sessions(token_hash,actor_id,issued_at,expires_at)
      SELECT ?,a.id,?,? FROM admin_passwords p JOIN admins a ON a.id=p.actor_id
      WHERE a.id=? AND p.email=? AND p.password_hash=? AND a.active=1 AND a.revoked_through<?`)
      .bind(sessionHash,now,now+sessionSeconds,account.id,email,account.password_hash,now),
    db.prepare(`INSERT INTO admin_activity(actor_id,action,object_id)
      SELECT actor_id,'session.sign-in',actor_id FROM admin_password_sessions WHERE token_hash=?`).bind(sessionHash),
  ])
  if (!created.meta.changes) return signInPage(401, 'That email or password isn’t right.')
  return redirect('/admin', cookieName + '=' + session + '; Max-Age=' + sessionSeconds + '; ' + cookieOptions)
}
