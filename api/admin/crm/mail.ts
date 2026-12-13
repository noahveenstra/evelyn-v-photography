import type { Bindings } from '../../worker.ts'
import { rate, requireValue, string } from './common.ts'

export function domainMail(env: Bindings) {
  return !!(env.MAIL && env.INQUIRY_FROM && env.INQUIRY_TO && env.ADMIN_ORIGIN &&
    env.CRM_ENABLED === 'enabled' && env.APP_ENV === 'production')
}

// These statements share the inquiry transaction. Duplicate request keys
// never match the newly generated id, so a retry cannot create more mail.
export function enqueue(db: D1Database, id: string) {
  return ['alert', 'confirmation'].map(kind => db.prepare(
    'INSERT INTO crm_mail(id,inquiry_id,kind) SELECT ?,id,? FROM crm_inquiries WHERE id=?',
  ).bind(crypto.randomUUID(), kind, id))
}

export async function deliver(env: Bindings, limit = 2) {
  if (!domainMail(env)) return
  const db = env.CRM_DB
  for (let i = 0; i < limit; i++) {
    const lease = crypto.randomUUID()
    const job = await db.prepare(`UPDATE crm_mail SET lease=?, attempts=attempts+1, due=unixepoch()+300
      WHERE id=(SELECT id FROM crm_mail WHERE message_id IS NULL AND attempts<8 AND due<=unixepoch()
      AND (kind='alert' OR ?=1) ORDER BY due,rowid LIMIT 1)
      RETURNING inquiry_id,kind,body,attempts`)
      .bind(lease, env.INQUIRY_REPLIES === 'enabled' ? 1 : 0)
      .first<{ inquiry_id: string, kind: string, body: string, attempts: number }>()
    if (!job) return
    const from = env.INQUIRY_FROM!
    const alert = job.kind === 'alert'
    const to = alert ? env.INQUIRY_TO! : await db.prepare('SELECT email FROM crm_inquiries WHERE id=?')
      .bind(job.inquiry_id).first<string>('email')
    const subject = alert ? 'New Evelyn V Photography inquiry' :
      job.kind === 'reply' ? 'Your inquiry with Evelyn V Photography' : 'Evelyn V Photography received your inquiry'
    const text = alert ? 'Sign in to review your new inquiry and reply from ' + from + '.\n\n' +
      env.ADMIN_ORIGIN + '/admin/crm#inquiries' :
      job.kind === 'reply' ? job.body :
      'Thank you for contacting Evelyn V Photography. Your inquiry has been received. This email does not confirm a booking.\n\nYou can reply to this message to add details or ask a question.'
    let receipt
    try {
      requireValue(to && /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(to))
      receipt = await env.MAIL!.send({ from: { name: 'Evelyn V Photography', email: from }, replyTo: from, to, subject, text })
    } catch {
      await db.prepare('UPDATE crm_mail SET lease=NULL,due=unixepoch()+? WHERE lease=?')
        .bind(Math.min(3600, 60 * 2 ** job.attempts), lease).run()
      continue
    }
    await db.prepare('UPDATE crm_mail SET message_id=?,lease=NULL WHERE lease=?')
      .bind(receipt.messageId, lease).run()
  }
}

export async function queueReply(env: Bindings, actor: string, data: Record<string, unknown>) {
  requireValue(domainMail(env) && env.INQUIRY_REPLIES === 'enabled', 503, 'mail_unavailable')
  const db = env.CRM_DB
  await rate(db, 'reply-' + actor, 10)
  const key = string(data.requestKey, 36)
  requireValue(/^[a-f0-9-]{36}$/.test(key))
  const id = string(data.id, 36), body = string(data.body, 8000)
  await db.prepare(`INSERT OR IGNORE INTO crm_mail(id,inquiry_id,kind,body,actor)
    SELECT ?,id,'reply',?,? FROM crm_inquiries WHERE id=?`).bind(key, body, actor, id).run()
  requireValue(await db.prepare('SELECT 1 FROM crm_mail WHERE id=? AND inquiry_id=? AND body=? AND actor=?')
    .bind(key, id, body, actor).first(), 409, 'conflict')
  return { queued: true }
}
