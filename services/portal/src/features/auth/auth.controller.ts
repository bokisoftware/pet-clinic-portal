import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type { FastifyReply } from 'fastify';
import {
  REFRESH_COOKIE,
  refreshCookieOptions,
  requireAuth,
  sendSession,
  type TokenService,
} from '../../common/auth/auth.js';
import {
  ActivateBody,
  LoginLinkBody,
  VerifyEmailBody,
  ChangeEmailBody,
  ForgotPasswordBody,
  AuthResponse,
  LoginLinkSentResponse,
  ChangePasswordBody,
  LoginBody,
  LogoutResponse,
  MeResponse,
  RegisterBody,
  SwitchRoleBody,
  SignupBody,
  UpdateProfileBody,
} from './auth.schema.js';
import { clientIp } from '../../common/http/client-ip.js';
import { errorResponses, NoBody, secured } from '../../common/schema.js';
import type { AuthServices } from './auth.services.js';
import type { AuthResult } from './auth.types.js';

export function authController(
  service: AuthServices,
  tokens: TokenService,
  { cookieSecure, trustCloudflare }: { cookieSecure: boolean; trustCloudflare: boolean },
): FastifyPluginAsyncTypebox {
  const cookie = { secure: cookieSecure, maxAgeSeconds: tokens.refreshTtlSeconds };
  const send = (reply: FastifyReply, status: number, result: AuthResult) =>
    sendSession(reply, status, result, cookie);

  const created = (reply: FastifyReply, result: AuthResult | null) =>
    result ? send(reply, 201, result) : reply.code(202).send({ emailed: true as const });

  return async (app) => {
    app.post(
      '/auth/register',
      {
        schema: {
          operationId: 'registerOwner',
          tags: ['auth'],
          summary: 'Register an owner account at a clinic',
          body: RegisterBody,
          response: { 201: AuthResponse, 202: LoginLinkSentResponse, ...errorResponses(400, 409) },
        },
      },
      async (request, reply) => created(reply, await service.registration.register(request.body)),
    );

    app.post(
      '/auth/signup',
      {
        schema: {
          operationId: 'signUpClinic',
          tags: ['auth'],
          summary: 'Create a clinic and its first vet, who manages it',
          body: SignupBody,
          response: { 201: AuthResponse, 202: LoginLinkSentResponse, ...errorResponses(400, 409, 429) },
        },
      },
      async (request, reply) =>
        created(
          reply,
          await service.registration.signupClinic(request.body, clientIp(request, trustCloudflare)),
        ),
    );

    app.post(
      '/auth/forgot',
      {
        schema: {
          operationId: 'forgotPassword',
          tags: ['auth'],
          summary:
            'Email a link that sets a new password (valid one hour). Always answers 204, whether or not the account exists',
          body: ForgotPasswordBody,
          response: { 204: NoBody, ...errorResponses(400) },
        },
      },
      async (request, reply) => {
        await service.login.forgotPassword(request.body);
        return reply.status(204).send();
      },
    );

    app.post(
      '/auth/link',
      {
        schema: {
          operationId: 'sendLoginLink',
          tags: ['auth'],
          summary:
            'Email a single-use login link (valid 15 minutes). Always answers 204, whether or not the account exists',
          body: ForgotPasswordBody,
          response: { 204: NoBody, ...errorResponses(400) },
        },
      },
      async (request, reply) => {
        await service.login.sendLoginLink(request.body);
        return reply.status(204).send();
      },
    );

    app.post(
      '/auth/link/login',
      {
        schema: {
          operationId: 'loginWithLink',
          tags: ['auth'],
          summary: 'Log in with the token from an emailed login link',
          body: LoginLinkBody,
          response: { 200: AuthResponse, ...errorResponses(400) },
        },
      },
      async (request, reply) => send(reply, 200, await service.login.loginWithLink(request.body.token)),
    );

    app.post(
      '/auth/activate',
      {
        schema: {
          operationId: 'activateAccount',
          tags: ['auth'],
          summary: 'Set a password from a clinic invite link and log in',
          body: ActivateBody,
          response: { 200: AuthResponse, ...errorResponses(400) },
        },
      },
      async (request, reply) => send(reply, 200, await service.login.activate(request.body)),
    );

    app.post(
      '/auth/role',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'switchRole',
          tags: ['auth'],
          summary: 'Switch the session to another role this account holds (vet ⇄ admin)',
          ...secured,
          body: SwitchRoleBody,
          response: { 200: AuthResponse, ...errorResponses(400, 401, 403) },
        },
      },
      async (request, reply) =>
        send(reply, 200, await service.sessions.switchRole(request.user, request.body.role)),
    );

    app.post(
      '/auth/login',
      {
        schema: {
          operationId: 'logIn',
          tags: ['auth'],
          summary: 'Log in as owner/vet (with clinicSlug) or admin (without)',
          body: LoginBody,
          response: { 200: AuthResponse, ...errorResponses(400, 401) },
        },
      },
      async (request, reply) => send(reply, 200, await service.login.login(request.body)),
    );

    app.post(
      '/auth/refresh',
      {
        schema: {
          operationId: 'refreshSession',
          tags: ['auth'],
          summary: 'Exchange the refresh cookie for a new access token; 204 when there is no session',
          response: { 200: AuthResponse, 204: NoBody, ...errorResponses(401) },
        },
      },
      async (request, reply) => {
        const refreshToken = request.cookies[REFRESH_COOKIE];
        if (!refreshToken) return reply.status(204).send();
        return send(reply, 200, await service.sessions.refresh(refreshToken));
      },
    );

    app.post(
      '/auth/logout',
      {
        schema: {
          operationId: 'logOut',
          tags: ['auth'],
          summary: 'Clear the refresh cookie',
          response: { 200: LogoutResponse },
        },
      },
      async (_request, reply) => {
        reply.clearCookie(REFRESH_COOKIE, refreshCookieOptions(cookieSecure));
        return { ok: true as const };
      },
    );

    app.get(
      '/me',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'getMe',
          tags: ['auth'],
          summary: 'Profile of the authenticated user',
          ...secured,
          response: { 200: MeResponse, ...errorResponses(401) },
        },
      },
      async (request) => service.sessions.me(request.user.sub, request.user.role, request.user.demo),
    );

    app.patch(
      '/me',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'updateMe',
          tags: ['auth'],
          summary: 'Update the name, and for pet owners the phone, of the authenticated user',
          ...secured,
          body: UpdateProfileBody,
          response: { 200: MeResponse, ...errorResponses(400, 401) },
        },
      },
      async (request) =>
        service.profile.updateProfile(request.user.sub, request.body, request.user.role, request.user.demo),
    );

    app.post(
      '/auth/verify',
      {
        schema: {
          operationId: 'verifyEmail',
          tags: ['auth'],
          summary: 'Confirm an email address with the link that was sent to it',
          body: VerifyEmailBody,
          response: { 204: NoBody, ...errorResponses(400) },
        },
      },
      async (request, reply) => {
        await service.registration.verifyEmail(request.body.token);
        return reply.status(204).send();
      },
    );

    app.post(
      '/me/verification',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'resendVerification',
          tags: ['auth'],
          summary: 'Send the email confirmation link again',
          ...secured,
          body: NoBody,
          response: { 204: NoBody, ...errorResponses(401) },
        },
      },
      async (request, reply) => {
        await service.registration.resendVerification(request.user.sub);
        return reply.status(204).send();
      },
    );

    app.post(
      '/me/email',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'changeEmail',
          tags: ['auth'],
          summary: 'Change my email address, confirmed with my current password',
          ...secured,
          body: ChangeEmailBody,
          response: { 200: MeResponse, ...errorResponses(400, 401, 403, 409) },
        },
      },
      async (request) =>
        service.profile.changeEmail(request.user.sub, request.body, request.user.role, request.user.demo),
    );

    app.post(
      '/me/password',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'changePassword',
          tags: ['auth'],
          summary: 'Change the password; every other session ends and this one gets new tokens',
          ...secured,
          body: ChangePasswordBody,
          response: { 200: AuthResponse, ...errorResponses(400, 401) },
        },
      },
      async (request, reply) => {
        const result = await service.profile.changePassword(
          request.user.sub,
          request.body,
          request.user.role,
          request.user.demo,
        );
        request.server.activeUsers.forget(request.user.sub);
        return send(reply, 200, result);
      },
    );
  };
}
