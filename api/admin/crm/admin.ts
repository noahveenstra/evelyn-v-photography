import { digest, email, integer, requireValue, string } from './common.ts'

const lists = {
  inquiries: 'SELECT id,name,email,status,answers,received_at FROM crm_inquiries ORDER BY received_at DESC, rowid DESC',
  clients: 'SELECT * FROM crm_clients',
  notes: 'SELECT * FROM crm_notes',
  bookings: 'SELECT * FROM crm_bookings',
  templates: 'SELECT * FROM crm_templates',
  instances: 'SELECT * FROM crm_instances',
}
export async function dashboard(db: D1Database) {
  const rows = await db.batch<Record<string, unknown>>(
    Object.values(lists).map((sql) => db.prepare(sql)),
  )
  return Object.fromEntries(
    Object.keys(lists).map((key, i) => [key, rows[i].results]),
  )
}
export async function mutate(
  db: D1Database,
  actor: string,
  action: string,
  data: Record<string, unknown>,
  local = true,
) {
  const client = () => string(data.clientId)
  let id: string = crypto.randomUUID(),
    statement: D1PreparedStatement,
    secret: string | undefined
  switch (action) {
    case 'status':
      id = string(data.id)
      statement = db
        .prepare('UPDATE crm_inquiries SET status=? WHERE id=?')
        .bind(string(data.status, 60), id)
      break
    case 'clients':
      statement = db
        .prepare('INSERT INTO crm_clients VALUES(?,?,?,?)')
        .bind(
          id,
          data.inquiryId ? string(data.inquiryId) : null,
          string(data.name),
          email(data.email, local),
        )
      break
    case 'notes':
      statement = db
        .prepare('INSERT INTO crm_notes VALUES(?,?,?)')
        .bind(id, client(), string(data.body, 4000))
      break
    case 'bookings': {
      const date = string(data.eventDate, 10)
      requireValue(
        /^\d{4}-\d\d-\d\d$/.test(date) &&
          new Date(date).toJSON()?.slice(0, 10) === date,
      )
      if (data.id) {
        id = string(data.id)
        statement = db
          .prepare(
            'UPDATE crm_bookings SET status=?,event_date=? WHERE id=? AND client_id=?',
          )
          .bind(string(data.status, 60), date, id, client())
      } else
        statement = db
          .prepare('INSERT INTO crm_bookings VALUES(?,?,?,?)')
          .bind(id, client(), string(data.status, 60), date)
      break
    }
    case 'templates': {
      const fields = data.fields
      requireValue(
        Array.isArray(fields) && fields.length > 0 && fields.length <= 25,
      )
      const labels = fields.map((v) => string(v, 100))
      requireValue(
        labels.every(
          (v) => !['__proto__', 'constructor', 'prototype'].includes(v),
        ) && new Set(labels).size === labels.length,
      )
      const previous = integer(data.version)
      if (data.id) id = string(data.id)
      else requireValue(previous === 0)
      statement = db
        .prepare(
          `INSERT INTO crm_templates SELECT ?,?,? WHERE
        COALESCE((SELECT MAX(version) FROM crm_templates WHERE id=?),0)=?`,
        )
        .bind(id, previous + 1, JSON.stringify(labels), id, previous)
      break
    }
    case 'instances':
      statement = db
        .prepare(
          'INSERT INTO crm_instances(id,client_id,template_id,template_version) VALUES(?,?,?,?)',
        )
        .bind(id, client(), string(data.templateId), integer(data.version))
      break
    case 'links': {
      id = string(data.id)
      const seconds = integer(data.seconds)
      requireValue(seconds > 0 && seconds <= 604800)
      secret = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
        b.toString(16).padStart(2, '0'),
      ).join('')
      statement = db
        .prepare(
          'INSERT INTO crm_links(digest,instance_id,expires) VALUES(?,?,unixepoch()+?)',
        )
        .bind(await digest(secret), id, seconds)
      break
    }
    case 'revoke':
      id = string(data.id)
      statement = db
        .prepare(
          'UPDATE crm_links SET revoked=1 WHERE instance_id=? AND revoked=0',
        )
        .bind(id)
      break
    default:
      return requireValue(false, 404, 'not_found')
  }
  const [result] = await db.batch([
    statement,
    db
      .prepare(
        'INSERT INTO crm_activity(actor,action,object_id) SELECT ?,?,? WHERE changes()>0',
      )
      .bind(actor, action, id),
  ])
  requireValue(result.meta.changes, 409, 'conflict')
  return secret ? { id, link: '/crm/questionnaire#' + secret } : { id }
}
export async function exportCsv(db: D1Database, actor: string) {
  const data = await dashboard(db)
  const lines: unknown[][] = [['record', 'id', 'field', 'value']]
  for (const kind of ['clients', 'instances']) {
    for (const record of data[kind]) {
      for (const [field, value] of Object.entries(record)) {
        if (field === 'answers') {
          for (const [label, answer] of Object.entries(
            JSON.parse(String(value)),
          ))
            lines.push(['response', record.id, label, answer])
        } else lines.push([kind, record.id, field, value])
      }
    }
  }
  await db
    .prepare(
      "INSERT INTO crm_activity(actor,action,object_id) VALUES(?,'export','crm')",
    )
    .bind(actor)
    .run()
  return lines
    .map((line) =>
      line
        .map((value) => {
          let cell = String(value ?? '')
          if (/^\s*[=+@-]|^[\t\r\n]/.test(cell)) cell = "'" + cell
          return '"' + cell.replaceAll('"', '""') + '"'
        })
        .join(','),
    )
    .join('\r\n')
}
