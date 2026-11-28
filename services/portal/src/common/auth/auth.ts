import fastifyCookie from '@fastify/cookie';
import fastifyJwt from '@fastify/jwt';
import { Type } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { createSigner, createVerifier } from 'fast-jwt';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import type { ActiveUsers } from '../limits/active-users.js';
import type { JwtConfig } from '../config.js';
import { ForbiddenError, UnauthorizedError } from '../http/errors.js';
import { currentContext } from '../http/request-context.js';
import { parseDuration } from '../time.js';
import { USER_ROLES, type UserRole } from '../vocabulary.js';
import { EnumOf } from '../schema.js';

export type Role = UserRole;

export type JwtUser = {
  sub: string;
  role: Role;
  clinicId?: string;
  ver?: number;
  demo?: string;
  mgr?: boolean;
};
export type RefreshClaims = { sub: string; version: number; role?: Role; demo?: string };

const JwtUserSchema = Type.Object({
  sub: Type.String(),
  role: EnumOf(USER_ROLES),
  clinicId: Type.Optional(Type.String()),
  ver: Type.Optional(Type.Integer({ minimum: 0 })),
  demo: Type.Optional(Type.String({ minLength: 1, pattern: '\\S' })),
  mgr: Type.Optional(Type.Boolean()),
});

declare module 'fastify' {
  interface FastifyInstance {
    activeUsers: ActiveUsers;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: JwtUser;
    user: JwtUser;
  }
}

export const REFRESH_COOKIE = 'pp_refresh';

export function refreshCookieOptions(secure: boolean) {
  return { httpOnly: true, sameSite: 'lax' as const, secure, path: '/api/v1/auth' };
}

export type SessionTokens = { accessToken: string; refreshToken: string; user: unknown };
export type RefreshCookie = { secure: boolean; maxAgeSeconds: number };

export function sendSession(
  reply: FastifyReply,
  status: number,
  session: SessionTokens,
  cookie: RefreshCookie,
): FastifyReply {
  reply.setCookie(REFRESH_COOKIE, session.refreshToken, {
    ...refreshCookieOptions(cookie.secure),
    maxAge: cookie.maxAgeSeconds,
  });
  return reply.status(status).send({ accessToken: session.accessToken, user: session.user });
}

export const jwtPlugin = fp<JwtConfig>(
  async (app: FastifyInstance, opts: JwtConfig) => {
    await app.register(fastifyCookie);
    await app.register(fastifyJwt, { secret: opts.secret, sign: { expiresIn: opts.accessTtl } });
  },
  { name: 'jwt-plugin' },
);

const ROLE_PLURAL: Record<Role, string> = { owner: 'pet owners', vet: 'vets', admin: 'admins' };

export function bearerToken(header: string | undefined): string | undefined {
  if (header === undefined || !/^Bearer\s/i.test(header)) return undefined;
  const parts = header.split(' ');
  return parts.length === 2 ? parts[1] : undefined;
}

async function verifyRequest(request: FastifyRequest): Promise<JwtUser> {
  await request.jwtVerify();
  const user = toJwtUser(request.user);
  const context = currentContext();
  if (context !== undefined && context.demoSessionId !== (user.demo ?? null))
    throw new UnauthorizedError('Invalid token');
  request.user = user;
  return user;
}

export function requireRole(...roles: Role[]) {
  return async function requireRoleHandler(request: FastifyRequest): Promise<void> {
    await verifyRequest(request);
    if (!(await request.server.activeUsers.isActive(request.user.sub, request.user.ver ?? 0)))
      throw new UnauthorizedError('Account is not active');
    if (!roles.includes(request.user.role)) {
      throw new ForbiddenError(`Only ${roles.map((role) => ROLE_PLURAL[role]).join(' or ')} can do this.`);
    }
  };
}

export const requireAuth = requireRole('owner', 'vet', 'admin');

