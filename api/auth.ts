import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'
import type { Bindings } from './worker.ts'
import { authenticatePassword } from './admin/password.ts'

const resolvers = new Map<string, JWTVerifyGetKey>()
function accessKeys(issuer: string) {
  let keys = resolvers.get(issuer)
  if (!keys) {
    keys = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer))
    resolvers.set(issuer, keys)
  }
  return keys
}

export async function authenticate(request: Request, env: Bindings, resolveKeys = accessKeys) {
  if (env.ADMIN_AUTH_MODE === 'password') return authenticatePassword(request, env)
  const issuer = env.ACCESS_ISSUER
  const audience = env.ACCESS_AUDIENCE
  if (!issuer || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) ||
      !audience || env.ADMIN_ORIGIN !== new URL(request.url).origin ||
      !env.ADMIN_ORIGIN.startsWith('https://') || env.ACCESS_MFA_POLICY !== 'required')
    return { status: 503 } as const
  const token = request.headers.get('Cf-Access-Jwt-Assertion')
  if (!token) return { status: 401 } as const
  let claims
  try {
    const verified = await jwtVerify(token, resolveKeys(issuer), {
      issuer, audience, algorithms: ['RS256'], maxTokenAge: '24h',
      requiredClaims: ['exp', 'iat', 'sub']
    })
    claims = verified.payload
  } catch {
    return { status: 401 } as const
  }
  if (claims.type !== 'app' || typeof claims.sub !== 'string' || !Number.isSafeInteger(claims.iat))
    return { status: 401 } as const
  const actor = await env.CMS_DB.prepare(
    'SELECT id FROM admins WHERE subject = ? AND active = 1 AND revoked_through < ?'
  ).bind(claims.sub, claims.iat).first<{ id: string }>()
  if (!actor) return { status: 403 } as const
  if (!['HEAD', 'GET'].includes(request.method) && request.headers.get('Origin') !== env.ADMIN_ORIGIN)
    return { status: 403 } as const
  return { status: 200, actor } as const
}
