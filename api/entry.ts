import { WorkerEntrypoint } from 'cloudflare:workers'
import type { Bindings } from './worker.ts'
import { published } from './public.ts'
import { siteIds } from './admin/content/site.ts'

export { default } from './worker.ts'

// Only accessible via a Worker service binding, never the admin HTTP router.
export class PublishedSite extends WorkerEntrypoint<Bindings> {
  async fetch(request: Request) {
    const path = new URL(request.url).pathname
    const page = /^\/api\/v1\/public\/pages\/([\w-]+)$/.exec(path)?.[1]
    if (request.method !== 'GET' || !(page ? siteIds.includes(page) : /^\/api\/v1\/public\/media\/[\w-]+\/(320|1280)$/.test(path)))
      return new Response(null, { status: 404 })
    return published(request, this.env, crypto.randomUUID(), new Headers({ 'Cache-Control': 'private, no-store' }))
  }
}
