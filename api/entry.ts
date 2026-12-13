import { WorkerEntrypoint } from 'cloudflare:workers'
import type { Bindings } from './worker.ts'
import { published } from './public.ts'
import { siteIds } from './admin/content/site.ts'

import { domainMail, deliver } from './admin/crm/mail.ts'
import { intake } from './admin/crm/fixtures.ts'
import { Failure, payload } from './admin/crm/common.ts'

// Only the password gate has this service binding. Public intake still requires Turnstile.
export class PreviewIntake extends WorkerEntrypoint<Bindings> {
  async fetch(request: Request) {
    if (this.env.CRM_ENABLED !== 'enabled' || request.method !== 'POST' ||
        new URL(request.url).pathname !== '/api/v1/crm/inquiry') return new Response(null, { status: 404 })
    try {
      const data = await intake(this.env.CRM_DB, 'authenticated-preview', await payload(request, 800000), false, domainMail(this.env))
      if (domainMail(this.env)) this.ctx.waitUntil(deliver(this.env))
      return Response.json({ data })
    } catch (error) {
      return new Response(null, { status: error instanceof Failure ? error.status : 503 })
    }
  }
}

export { default } from './worker.ts'

// Only accessible via a Worker service binding, never the admin HTTP router.
export class PublishedSite extends WorkerEntrypoint<Bindings> {
  async fetch(request: Request) {
    const path = new URL(request.url).pathname
    // This family print belongs only to the password-protected site.
    if (request.method === 'GET' && path === '/api/v1/public/keepsake') {
      const photo = await this.env.DERIVATIVES.get('evp-7-beach-7465b2e.jpg')
      if (!photo) return new Response(null, { status: 404 })
      return new Response(photo.body, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store' } })
    }
    const page = /^\/api\/v1\/public\/pages\/([\w-]+)$/.exec(path)?.[1]
    if (request.method !== 'GET' || !(page ? siteIds.includes(page) : /^\/api\/v1\/public\/media\/[\w-]+\/(320|1280)$/.test(path)))
      return new Response(null, { status: 404 })
    return published(request, this.env, crypto.randomUUID(), new Headers({ 'Cache-Control': 'private, no-store' }))
  }
}
