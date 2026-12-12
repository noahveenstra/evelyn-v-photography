import { inquiryAnswers } from './inquiry.ts'
import type { Providers } from '../../worker.ts'
import { digest, integer, rate, requireValue, string } from './common.ts'

export function localProviders(db: D1Database): Providers {
  return {
    async verifyChallenge(token) {
      return token === 'synthetic-pass'
    },
    async notifyInquiry(id) {
      await db
        .prepare('INSERT OR IGNORE INTO crm_fake_receipts VALUES(?)')
        .bind(id)
        .run()
    },
  }
}
export async function drain(db: D1Database, providers: Providers) {
  const lease = crypto.randomUUID()
  const job = await db
    .prepare(
      `UPDATE crm_outbox SET lease=?, attempts=attempts+1, due=unixepoch()+60
    WHERE inquiry_id=(SELECT inquiry_id FROM crm_outbox WHERE sent=0 AND due<=unixepoch() ORDER BY due,inquiry_id LIMIT 1)
    RETURNING inquiry_id, attempts`,
    )
    .bind(lease)
    .first<{ inquiry_id: string; attempts: number }>()
  if (!job) return { processed: 0 }
  try {
    await providers.notifyInquiry(job.inquiry_id)
  } catch {
    const delay = Math.min(3600, 2 ** Math.min(job.attempts, 12))
    await db
      .prepare(
        'UPDATE crm_outbox SET lease=NULL,due=unixepoch()+? WHERE lease=?',
      )
      .bind(delay, lease)
      .run()
    return { retry: true }
  }
  await db
    .prepare('UPDATE crm_outbox SET sent=1,lease=NULL WHERE lease=?')
    .bind(lease)
    .run()
  return { processed: 1 }
}
export async function intake(
  db: D1Database,
  providers: Providers,
  data: Record<string, unknown>,
  local = true,
) {
  await rate(db, local ? 'local-intake' : 'hosted-intake', 20)
  const key = string(data.requestKey, 100)
  const { name, address, answers } = inquiryAnswers(data, local)
  const hash = await digest(answers)
  if (!local) {
    requireValue(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(key))
    const existing = await db.prepare('SELECT digest FROM crm_inquiries WHERE request_key=?').bind(key).first()
    if (existing) {
      requireValue(existing.digest === hash, 409, 'conflict')
      return { received: true }
    }
  }
  requireValue(
    await providers.verifyChallenge(string(data.challenge, 2048)),
    403,
    'challenge_failed',
  )
  const id = crypto.randomUUID()
  await db.batch([
    db
      .prepare(
        'INSERT INTO crm_inquiries(id,request_key,digest,name,email,answers,received_at) VALUES(?,?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(request_key) DO NOTHING',
      )
      .bind(id, key, hash, name, address, answers),
    db
      .prepare(
        'INSERT INTO crm_outbox(inquiry_id) SELECT id FROM crm_inquiries WHERE id=?',
      )
      .bind(id),
  ])
  const row = await db
    .prepare('SELECT digest FROM crm_inquiries WHERE request_key=?')
    .bind(key)
    .first()
  requireValue(row?.digest === hash, 409, 'conflict')
  return { received: true }
}
export async function questionnaire(
  db: D1Database,
  req: Request,
  data: Record<string, unknown>,
) {
  await rate(db, 'local-questionnaire', 240)
  const token = req.headers
    .get('Authorization')
    ?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
  requireValue(token, 403, 'invalid_grant')
  const hash = await digest(token)
  const grant =
    'SELECT instance_id FROM crm_links WHERE digest=? AND expires>unixepoch() AND revoked=0'
  const row = await db
    .prepare(
      `SELECT i.id,i.revision,i.answers,i.submitted,t.fields FROM crm_instances i
    JOIN crm_templates t ON t.id=i.template_id AND t.version=i.template_version WHERE i.id=(${grant})`,
    )
    .bind(hash)
    .first<{
      id: string
      revision: number
      answers: string
      submitted: number
      fields: string
    }>()
  requireValue(row, 403, 'invalid_grant')
  const fields: string[] = JSON.parse(row.fields)
  if (req.method === 'GET')
    return {
      fields,
      revision: row.revision,
      answers: JSON.parse(row.answers),
      submitted: Boolean(row.submitted),
    }
  const answers = data.answers
  requireValue(
    answers && typeof answers === 'object' && !Array.isArray(answers),
  )
  for (const [key, value] of Object.entries(answers))
    requireValue(
      fields.includes(key) && typeof value === 'string' && value.length <= 2000,
    )
  requireValue(typeof data.submit === 'boolean')
  const revision = integer(data.revision)
  const changed = await db
    .prepare(
      `UPDATE crm_instances SET answers=?,revision=revision+1,submitted=?
    WHERE id=(${grant}) AND submitted=0 AND revision=? RETURNING revision`,
    )
    .bind(JSON.stringify(answers), Number(data.submit), hash, revision)
    .first()
  requireValue(changed, 409, 'conflict')
  return changed
}
