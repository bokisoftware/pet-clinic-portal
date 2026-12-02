import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  REFRESH_COOKIE,
  refreshCookieOptions,
  requireAuth,
  sendSession,
  type TokenService,
} from '../../common/auth/auth.js';
import { clientIp } from '../../common/http/client-ip.js';
import { ForbiddenError } from '../../common/http/errors.js';
import { AuthResponse, LogoutResponse } from '../auth/auth.schema.js';
import { errorResponses, secured } from '../../common/schema.js';
import {
  DemoConfigResponse,
  DemoSessionResponse,
  SaveTutorialBody,
  ScenarioProgressResponse,
  StartDemoBody,
  SwitchDemoRoleBody,
  TutorialParams,
  TutorialProgress,
} from './demo.schema.js';
import type { AuthResult } from '../auth/auth.types.js';
import type { DemoVisitService } from './demo-visit.service.js';
import type { DemoService } from './demo.service.js';

export type DemoControllerDeps = {
  demo: DemoService;
  visits: DemoVisitService;
  tokens: TokenService;
  cookieSecure: boolean;
  trustCloudflare: boolean;
};

function demoSession(request: FastifyRequest): string {
  const sessionId = request.user.demo;
  if (sessionId === undefined) throw new ForbiddenError('This is only for demo sessions');
  return sessionId;
}

export function demoController(deps: DemoControllerDeps): FastifyPluginAsyncTypebox {
  const cookie = { secure: deps.cookieSecure, maxAgeSeconds: deps.tokens.refreshTtlSeconds };
  const send = (reply: FastifyReply, status: number, result: AuthResult) =>
    sendSession(reply, status, result, cookie);

  return async (app) => {
    app.get(
      '/config',
      {
        schema: {
          operationId: 'getDemoConfig',
          tags: ['demo'],
          summary: 'Whether this server runs the public demo, and the human-check site key',
          response: { 200: DemoConfigResponse },
        },
      },
      async () => deps.demo.publicConfig(),
    );

    app.post(
      '/start',
      {
        schema: {
          operationId: 'startDemo',
          tags: ['demo'],
          summary: 'Lease a private sandbox clinic for about two hours and sign in as its vet',
          body: StartDemoBody,
          response: { 201: AuthResponse, ...errorResponses(400, 403, 429, 503) },
        },
      },
      async (request, reply) =>
        send(
          reply,
          201,
          await deps.visits.start(clientIp(request, deps.trustCloudflare), request.body.turnstileToken),
        ),
    );

    app.post(
      '/switch',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'switchDemoRole',
          tags: ['demo'],
          summary:
            "Switch between the sandbox's vet, its pet owner and its manager acting as an administrator of the sandbox clinic only",
          ...secured,
          body: SwitchDemoRoleBody,
          response: { 200: AuthResponse, ...errorResponses(400, 401, 403) },
        },
      },
      async (request, reply) =>
        send(reply, 200, await deps.visits.switchRole(demoSession(request), request.body.role)),
    );

    app.post(
      '/end',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'endDemo',
          tags: ['demo'],
          summary: "End the visitor's session now and hand the sandbox back to the pool",
          ...secured,
          response: { 200: LogoutResponse, ...errorResponses(401, 403) },
        },
      },
      async (request, reply) => {
        await deps.demo.end(demoSession(request));
        reply.clearCookie(REFRESH_COOKIE, refreshCookieOptions(deps.cookieSecure));
        return { ok: true as const };
      },
    );

    app.get(
      '/session',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'getDemoSession',
          tags: ['demo'],
          summary: "The visitor's sandbox: clinic, lease expiry, nightly reset and AI requests left",
          ...secured,
          response: { 200: DemoSessionResponse, ...errorResponses(401, 403) },
        },
      },
      async (request) => deps.visits.session(demoSession(request), clientIp(request, deps.trustCloudflare)),
    );

    app.get(
      '/scenarios',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'getDemoScenarioProgress',
          tags: ['demo'],
          summary: 'Which guided-scenario steps the sandbox data shows as done since the session started',
          ...secured,
          response: { 200: ScenarioProgressResponse, ...errorResponses(401, 403) },
        },
      },
      async (request) => deps.demo.scenarios(demoSession(request)),
    );

    app.put(
      '/tutorial/:portal',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'saveDemoTutorial',
          tags: ['demo'],
          summary: 'Remember that the visitor finished or skipped a portal tour; null restarts it',
          ...secured,
          params: TutorialParams,
          body: SaveTutorialBody,
          response: { 200: TutorialProgress, ...errorResponses(400, 401, 403) },
        },
      },
      async (request) =>
        deps.demo.saveTutorial(demoSession(request), request.params.portal, request.body.state),
    );
  };
}
