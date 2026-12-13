export class Failure extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, code: string) {
    super(code)
    this.status = status
    this.code = code
  }
}
export function requireValue(
  condition: unknown,
  status = 400,
  code = 'invalid',
): asserts condition {
  if (!condition) throw new Failure(status, code)
}
export function string(value: unknown, max = 200): string {
  requireValue(typeof value === 'string' && value.trim() && value.length <= max)
  return value.trim()
}
export function integer(value: unknown) {
  requireValue(
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0,
  )
  return value
}
export async function payload(req: Request, limit = 32768): Promise<Record<string, unknown>> {
  requireValue(
    req.headers.get('Content-Type')?.split(';')[0] === 'application/json',
    415,
  )
  const reader = req.body?.getReader()
  requireValue(reader)
  const decoder = new TextDecoder()
  let source = '',
    size = 0
  for (;;) {
    const chunk = await reader.read()
    if (chunk.done) break
    size += chunk.value.length
    if (size > limit) {
      await reader.cancel()
      throw new Failure(413, 'too_large')
    }
    source += decoder.decode(chunk.value, { stream: true })
  }
  try {
    const data = JSON.parse(source + decoder.decode())
    requireValue(data && typeof data === 'object' && !Array.isArray(data))
    if (size > 32768 && (!Array.isArray(data.photos) || !data.photos.length)) throw new Failure(413, 'too_large')
    return data
  } catch (error) {
    if (error instanceof Failure) throw error
    throw new Failure(400, 'invalid')
  }
}
export async function digest(value: string) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(value),
  )
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
}
export function email(value: unknown, fixtureOnly = true) {
  const result = string(value, 254).toLowerCase()
  const pattern = fixtureOnly ? /^[^\s@]+@[^\s@]+\.invalid$/ : /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/
  requireValue(pattern.test(result))
  return result
}
export async function rate(db: D1Database, bucket: string, cap: number) {
  const window = Math.floor(Date.now() / 60000)
  const row = await db
    .prepare(
      `INSERT INTO crm_limits VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE
    SET window=excluded.window, hits=CASE WHEN window=excluded.window THEN hits+1 ELSE 1 END
    WHERE window<>excluded.window OR hits<? RETURNING hits`,
    )
    .bind(bucket, window, cap)
    .first()
  requireValue(row, 429, 'rate_limited')
}
