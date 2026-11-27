import type { FastifyInstance, FastifyRequest } from 'fastify';
import { DEMO_BLOCKED, DEMO_UPLOADS_OFF } from '../../common/auth/actor.js';
import { bearerToken, type Role, type TokenService } from '../../common/auth/auth.js';
import { clientIp } from '../../common/http/client-ip.js';
import { DemoSessionEndedError, errorMessage, ForbiddenError } from '../../common/http/errors.js';
import { ipGroup } from '../../common/http/ip-group.js';
import { currentContext, runInContext } from '../../common/http/request-context.js';

export type DemoGuardOptions = {
  tokens: TokenService;
  isLive: (sessionId: string) => Promise<boolean>;
  isOpen?: (sessionId: string) => Promise<boolean>;
  mark?: (sessionId: string, key: string) => Promise<void>;
  ipSalt: string;
  trustCloudflare: boolean;
};

export const AI_FALLBACK_HEADER = 'x-ai-fallback';

const UPLOADS = new Set(['PUT /api/v1/pets/:id/photo', 'POST /api/v1/conversations/:id/images']);

const BLOCKED_FOR_DEMO = new Set([
  'POST /api/v1/me/password',
  'POST /api/v1/auth/role',
  'POST /api/v1/clinics',
  'POST /api/v1/clinics/:id/deactivate',
  'POST /api/v1/clinics/:id/staff/:userId/deactivate',
  'POST /api/v1/admin/administrators',
  'DELETE /api/v1/admin/administrators/:id',
  'POST /api/v1/admin/knowledge',
  'PATCH /api/v1/admin/knowledge/:id',
]);

const BACKGROUND_REQUESTS = new Set([
  'GET /api/v1/demo/session',
  'GET /api/v1/demo/scenarios',
  'GET /api/v1/notifications/unread-count',
  'GET /api/v1/conversations/unread-count',
]);

export const DEMO_ACTIVITY: Partial<Record<Role, Record<string, string>>> = {
  admin: {
    'GET /api/v1/admin/clinics/:id/briefing': 'admin.briefing',
    'POST /api/v1/admin/ask': 'admin.asked',
    'POST /api/v1/campaigns/draft': 'admin.campaign.drafted',
    'GET /api/v1/clinics/:id/team': 'admin.team',
    'PATCH /api/v1/clinics/:id': 'admin.settings',
  },
};

function changesManagers(request: FastifyRequest): boolean {
  const body = request.body;
  return (
    request.method === 'PATCH' &&
    request.routeOptions.url === '/api/v1/clinics/:id/staff/:userId' &&
    typeof body === 'object' &&
    body !== null &&
    'isManager' in body
  );
}

function routeKey(request: FastifyRequest): string {
  return `${request.method} ${request.routeOptions.url}`;
}

export function registerDemoGuard(app: FastifyInstance, options: DemoGuardOptions): void {
  const demoCallers = new WeakMap<FastifyRequest, { sessionId: string; role: Role }>();

  app.addHook('onRequest', (request, _reply, done) => {
    let demoSessionId: string | null = null;
    const token = bearerToken(request.headers.authorization);
    if (token !== undefined)
      try {
        const user = options.tokens.verifyAccess(token);
        demoSessionId = user.demo ?? null;
        if (demoSessionId !== null) demoCallers.set(request, { sessionId: demoSessionId, role: user.role });
      } catch {
        demoSessionId = null;
      }
    const group = ipGroup(clientIp(request, options.trustCloudflare), options.ipSalt);
    runInContext({ demoSessionId, ipGroup: group, aiFallback: false }, done);
  });

  app.addHook('preHandler', async (request) => {
    const sessionId = currentContext()?.demoSessionId;
    if (!sessionId) return;
    const background = options.isOpen !== undefined && BACKGROUND_REQUESTS.has(routeKey(request));
    const live = background ? await options.isOpen?.(sessionId) : await options.isLive(sessionId);
    if (!live) throw new DemoSessionEndedError();
    if (UPLOADS.has(routeKey(request))) throw new ForbiddenError(DEMO_UPLOADS_OFF);
    if (BLOCKED_FOR_DEMO.has(routeKey(request)) || changesManagers(request))
      throw new ForbiddenError(DEMO_BLOCKED);
  });

  app.addHook('onSend', async (_request, reply, payload) => {
    if (currentContext()?.aiFallback) reply.header(AI_FALLBACK_HEADER, 'budget');
    return payload;
  });

  app.addHook('onResponse', async (request, reply) => {
    const mark = options.mark;
    const caller = demoCallers.get(request);
    if (!mark || caller === undefined || reply.statusCode >= 300) return;
    const key = DEMO_ACTIVITY[caller.role]?.[routeKey(request)];
    if (key === undefined) return;
    await mark(caller.sessionId, key).catch((error: unknown) => {
      request.log.warn({ err: errorMessage(error), key }, 'demo activity not recorded');
    });
  });
}
