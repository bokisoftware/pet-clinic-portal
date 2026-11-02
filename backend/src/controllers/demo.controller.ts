import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  REFRESH_COOKIE,
  refreshCookieOptions,
  requireAuth,
  sendSession,
  type TokenService,
} from '../common/auth.js';
import { clientIp } from '../common/client-ip.js';
import { ForbiddenError } from '../common/errors.js';
import { ipGroup } from '../common/ip-group.js';
import { AuthResponse, LogoutResponse } from '../schemas/auth.schema.js';
import { errorResponses, secured } from '../schemas/common.schema.js';
import {
  DemoConfigResponse,
  DemoSessionResponse,
  SandboxEventsResponse,
  SaveTutorialBody,
  ScenarioProgressResponse,
  StartDemoBody,
  SwitchDemoRoleBody,
  TutorialParams,
  TutorialProgress,
} from '../schemas/demo.schema.js';
import type { AiBudgetService } from '../services/ai-budget.service.js';
import type { AuthResult, AuthService } from '../services/auth.service.js';
import type { DemoService } from '../services/demo.service.js';

export type DemoControllerDeps = {
  demo: DemoService;
  budget: AiBudgetService;
  auth: AuthService;
  tokens: TokenService;
  cookieSecure: boolean;
  ipSalt: string;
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
          tags: ['demo'],
          summary: 'Lease a private sandbox clinic for about two hours and sign in as its vet',
          body: StartDemoBody,
          response: { 201: AuthResponse, ...errorResponses(400, 403, 429, 503) },
        },
      },
      async (request, reply) => {
        const ip = clientIp(request, deps.trustCloudflare);
        const started = await deps.demo.start(ip, ipGroup(ip, deps.ipSalt), request.body.turnstileToken);
        return send(reply, 201, await deps.auth.issueDemo(started.userId, started.sessionId));
      },
    );

    app.post(
      '/switch',
      {
        preHandler: requireAuth,
        schema: {
          tags: ['demo'],
          summary: "Switch between the sandbox's vet and its pet owner",
          ...secured,
          body: SwitchDemoRoleBody,
          response: { 200: AuthResponse, ...errorResponses(400, 401, 403) },
        },
      },
      async (request, reply) => {
        const sessionId = demoSession(request);
        const userId = await deps.demo.userFor(sessionId, request.body.role);
        return send(reply, 200, await deps.auth.issueDemo(userId, sessionId));
      },
    );

    app.post(
      '/end',
      {
        preHandler: requireAuth,
        schema: {
          tags: ['demo'],
          summary: 'End the visitor’s session now and hand the sandbox back to the pool',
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
          tags: ['demo'],
          summary: 'The visitor’s sandbox: clinic, lease expiry, nightly reset and AI requests left',
          ...secured,
          response: { 200: DemoSessionResponse, ...errorResponses(401, 403) },
        },
      },
      async (request) => {
        const sessionId = demoSession(request);
        const info = await deps.demo.info(sessionId);
        const group = ipGroup(clientIp(request, deps.trustCloudflare), deps.ipSalt);
        const left = await deps.budget.left(sessionId, group);
        return { ...info, aiCallsLeft: left.calls, aiExhausted: left.exhausted };
      },
    );

    app.get(
      '/scenarios',
      {
        preHandler: requireAuth,
        schema: {
          tags: ['demo'],
          summary: 'Which guided-scenario steps the sandbox data shows as done since the session started',
          ...secured,
          response: { 200: ScenarioProgressResponse, ...errorResponses(401, 403) },
        },
      },
      async (request) => deps.demo.scenarios(demoSession(request)),
    );

    app.get(
      '/events',
      {
        preHandler: requireAuth,
        schema: {
          tags: ['demo'],
          summary:
            "The sandbox clinic's most recent outbox events: type, topic, time, delivery state and trace id",
          ...secured,
          response: { 200: SandboxEventsResponse, ...errorResponses(401, 403) },
        },
      },
      async (request) => ({ items: await deps.demo.events(demoSession(request)) }),
    );

    app.put(
      '/tutorial/:portal',
      {
        preHandler: requireAuth,
        schema: {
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
