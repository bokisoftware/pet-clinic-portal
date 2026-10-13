import fastifyCookie from '@fastify/cookie'
import fastifyJwt from '@fastify/jwt'
import { Type } from '@sinclair/typebox'
import { Value } from '@sinclair/typebox/value'
import { createSigner, createVerifier } from 'fast-jwt'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import fp from 'fastify-plugin'
import type { JwtConfig } from './config.js'
import { ForbiddenError, UnauthorizedError } from './errors.js'
import { parseDuration } from './time.js'

// Section 8: JWT plugin + requireRole preHandler + verifyToken() shared by HTTP and Socket.IO.

export type Role = 'owner' | 'vet' | 'admin'

/** Access token payload. clinicId is present for owners and vets, absent for admins. */
export type JwtUser = { sub: string; role: Role; clinicId?: string }

const JwtUserSchema = Type.Object({
  sub: Type.String(),
  role: Type.Union([Type.Literal('owner'), Type.Literal('vet'), Type.Literal('admin')]),
  clinicId: Type.Optional(Type.String()),
})

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: JwtUser
    user: JwtUser
  }
}

export const REFRESH_COOKIE = 'pp_refresh'

/** Registers cookies and @fastify/jwt (access tokens in the Authorization header). */
export const jwtPlugin = fp<JwtConfig>(
  async (app: FastifyInstance, opts: JwtConfig) => {
    await app.register(fastifyCookie)
    await app.register(fastifyJwt, { secret: opts.secret, sign: { expiresIn: opts.accessTtl } })
  },
  { name: 'jwt-plugin' },
)

/** preHandler: verifies the bearer token and gates by role. Resource checks belong to services. */
export function requireRole(...roles: Role[]) {
  return async function requireRoleHandler(request: FastifyRequest): Promise<void> {
    await request.jwtVerify()
    if (!roles.includes(request.user.role)) {
      throw new ForbiddenError(`This action requires role ${roles.join(' or ')}`)
    }
  }
}

/** preHandler: any authenticated user. */
export const requireAuth = requireRole('owner', 'vet', 'admin')

function toJwtUser(payload: unknown): JwtUser {
  if (!Value.Check(JwtUserSchema, payload)) throw new UnauthorizedError('Invalid token payload')
  return payload.clinicId === undefined
    ? { sub: payload.sub, role: payload.role }
    : { sub: payload.sub, role: payload.role, clinicId: payload.clinicId }
}

/** Verifies an access token outside a request (Socket.IO handshake). Throws UnauthorizedError. */
export function verifyToken(secret: string, token: string | undefined): JwtUser {
  if (!token) throw new UnauthorizedError('Missing token')
  const verify = createVerifier({ key: secret, cache: false })
  try {
    return toJwtUser(verify(token))
  } catch (err) {
    if (err instanceof UnauthorizedError) throw err
    throw new UnauthorizedError('Invalid or expired token')
  }
}

/** Signs and verifies access and refresh tokens. Refresh tokens use a derived key so they never pass as access tokens. */
export class TokenService {
  private readonly signAccessToken
  private readonly signRefreshToken
  private readonly verifyRefreshToken
  readonly refreshTtlSeconds: number

  constructor(private readonly config: JwtConfig) {
    this.signAccessToken = createSigner({ key: config.secret, expiresIn: parseDuration(config.accessTtl) })
    const refreshKey = `${config.secret}:refresh`
    this.signRefreshToken = createSigner({ key: refreshKey, expiresIn: parseDuration(config.refreshTtl) })
    this.verifyRefreshToken = createVerifier({ key: refreshKey, cache: false })
    this.refreshTtlSeconds = Math.floor(parseDuration(config.refreshTtl) / 1000)
  }

  signAccess(user: JwtUser): string {
    return this.signAccessToken({ ...user })
  }

  signRefresh(userId: string): string {
    return this.signRefreshToken({ sub: userId })
  }

  verifyAccess(token: string): JwtUser {
    return verifyToken(this.config.secret, token)
  }

  /** Returns the user id inside a refresh token or throws UnauthorizedError. */
  verifyRefresh(token: string | undefined): string {
    if (!token) throw new UnauthorizedError('Missing refresh token')
    try {
      const payload: unknown = this.verifyRefreshToken(token)
      if (
        typeof payload === 'object' &&
        payload !== null &&
        'sub' in payload &&
        typeof payload.sub === 'string'
      ) {
        return payload.sub
      }
    } catch {
      // fall through
    }
    throw new UnauthorizedError('Invalid or expired refresh token')
  }
}
