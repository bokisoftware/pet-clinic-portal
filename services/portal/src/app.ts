import multipart, { ajvFilePlugin } from '@fastify/multipart';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { type TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { sql } from 'drizzle-orm';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { ActiveUsers } from './common/limits/active-users.js';
import { BudgetedProvider } from './common/ai/budgeted.provider.js';
import { createProvider } from './common/ai/create-provider.js';
import type { ModelProvider } from './common/ai/provider.js';
import { FakeProvider } from './common/ai/providers/fake.provider.js';
import { jwtPlugin, TokenService } from './common/auth/auth.js';
import { BillingHttpClient, type InvoiceSource } from './common/clients/billing-client.js';
import type { Config } from './common/config.js';
import { registerDemoGuard } from './features/demo/demo-guard.js';
import { createErrorTracker, type ErrorTracker } from './common/observability/error-tracking.js';
import { createErrorHandler, errorMessage, notFoundHandler } from './common/http/errors.js';
import { hoistNamedSchemas } from './common/http/openapi.js';
import { InsightsHttpClient, type ClinicInsightsSource } from './common/clients/insights-client.js';
import { buildLoggerOptions, createLogger } from './common/observability/logger.js';
import { registerMetrics } from './common/observability/metrics.js';
import { NoopPublisher, type NotificationPublisher } from './common/realtime/publisher.js';
import { SocketIoPublisher } from './common/realtime/socket-io.publisher.js';
import { socketPlugin } from './common/realtime/socket.plugin.js';
import { currentContext } from './common/http/request-context.js';
import { systemClock, utcDateIso, type Clock } from './common/time.js';
import { NoHumanCheck, TurnstileCheck } from './features/demo/turnstile.js';
import { MAX_UPLOAD_BYTES } from './common/http/upload.js';
import { adminController } from './features/admin/admin.controller.js';
import { analyticsController } from './features/analytics/analytics.controller.js';
import { administratorsController } from './features/administrators/administrators.controller.js';
import { appointmentsController } from './features/appointments/appointments.controller.js';
import { assistantController } from './features/assistant/assistant.controller.js';
import { authController } from './features/auth/auth.controller.js';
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
import { patientsController } from './features/pets/patients.controller.js';
import { petsController } from './features/pets/pets.controller.js';
import { recordsController } from './features/records/records.controller.js';
import { createDb, type Db } from './db/connection.js';
import { AiUsageRepository } from './features/demo/ai-usage.repository.js';
import { AnalyticsRepository, type AnalyticsRepo } from './features/analytics/analytics.repository.js';
import {
  AppointmentsRepository,
  type AppointmentsRepo,
} from './features/appointments/appointments.repository.js';
import {
  CampaignAudienceRepository,
  type CampaignAudienceRepo,
} from './features/campaigns/campaign-audience.repository.js';
import { ClinicsRepository, type ClinicsRepo } from './features/clinics/clinics.repository.js';
import {
  ConversationsRepository,
  type ConversationsRepo,
} from './features/messaging/conversations.repository.js';
import { DemoRepository, type DemoRepo } from './features/demo/demo.repository.js';
import { KnowledgeRepository, type KnowledgeRepo } from './features/admin/knowledge.repository.js';
import {
  MedicationsRepository,
  type MedicationsRepo,
} from './features/medications/medications.repository.js';
import {
  NotificationsRepository,
  type NotificationsRepo,
} from './features/notifications/notifications.repository.js';
import { OutboxRepository } from './features/platform-events/outbox.repository.js';
import { OwnersRepository, type OwnersRepo } from './features/clients/owners.repository.js';
import { PetPhotosRepository, type PetPhotosRepo } from './features/pets/pet-photos.repository.js';
import { PetsRepository, type PetsRepo } from './features/pets/pets.repository.js';
import { RateLimitsRepository, type RateLimitsRepo } from './features/auth/rate-limits.repository.js';
import {
  AssistantConversationsRepository,
  type AssistantConversationsRepo,
} from './features/assistant/assistant-conversations.repository.js';
import {
  RecordExplanationsRepository,
  type RecordExplanationsRepo,
} from './features/records/record-explanations.repository.js';
import { RecordsRepository, type RecordsRepo } from './features/records/records.repository.js';
import { UsersRepository, type UsersRepo } from './features/auth/users.repository.js';
import { startEventPlatform } from './jobs/event-platform.js';
import { startScheduler, type SchedulerDeps } from './jobs/scheduler.js';
import { HealthResponse } from './common/schema.js';
import { AdminService } from './features/admin/admin.service.js';
import { AnalyticsService } from './features/analytics/analytics.service.js';
import { AdministratorsService } from './features/administrators/administrators.service.js';
import { AiBudgetService } from './features/demo/ai-budget.service.js';
import { AppointmentsService } from './features/appointments/appointments.service.js';
import { AssistantService } from './features/assistant/assistant.service.js';
import { AuthService } from './features/auth/auth.service.js';
import { BriefingService } from './features/briefing/briefing.service.js';
import { CampaignsService } from './features/campaigns/campaigns.service.js';
import { ClientsService } from './features/clients/clients.service.js';
import { ClinicsService } from './features/clinics/clinics.service.js';
import { DemoAccountsService } from './features/demo/demo-accounts.service.js';
import { DemoService } from './features/demo/demo.service.js';
import { MedicationsService } from './features/medications/medications.service.js';
import { MessagingService } from './features/messaging/messaging.service.js';
import { NotificationsService } from './features/notifications/notifications.service.js';
import { PetPhotosService } from './features/pets/pet-photos.service.js';
import { PetsService } from './features/pets/pets.service.js';
import { PlatformEventsService } from './features/platform-events/platform-events.service.js';
import { RecordsService } from './features/records/records.service.js';
import { ReportsService } from './features/internal/reports.service.js';
import { SCRIPTED_ANSWERS } from './scripted-answers.js';
import type { Static } from '@sinclair/typebox';

export type Repos = {
  users: UsersRepo;
  owners: OwnersRepo;
  clinics: ClinicsRepo;
  appointments: AppointmentsRepo;
  pets: PetsRepo;
  petPhotos: PetPhotosRepo;
  records: RecordsRepo;
  recordExplanations: RecordExplanationsRepo;
  assistantConversations: AssistantConversationsRepo;
  notifications: NotificationsRepo;
  knowledge: KnowledgeRepo;
  outbox: OutboxRepository;
  conversations: ConversationsRepo;
  medications: MedicationsRepo;
  demo: DemoRepo;
  rateLimits: RateLimitsRepo;
  analytics: AnalyticsRepo;
  campaignAudience: CampaignAudienceRepo;
};

export type Services = {
  demo: DemoService;
  demoAccounts: DemoAccountsService;
  aiBudget: AiBudgetService;
  auth: AuthService;
  clinics: ClinicsService;
  clients: ClientsService;
  messaging: MessagingService;
  medications: MedicationsService;
  reports: ReportsService;
  pets: PetsService;
  petPhotos: PetPhotosService;
  records: RecordsService;
  appointments: AppointmentsService;
  notifications: NotificationsService;
  admin: AdminService;
  analytics: AnalyticsService;
  administrators: AdministratorsService;
  briefing: BriefingService;
  assistant: AssistantService;
  platformEvents: PlatformEventsService;
  campaigns: CampaignsService;
};

export type Deps = {
  db: Db;
  closeDb: () => Promise<void>;
  clock: Clock;
  publisher: NotificationPublisher;
  provider: ModelProvider;
  tokens: TokenService;
  repos: Repos;
  services: Services;
};

export type DepOverrides = {
  clock?: Clock;
  publisher?: NotificationPublisher;
  provider?: ModelProvider;
  repos?: Partial<Repos>;
  invoices?: InvoiceSource;
  clinicInsights?: ClinicInsightsSource;
};

export function buildDeps(config: Config, overrides: DepOverrides = {}): Deps {
  const dbLog = createLogger(config, 'db');
  const { db, close } = createDb(config.databaseUrl, (error) =>
    dbLog.warn(
      { err: errorMessage(error) },
      'database connection lost; the pool reconnects on the next query',
    ),
  );
  const clock = overrides.clock ?? systemClock;
  const publisher = overrides.publisher ?? new NoopPublisher();
  const tokens = new TokenService(config.jwt);
  const usage = new AiUsageRepository(db);
  const usageLog = createLogger(config, 'ai-usage');
  const demoRepo = overrides.repos?.demo ?? new DemoRepository(db);
  const aiBudget = new AiBudgetService(demoRepo, config.demo.budgets, clock);
  const baseProvider =
    overrides.provider ??
    createProvider(config.ai, SCRIPTED_ANSWERS, (event) => {
      usage
        .record(utcDateIso(clock.now()), config.ai.provider, event)
        .catch((error: unknown) => usageLog.warn({ err: errorMessage(error) }, 'ai usage not recorded'));
    });
  const provider = config.demo.enabled
    ? new BudgetedProvider(baseProvider, new FakeProvider(SCRIPTED_ANSWERS), aiBudget, currentContext)
    : baseProvider;

  const repos: Repos = {
    users: overrides.repos?.users ?? new UsersRepository(db),
    owners: overrides.repos?.owners ?? new OwnersRepository(db),
    clinics: overrides.repos?.clinics ?? new ClinicsRepository(db),
    appointments: overrides.repos?.appointments ?? new AppointmentsRepository(db),
    pets: overrides.repos?.pets ?? new PetsRepository(db),
    petPhotos: overrides.repos?.petPhotos ?? new PetPhotosRepository(db),
    records: overrides.repos?.records ?? new RecordsRepository(db),
    recordExplanations: overrides.repos?.recordExplanations ?? new RecordExplanationsRepository(db),
    assistantConversations:
      overrides.repos?.assistantConversations ?? new AssistantConversationsRepository(db),
    notifications: overrides.repos?.notifications ?? new NotificationsRepository(db),
    knowledge: overrides.repos?.knowledge ?? new KnowledgeRepository(db),
    outbox: overrides.repos?.outbox ?? new OutboxRepository(db),
    conversations: overrides.repos?.conversations ?? new ConversationsRepository(db),
    medications: overrides.repos?.medications ?? new MedicationsRepository(db),
    demo: demoRepo,
    rateLimits: overrides.repos?.rateLimits ?? new RateLimitsRepository(db),
    analytics: overrides.repos?.analytics ?? new AnalyticsRepository(db),
    campaignAudience: overrides.repos?.campaignAudience ?? new CampaignAudienceRepository(db),
  };

  const notifications = new NotificationsService(
    repos.notifications,
    publisher,
    clock,
    createLogger(config, 'notifications'),
  );
  const invoices =
    overrides.invoices ??
    new BillingHttpClient(
      config.billingUrl,
      () => tokens.signService(),
      createLogger(config, 'billing-client'),
    );
  const clinicInsights =
    overrides.clinicInsights ??
    new InsightsHttpClient(
      config.insightsUrl,
      () => tokens.signService(),
      createLogger(config, 'insights-client'),
    );
  const demo = new DemoService(
    demoRepo,
    config.demo,
    config.demo.turnstileSecret
      ? new TurnstileCheck(config.demo.turnstileSecret, createLogger(config, 'turnstile'))
      : new NoHumanCheck(),
    clock,
    invoices,
    repos.outbox,
  );
  const services: Services = {
    demo,
    demoAccounts: new DemoAccountsService(config.demoAccounts),
    aiBudget,
    auth: new AuthService(repos.users, repos.owners, repos.clinics, tokens, clock, repos.rateLimits, {
      demoSessions: demo,
    }),
    clinics: new ClinicsService(
      repos.clinics,
      repos.users,
      repos.appointments,
      repos.pets,
      repos.owners,
      notifications,
      clock,
    ),
    clients: new ClientsService(repos.owners, repos.users, repos.clinics, clock),
    medications: new MedicationsService(repos.medications),
    reports: new ReportsService(
      repos.appointments,
      repos.clinics,
      repos.pets,
      repos.owners,
      repos.users,
      repos.records,
    ),
    messaging: new MessagingService(
      repos.conversations,
      repos.owners,
      repos.pets,
      repos.users,
      repos.clinics,
      repos.records,
      notifications,
      publisher,
      provider,
      clock,
      config.demo.enabled
        ? {
            delayMs: config.demo.replyDelayMs,
            schedule: (run, delayMs) => {
              setTimeout(run, delayMs).unref();
            },
          }
        : null,
      createLogger(config, 'messaging'),
    ),
    pets: new PetsService(repos.pets, repos.owners, repos.appointments, clock),
    petPhotos: new PetPhotosService(repos.pets, repos.owners, repos.petPhotos, clock),
    records: new RecordsService(
      repos.records,
      repos.pets,
      repos.owners,
      repos.recordExplanations,
      notifications,
      provider,
      clock,
      createLogger(config, 'records'),
    ),
    appointments: new AppointmentsService(
      repos.appointments,
      repos.pets,
      repos.users,
      repos.clinics,
      repos.owners,
      repos.records,
      notifications,
      provider,
      clock,
      createLogger(config, 'appointments'),
    ),
    notifications,
    administrators: new AdministratorsService(repos.users),
    admin: new AdminService(
      repos.clinics,
      repos.appointments,
      repos.pets,
      repos.knowledge,
      provider,
      clock,
      createLogger(config, 'admin'),
    ),
    assistant: new AssistantService(
      repos.pets,
      repos.owners,
      repos.assistantConversations,
      repos.records,
      repos.knowledge,
      repos.clinics,
      provider,
      clock,
      config.assistantDailyLimit,
      invoices,
      createLogger(config, 'assistant'),
    ),
    analytics: new AnalyticsService(
      repos.analytics,
      repos.clinics,
      invoices,
      provider,
      clock,
      createLogger(config, 'analytics'),
    ),
    briefing: new BriefingService(
      repos.clinics,
      repos.appointments,
      invoices,
      clinicInsights,
      provider,
      clock,
      createLogger(config, 'briefing'),
    ),
    platformEvents: new PlatformEventsService(
      notifications,
      repos.outbox,
      repos.pets,
      repos.owners,
      repos.appointments,
      repos.clinics,
      clock,
      repos.users,
    ),
    campaigns: new CampaignsService(repos.clinics, repos.users, repos.campaignAudience, provider, clock),
  };

  return { db, closeDb: close, clock, publisher, provider, tokens, repos, services };
}

export function schedulerDeps(deps: Deps): SchedulerDeps {
  return {
    records: deps.repos.records,
    appointments: deps.repos.appointments,
    outbox: deps.repos.outbox,
    rateLimits: deps.repos.rateLimits,
    notifications: deps.services.notifications,
    clock: deps.clock,
  };
}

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

export async function buildApp(opts: BuildOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: buildLoggerOptions(opts.config, opts.config.demo.ipSalt),
    trustProxy: opts.config.trustProxy,
    ajv: {
      customOptions: { removeAdditional: false, coerceTypes: 'array', allErrors: true, discriminator: true },
      plugins: [filePlugin],
    },
  }).withTypeProvider<TypeBoxTypeProvider>();

  await app.register(jwtPlugin, opts.config.jwt);
  await app.register(multipart, {
    attachFieldsToBody: true,
    limits: { files: 1, fileSize: MAX_UPLOAD_BYTES, fields: 2, fieldSize: 1024 },
  });
  await app.register(socketPlugin, {
    jwt: opts.config.jwt,
    fanoutDatabaseUrl: opts.realtimeFanout ? opts.config.databaseUrl : undefined,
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
    await errorTracker.flush();
    await deps.closeDb();
  });

  const healthHandler = async () => {
    let db: Static<typeof HealthResponse>['db'] = 'ok';
    try {
      await deps.db.execute(sql`select 1`);
    } catch (err) {
      app.log.warn({ err }, 'health: database check failed');
      db = 'fail';
    }
    return { status: 'ok' as const, db };
  };
  app.get('/api/v1/health', { schema: { hide: true, response: { 200: HealthResponse } } }, healthHandler);
  app.get('/health', { schema: { hide: true, response: { 200: HealthResponse } } }, healthHandler);

  if (opts.config.demo.enabled)
    registerDemoGuard(app, {
      tokens: deps.tokens,
      isLive: (sessionId) => deps.services.demo.isLive(sessionId),
      ipSalt: opts.config.demo.ipSalt,
      trustCloudflare: opts.config.demo.trustCfIp,
    });

  await app.register(
    demoController({
      demo: deps.services.demo,
      accounts: deps.services.demoAccounts,
      budget: deps.services.aiBudget,
      auth: deps.services.auth,
      tokens: deps.tokens,
      cookieSecure: opts.config.cookieSecure,
      ipSalt: opts.config.demo.ipSalt,
      trustCloudflare: opts.config.demo.trustCfIp,
    }),
    { prefix: '/api/v1/demo' },
  );
  await app.register(metaController(), { prefix: '/api/v1/meta' });
  await app.register(authController(deps.services.auth, deps.tokens, opts.config.cookieSecure), {
    prefix: '/api/v1',
  });
  await app.register(clinicsController(deps.services.clinics), { prefix: '/api/v1/clinics' });
  await app.register(clientsController(deps.services.clients), { prefix: '/api/v1/clients' });
  await app.register(medicationsController(deps.services.medications), { prefix: '/api/v1/medications' });
  await app.register(conversationsController(deps.services.messaging), { prefix: '/api/v1/conversations' });
  await app.register(internalController(deps.services.reports, deps.services.campaigns), {
    prefix: '/api/v1/internal',
  });
  await app.register(petsController(deps.services.pets, deps.services.petPhotos), { prefix: '/api/v1/pets' });
  await app.register(
    patientsController(deps.services.pets, deps.services.petPhotos, deps.services.appointments),
    {
      prefix: '/api/v1/patients',
    },
  );
  await app.register(recordsController(deps.services.records), { prefix: '/api/v1' });
  await app.register(appointmentsController(deps.services.appointments), { prefix: '/api/v1/appointments' });
  await app.register(notificationsController(deps.services.notifications), {
    prefix: '/api/v1/notifications',
  });
  await app.register(administratorsController(deps.services.administrators), {
    prefix: '/api/v1/admin/administrators',
  });
  await app.register(briefingController(deps.services.briefing), { prefix: '/api/v1/admin' });
  await app.register(adminController(deps.services.admin), { prefix: '/api/v1/admin' });
  await app.register(analyticsController(deps.services.analytics), { prefix: '/api/v1/admin/analytics' });
  await app.register(assistantController(deps.services.assistant), { prefix: '/api/v1' });
  await app.register(campaignsController(deps.services.campaigns), { prefix: '/api/v1/campaigns' });

  if (opts.config.events.enabled) {
    const stop = startEventPlatform(
      { outbox: deps.repos.outbox, platformEvents: deps.services.platformEvents },
      opts.config.events,
      app.log,
    );
    app.addHook('onClose', async () => stop());
  }

  if (opts.config.jobsEnabled) {
    const stop = startScheduler(schedulerDeps(deps), opts.config, app.log);
    app.addHook('onClose', async () => stop());
  }

  return app;
}
