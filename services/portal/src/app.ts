import multipart, { ajvFilePlugin } from '@fastify/multipart';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { type FastifyPluginAsyncTypebox, type TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { sql } from 'drizzle-orm';
import Fastify, {
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
  type FastifyServerOptions,
} from 'fastify';
import { ActiveUsers } from './common/limits/active-users.js';
import { jwtPlugin } from './common/auth/auth.js';
import { UploadScanner } from './common/http/upload-scan.js';
import type { Config } from './common/config.js';
import { registerDemoGuard } from './features/demo/demo-guard.js';
import { createErrorTracker, type ErrorTracker } from './common/observability/error-tracking.js';
import { createErrorHandler, notFoundHandler } from './common/http/errors.js';
import { hoistNamedSchemas } from './common/http/openapi.js';
import { buildLoggerOptions } from './common/observability/logger.js';
import { registerMetrics } from './common/observability/metrics.js';
import { SocketIoPublisher } from './common/realtime/socket-io.publisher.js';
import { socketPlugin } from './common/realtime/socket.plugin.js';
import { utcDateIso } from './common/time.js';
import { MAX_UPLOAD_BYTES } from './common/http/upload.js';
import { adminController } from './features/admin/admin.controller.js';
import { knowledgeController } from './features/knowledge/knowledge.controller.js';
import { analyticsController } from './features/analytics/analytics.controller.js';
import { administratorsController } from './features/administrators/administrators.controller.js';
import { appointmentsController } from './features/appointments/appointments.controller.js';
import { assistantController } from './features/assistant/assistant.controller.js';
import { authController } from './features/auth/auth.controller.js';
import { signInController } from './features/auth/sign-in.controller.js';
import { briefingController } from './features/briefing/briefing.controller.js';
import { campaignsController } from './features/campaigns/campaigns.controller.js';
import { clientsController } from './features/clients/clients.controller.js';
import { clinicsController } from './features/clinics/clinics.controller.js';
import { conversationsController } from './features/messaging/messaging.controller.js';
import { demoController } from './features/demo/demo.controller.js';
import { internalController } from './features/internal/internal.controller.js';
import { medicationsController } from './features/medications/medications.controller.js';
import { metaController } from './features/meta/meta.controller.js';
import { notificationsController } from './features/notifications/notifications.controller.js';
import { aiSettingsController } from './features/ai-settings/ai-settings.controller.js';
import { registerAiGate } from './features/ai-settings/ai-gate.js';
import { patientsController } from './features/pets/patients.controller.js';
import { petsController } from './features/pets/pets.controller.js';
import { recordsController } from './features/records/records.controller.js';
import { startEventPlatform } from './jobs/event-platform.js';
import { startScheduler } from './jobs/scheduler.js';
import { HealthResponse } from './common/schema.js';
import { logRequests, requestIdOf } from './common/observability/request-log.js';

import { buildDeps, schedulerDeps, type DepOverrides, type Deps } from './deps.js';

export type BuildOptions = {
  config: Config;
  overrides?: DepOverrides;
  errorTracker?: ErrorTracker;
  realtimeFanout?: boolean;
};

declare module 'fastify' {
  interface FastifyInstance {
    deps: Deps;
  }
}

type AjvPlugin = Extract<
  NonNullable<NonNullable<FastifyServerOptions['ajv']>['plugins']>[number],
  (...args: never[]) => unknown
>;
const filePlugin: AjvPlugin = (ajv) => {
  ajvFilePlugin(ajv);
  return ajv;
};

function createServer(config: Config) {
  return Fastify({
    logger: buildLoggerOptions(config, {
      ipSalt: config.demo.ipSalt,
      trustCloudflare: config.demo.trustCfIp,
    }),
    disableRequestLogging: true,
    genReqId: requestIdOf,
    trustProxy: config.trustProxy,
    ajv: {
      customOptions: { removeAdditional: false, coerceTypes: 'array', allErrors: true, discriminator: true },
      plugins: [filePlugin],
    },
  }).withTypeProvider<TypeBoxTypeProvider>();
}

async function registerPlugins(app: FastifyInstance, opts: BuildOptions): Promise<void> {
  logRequests(app);
  await app.register(jwtPlugin, opts.config.jwt);
  await app.register(multipart, {
    attachFieldsToBody: true,
    limits: { files: 1, fileSize: MAX_UPLOAD_BYTES, fields: 2, fieldSize: 1024 },
  });
  await app.register(socketPlugin, {
    jwt: opts.config.jwt,
    fanoutDatabaseUrl: opts.realtimeFanout ? opts.config.databaseUrl : undefined,
    demoOpen: (sessionId) => app.deps.services.demo.isOpen(sessionId),
  });
  await app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: { title: 'Pet Portal API', version: '1.0.0' },
      components: {
        securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      },
    },
    transformObject: (documentObject) =>
      'openapiObject' in documentObject
        ? hoistNamedSchemas(documentObject.openapiObject)
        : documentObject.swaggerObject,
  });
  await app.register(swaggerUi, { routePrefix: '/api/docs' });
}

