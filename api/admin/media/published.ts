import type { Bindings } from '../../worker.ts'
import { sizes } from './render.ts'

// Call only from an Access-protected published-content preview. Clients never
// supply object keys. Re-check placement and approval on every read.
export async function readPlacedVariant(
  env: Pick<Bindings, 'CMS_DB' | 'DERIVATIVES'>,
  pageId: string,
  slotId: string,
  approvalId: string,
  size: 320 | 1280,
) {
  if (!sizes.includes(size)) return null
  const placed = await env.CMS_DB.prepare(
    'SELECT p.alt,p.caption,p.focal FROM media_published_usage u JOIN media_approvals p ON p.id=u.approval_id WHERE u.page_id=? AND u.slot_id=? AND p.id=?',
  )
    .bind(pageId, slotId, approvalId)
    .first<{ alt: string; caption: string; focal: string }>()
  if (!placed) return null
  const object = await env.DERIVATIVES.get(approvalId + '/' + size + '.png')
  if (!object) return null
  return {
    ...placed,
    body: object.body,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  }
}