export async function optionalViewer(request: FastifyRequest): Promise<JwtUser | undefined> {
  if (request.headers.authorization === undefined) return undefined;
  try {
    await verifyRequest(request);
  } catch {
    return undefined;
  }
  const active = await request.server.activeUsers.isActive(request.user.sub, request.user.ver ?? 0);
  return active ? request.user : undefined;
}

export async function requireService(request: FastifyRequest): Promise<void> {
  let payload: unknown;
  try {
    payload = await request.jwtVerify<object>();
  } catch {
    throw new UnauthorizedError('Invalid or expired token');
  }
  if (typeof payload !== 'object' || payload === null || !('role' in payload) || payload.role !== 'service')
    throw new ForbiddenError('This endpoint is for other Pet Portal services');
}

export function isRole(value: unknown): value is Role {
  return value === 'owner' || value === 'vet' || value === 'admin';
}

function toJwtUser(payload: unknown): JwtUser {
  if (!Value.Check(JwtUserSchema, payload)) throw new UnauthorizedError('Invalid token payload');
  const user: JwtUser = { sub: payload.sub, role: payload.role };
  if (payload.clinicId !== undefined) user.clinicId = payload.clinicId;
  if (payload.ver !== undefined) user.ver = payload.ver;
  if (payload.demo !== undefined) user.demo = payload.demo;
  return user;
}

export function verifyToken(secret: string, token: string | undefined): JwtUser {
  if (!token) throw new UnauthorizedError('Missing token');
  const verify = createVerifier({ key: secret, cache: false });
  try {
    return toJwtUser(verify(token));
  } catch (err) {
    if (err instanceof UnauthorizedError) throw err;
    throw new UnauthorizedError('Invalid or expired token');
  }
}

export const API_SERVICE_SUBJECT = '00000000-0000-4000-8000-00000000a001';

export class TokenService {
  private readonly signAccessToken;
  private readonly signRefreshToken;
  private readonly verifyRefreshToken;
  readonly refreshTtlSeconds: number;

  constructor(private readonly config: JwtConfig) {
    this.signAccessToken = createSigner({ key: config.secret, expiresIn: parseDuration(config.accessTtl) });
    const refreshKey = `${config.secret}:refresh`;
    this.signRefreshToken = createSigner({ key: refreshKey, expiresIn: parseDuration(config.refreshTtl) });
    this.verifyRefreshToken = createVerifier({ key: refreshKey, cache: false });
    this.refreshTtlSeconds = Math.floor(parseDuration(config.refreshTtl) / 1000);
  }

  signAccess(user: JwtUser): string {
    return this.signAccessToken({ ...user });
  }

  signService(subject: string = API_SERVICE_SUBJECT): string {
    return this.signAccessToken({ sub: subject, role: 'service' });
  }

  signRefresh(userId: string, version = 0, role?: Role, demo?: string): string {
    return this.signRefreshToken({
      sub: userId,
      ver: version,
      ...(role ? { act: role } : {}),
      ...(demo ? { demo } : {}),
    });
  }

  verifyAccess(token: string): JwtUser {
    return verifyToken(this.config.secret, token);
  }

  verifyRefresh(token: string | undefined): RefreshClaims {
    if (!token) throw new UnauthorizedError('Missing refresh token');
    const claims = this.refreshClaims(token);
    if (claims === null) throw new UnauthorizedError('Invalid or expired refresh token');
    return claims;
  }

  private refreshClaims(token: string): RefreshClaims | null {
    let payload: unknown;
    try {
      payload = this.verifyRefreshToken(token);
    } catch {
      return null;
    }
    if (
      typeof payload === 'object' &&
      payload !== null &&
      'sub' in payload &&
      typeof payload.sub === 'string'
    ) {
      const claims: RefreshClaims = {
        sub: payload.sub,
        version: 'ver' in payload && typeof payload.ver === 'number' ? payload.ver : 0,
      };
      if ('act' in payload && isRole(payload.act)) claims.role = payload.act;
      if ('demo' in payload) {
        if (typeof payload.demo !== 'string' || payload.demo.trim() === '') return null;
        claims.demo = payload.demo;
      }
      return claims;
    }
    return null;
  }
}