function registerHealth(app: FastifyInstance, deps: Deps): void {
  const healthHandler = async (_request: FastifyRequest, reply: FastifyReply) => {
    try {
      await deps.db.execute(sql`select 1`);
    } catch (err) {
      app.log.warn({ err }, 'health: database check failed');
      return reply.status(503).send({ status: 'fail' as const, db: 'fail' as const });
    }
    return { status: 'ok' as const, db: 'ok' as const };
  };
  for (const url of ['/api/v1/health', '/health'])
    app.get(
      url,
      { schema: { hide: true, response: { 200: HealthResponse, 503: HealthResponse } } },
      healthHandler,
    );
}

async function registerControllers(
  app: FastifyInstance,
  { services, tokens }: Deps,
  config: Config,
): Promise<void> {
  const scanner = new UploadScanner(config.uploadScanUrl);
  const routes: [FastifyPluginAsyncTypebox, string][] = [
    [
      demoController({
        demo: services.demo,
        visits: services.demoVisits,
        tokens,
        cookieSecure: config.cookieSecure,
        trustCloudflare: config.demo.trustCfIp,
      }),
      '/api/v1/demo',
    ],
    [metaController(), '/api/v1/meta'],
    [
      authController(services.auth, tokens, {
        cookieSecure: config.cookieSecure,
        trustCloudflare: config.demo.trustCfIp,
      }),
      '/api/v1',
    ],
    [
      signInController(services.signIn, {
        secure: config.cookieSecure,
        maxAgeSeconds: tokens.refreshTtlSeconds,
      }),
      '/api/v1',
    ],
    [clinicsController(services.clinics), '/api/v1/clinics'],
    [clientsController(services.clients), '/api/v1/clients'],
    [medicationsController(services.medications), '/api/v1/medications'],
    [conversationsController(services.messaging, scanner), '/api/v1/conversations'],
    [internalController(services.reports, services.campaigns), '/api/v1/internal'],
    [petsController(services.pets, services.petPhotos, scanner), '/api/v1/pets'],
    [patientsController(services.pets, services.petPhotos, services.visits), '/api/v1/patients'],
    [recordsController(services.records), '/api/v1'],
    [appointmentsController(services.appointments, services.visits), '/api/v1/appointments'],
    [notificationsController(services.notifications), '/api/v1/notifications'],
    [aiSettingsController(services.aiSettings), '/api/v1/ai/settings'],
    [administratorsController(services.administrators), '/api/v1/admin/administrators'],
    [briefingController(services.briefing), '/api/v1/admin'],
    [adminController(services.admin), '/api/v1/admin'],
    [analyticsController(services.analytics), '/api/v1/admin/analytics'],
    [assistantController(services.assistant), '/api/v1'],
    [campaignsController(services.campaigns), '/api/v1/campaigns'],
    [knowledgeController(services.admin), '/api/v1/articles'],
  ];
  for (const [controller, prefix] of routes) await app.register(controller, { prefix });
}

function startBackgroundWork(app: FastifyInstance, deps: Deps, config: Config): void {
  if (config.events.enabled) {
    const stop = startEventPlatform(
      { outbox: deps.repos.outbox, platformEvents: deps.services.platformEvents },
      config.events,
      app.log,
    );
    app.addHook('onClose', async () => stop());
  }
  if (config.jobsEnabled) {
    const stop = startScheduler(schedulerDeps(deps), config, app.log);
    app.addHook('onClose', async () => stop());
  }
}

export async function buildApp(opts: BuildOptions): Promise<FastifyInstance> {
  const app = createServer(opts.config);
  await registerPlugins(app, opts);
  const errorTracker = opts.errorTracker ?? createErrorTracker(opts.config.errorTracking);
  app.setErrorHandler(createErrorHandler(errorTracker.report));
  app.setNotFoundHandler(notFoundHandler);

  const deps = buildDeps(opts.config, {
    ...opts.overrides,
    publisher: opts.overrides?.publisher ?? new SocketIoPublisher(app.io),
  });
  app.decorate('deps', deps);
  registerMetrics({
    outboxPending: () => deps.repos.outbox.countPending(),
    aiToday: () => deps.repos.demo.dailySpend(utcDateIso(deps.clock.now())),
  });
  app.decorate(
    'activeUsers',
    new ActiveUsers(async (userId) => {
      const user = await deps.repos.users.findById(userId);
      return user?.isActive === true ? user.tokenVersion : null;
    }, deps.clock),
  );
  app.addHook('onClose', async () => {
    await deps.services.demo.idle();
    await errorTracker.flush();
    await deps.closeDb();
  });
  registerHealth(app, deps);
  if (opts.config.demo.enabled)
    registerDemoGuard(app, {
      tokens: deps.tokens,
      isLive: (sessionId) => deps.services.demo.isLive(sessionId),
      isOpen: (sessionId) => deps.services.demo.isOpen(sessionId),
      mark: (sessionId, key) => deps.services.demo.mark(sessionId, key),
      ipSalt: opts.config.demo.ipSalt,
      trustCloudflare: opts.config.demo.trustCfIp,
    });
  registerAiGate(app, { tokens: deps.tokens, settings: deps.services.aiSettings });
  await registerControllers(app, deps, opts.config);
  startBackgroundWork(app, deps, opts.config);
  return app;
}
