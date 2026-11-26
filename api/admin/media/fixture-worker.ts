// Local Miniflare entry point that exercises the intended foundation dispatch.
import { authenticate } from '../../auth.ts'
import type { Bindings } from '../../worker.ts'
import { handleMedia } from './index.ts'
export default {
  async fetch(request: Request, env: Bindings) {
    const path = new URL(request.url).pathname
    const prefix = '/api/v1/admin/media'
    if (path !== prefix && !path.startsWith(prefix + '/'))
      return new Response(null, { status: 404 })
    const auth = await authenticate(request, env)
    if (auth.status !== 200)
      return new Response(null, {
        status: auth.status,
        headers: { 'Cache-Control': 'no-store' },
      })
    return handleMedia(request, env, auth.actor, crypto.randomUUID())
  },
}
