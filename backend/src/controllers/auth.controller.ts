import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import type { FastifyReply } from 'fastify'
import { REFRESH_COOKIE, requireAuth, type TokenService } from '../common/auth.js'
import {
  ActivateBody,
  AuthResponse,
  ChangePasswordBody,
  LoginBody,
  LogoutResponse,
  MeResponse,
  RegisterBody,
  SwitchRoleBody,
  SignupBody,
  UpdateProfileBody,
} from '../schemas/auth.schema.js'
import { errorResponses, NoBody } from '../schemas/common.schema.js'
import type { AuthResult, AuthService } from '../services/auth.service.js'

export function authController(
  service: AuthService,
  tokens: TokenService,
  cookieSecure: boolean,
): FastifyPluginAsyncTypebox {
  const cookieBase = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: cookieSecure,
    path: '/api/v1/auth',
  }

  function send(reply: FastifyReply, status: number, result: AuthResult) {
    reply.setCookie(REFRESH_COOKIE, result.refreshToken, { ...cookieBase, maxAge: tokens.refreshTtlSeconds })
    return reply.status(status).send({ accessToken: result.accessToken, user: result.user })
  }

  return async (app) => {
    app.post(
      '/auth/register',
      {
        schema: {
          tags: ['auth'],
          summary: 'Register an owner account at a clinic',
          body: RegisterBody,
          response: { 201: AuthResponse, ...errorResponses(400, 409) },
        },
      },
      async (request, reply) => send(reply, 201, await service.register(request.body)),
    )

    app.post(
      '/auth/signup',
      {
        schema: {
          tags: ['auth'],
          summary: 'Create a clinic and its first vet, who manages it',
          body: SignupBody,
          response: { 201: AuthResponse, ...errorResponses(400, 409, 429) },
        },
      },
      async (request, reply) => send(reply, 201, await service.signupClinic(request.body, request.ip)),
    )

    app.post(
      '/auth/activate',
      {
        schema: {
          tags: ['auth'],
          summary: 'Set a password from a clinic invite link and log in',
          body: ActivateBody,
          response: { 200: AuthResponse, ...errorResponses(400) },
        },
      },
      async (request, reply) => send(reply, 200, await service.activate(request.body)),
    )

    app.post(
      '/auth/role',
      {
        preHandler: requireAuth,
        schema: {
          tags: ['auth'],
          summary: 'Switch the session to another role this account holds (vet ⇄ admin)',
          security: [{ bearerAuth: [] }],
          body: SwitchRoleBody,
          response: { 200: AuthResponse, ...errorResponses(400, 401, 403) },
        },
      },
      async (request, reply) =>
        send(reply, 200, await service.switchRole(request.user.sub, request.body.role)),
    )

    app.post(
      '/auth/login',
      {
        schema: {
          tags: ['auth'],
          summary: 'Log in as owner/vet (with clinicSlug) or admin (without)',
          body: LoginBody,
          response: { 200: AuthResponse, ...errorResponses(400, 401) },
        },
      },
      async (request, reply) => send(reply, 200, await service.login(request.body)),
    )

    app.post(
      '/auth/refresh',
      {
        schema: {
          tags: ['auth'],
          summary: 'Exchange the refresh cookie for a new access token; 204 when there is no session',
          response: { 200: AuthResponse, 204: NoBody, ...errorResponses(401) },
        },
      },
      async (request, reply) => {
        const refreshToken = request.cookies[REFRESH_COOKIE]
        if (!refreshToken) return reply.status(204).send()
        return send(reply, 200, await service.refresh(refreshToken))
      },
    )

    app.post(
      '/auth/logout',
      {
        schema: { tags: ['auth'], summary: 'Clear the refresh cookie', response: { 200: LogoutResponse } },
      },
      async (_request, reply) => {
        reply.clearCookie(REFRESH_COOKIE, cookieBase)
        return { ok: true as const }
      },
    )

    app.get(
      '/me',
      {
        preHandler: requireAuth,
        schema: {
          tags: ['auth'],
          summary: 'Profile of the authenticated user',
          security: [{ bearerAuth: [] }],
          response: { 200: MeResponse, ...errorResponses(401) },
        },
      },
      async (request) => service.me(request.user.sub, request.user.role),
    )

    app.patch(
      '/me',
      {
        preHandler: requireAuth,
        schema: {
          tags: ['auth'],
          summary: 'Update the name, and for pet owners the phone, of the authenticated user',
          security: [{ bearerAuth: [] }],
          body: UpdateProfileBody,
          response: { 200: MeResponse, ...errorResponses(400, 401) },
        },
      },
      async (request) => service.updateProfile(request.user.sub, request.body, request.user.role),
    )

    app.post(
      '/me/password',
      {
        preHandler: requireAuth,
        schema: {
          tags: ['auth'],
          summary: 'Change the password; every other session ends and this one gets new tokens',
          security: [{ bearerAuth: [] }],
          body: ChangePasswordBody,
          response: { 200: AuthResponse, ...errorResponses(400, 401) },
        },
      },
      async (request, reply) => {
        const result = await service.changePassword(request.user.sub, request.body, request.user.role)
        request.server.activeUsers.forget(request.user.sub)
        return send(reply, 200, result)
      },
    )
  }
}
