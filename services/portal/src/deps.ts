import { mailerFor } from './common/mailer.js';
import { BudgetedProvider } from './common/ai/budgeted.provider.js';
import { createProvider } from './common/ai/create-provider.js';
import type { ModelProvider } from './common/ai/provider.js';
import { FakeProvider } from './common/ai/providers/fake.provider.js';
import { TokenService } from './common/auth/auth.js';
import { BillingHttpClient, type InvoiceSource } from './common/clients/billing-client.js';
import type { Config } from './common/config.js';
import { errorMessage } from './common/http/errors.js';
import { InsightsHttpClient, type ClinicInsightsSource } from './common/clients/insights-client.js';
import { createLogger, type Logger } from './common/observability/logger.js';
import { NoopPublisher, type NotificationPublisher } from './common/realtime/publisher.js';
import { currentContext } from './common/http/request-context.js';
import { MINUTE_MS, parseDuration, systemClock, utcDateIso, type Clock } from './common/time.js';
import { NoHumanCheck, TurnstileCheck } from './features/demo/turnstile.js';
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
import { type SchedulerDeps } from './jobs/scheduler.js';
import { rebuildSandbox } from './db/seed/rebuild.js';
import { AdminService } from './features/admin/admin.service.js';
import { AnalyticsService } from './features/analytics/analytics.service.js';
import { AdministratorsService } from './features/administrators/administrators.service.js';
import { AiBudgetService } from './features/demo/ai-budget.service.js';
import { AppointmentsService } from './features/appointments/appointments.service.js';
import { VisitAssistantService } from './features/appointments/visit-assistant.service.js';
import { AssistantService } from './features/assistant/assistant.service.js';
import { DemoVisitService } from './features/demo/demo-visit.service.js';
import { AccountMail } from './features/auth/account-mail.js';
import { ProviderSignInService } from './features/auth/provider-sign-in.service.js';
import { OidcSignInProvider } from './features/auth/sign-in-providers.js';
import { createAuthServices, type AuthServices } from './features/auth/auth.services.js';
import { BriefingService } from './features/briefing/briefing.service.js';
import { CampaignsService } from './features/campaigns/campaigns.service.js';
import { ClientsService } from './features/clients/clients.service.js';
import { ClinicsService } from './features/clinics/clinics.service.js';
import { AiSettingsService } from './features/ai-settings/ai-settings.service.js';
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

type Repos = {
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

type Services = {
  demo: DemoService;
  aiSettings: AiSettingsService;
  aiBudget: AiBudgetService;
  auth: AuthServices;
  signIn: ProviderSignInService;
  demoVisits: DemoVisitService;
  clinics: ClinicsService;
  clients: ClientsService;
  messaging: MessagingService;
  medications: MedicationsService;
  reports: ReportsService;
  pets: PetsService;
  petPhotos: PetPhotosService;
  records: RecordsService;
  appointments: AppointmentsService;
  visits: VisitAssistantService;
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

function createRepos(db: Db, config: Config): Repos {
  return {
    users: new UsersRepository(db),
    owners: new OwnersRepository(db),
    clinics: new ClinicsRepository(db),
    appointments: new AppointmentsRepository(db),
    pets: new PetsRepository(db),
    petPhotos: new PetPhotosRepository(db),
    records: new RecordsRepository(db),
    recordExplanations: new RecordExplanationsRepository(db),
    assistantConversations: new AssistantConversationsRepository(db),
    notifications: new NotificationsRepository(db),
    knowledge: new KnowledgeRepository(db),
    outbox: new OutboxRepository(db),
    conversations: new ConversationsRepository(db),
    medications: new MedicationsRepository(db),
    demo: new DemoRepository(db, config.demo.sandboxes),
    rateLimits: new RateLimitsRepository(db),
    analytics: new AnalyticsRepository(db),
    campaignAudience: new CampaignAudienceRepository(db),
  };
}

function connect(config: Config) {
  const log = createLogger(config, 'db');
  return createDb(config.databaseUrl, (error) =>
    log.warn({ err: errorMessage(error) }, 'database connection lost; the pool reconnects on the next query'),
  );
}

type ProviderParts = {
  config: Config;
  db: Db;
  clock: Clock;
  aiBudget: AiBudgetService;
  given?: ModelProvider;
};

function modelProvider({ config, db, clock, aiBudget, given }: ProviderParts): ModelProvider {
  const usage = new AiUsageRepository(db);
  const usageLog = createLogger(config, 'ai-usage');
  const base =
    given ??
    createProvider(config.ai, SCRIPTED_ANSWERS, (event) => {
      usage
        .record(utcDateIso(clock.now()), config.ai.provider, event)
        .catch((error: unknown) => usageLog.warn({ err: errorMessage(error) }, 'ai usage not recorded'));
    });
  if (!config.demo.enabled) return base;
  return new BudgetedProvider(base, new FakeProvider(SCRIPTED_ANSWERS), aiBudget, currentContext);
}

function serviceClients(config: Config, tokens: TokenService, overrides: DepOverrides) {
  const signService = () => tokens.signService();
  return {
    invoices:
      overrides.invoices ??
      new BillingHttpClient({
        baseUrl: config.billingUrl,
        serviceToken: signService,
        log: createLogger(config, 'billing-client'),
      }),
    clinicInsights:
      overrides.clinicInsights ??
      new InsightsHttpClient({
        baseUrl: config.insightsUrl,
        serviceToken: signService,
        log: createLogger(config, 'insights-client'),
      }),
  };
}

type ServiceParts = {
  config: Config;
  repos: Repos;
  clock: Clock;
  publisher: NotificationPublisher;
  provider: ModelProvider;
  tokens: TokenService;
  aiBudget: AiBudgetService;
  clients: ReturnType<typeof serviceClients>;
  db: Db;
};

const TOKEN_LEEWAY_MS = MINUTE_MS;

function createAccessServices(
  { config, repos, clock, publisher, tokens, aiBudget, clients, db }: ServiceParts,
  log: (name: string) => Logger,
) {
  const demo = new DemoService({
    repo: repos.demo,
    config: config.demo,
    human: config.demo.turnstileSecret
      ? new TurnstileCheck(config.demo.turnstileSecret, log('turnstile'))
      : new NoHumanCheck(),
    clock,
    invoices: clients.invoices,
    ending: {
      holdMs: config.demo.releaseHoldMs ?? parseDuration(config.jwt.accessTtl) + TOKEN_LEEWAY_MS,
      sockets: publisher,
    },
    rebuild: (clinicId, now) => rebuildSandbox(db, clinicId, now),
    log: log('demo'),
  });
  const mail = new AccountMail({
    mailer: mailerFor(config.mail),
    publicBaseUrl: config.mail.publicBaseUrl,
    log: log('account-mail'),
  });
  const auth = createAuthServices({
    ...repos,
    clock,
    tokens,
    demoSessions: demo,
    mail,
  });
  return {
    demo,
    mail,
    auth,
    demoVisits: new DemoVisitService({
      demo,
      budget: aiBudget,
      sessions: auth.sessions,
      ipSalt: config.demo.ipSalt,
    }),
    signIn: new ProviderSignInService({
      login: auth.login,
      providers: config.signIn.map((signIn) => new OidcSignInProvider(signIn)),
      publicBaseUrl: config.mail.publicBaseUrl,
      log: log('sign-in'),
    }),
  };
}

function createServices({
  config,
  repos,
  clock,
  publisher,
  provider,
  tokens,
  aiBudget,
  clients,
  db,
}: ServiceParts): Services {
  const log = (name: string) => createLogger(config, name);
  const notifications = new NotificationsService(repos.notifications, publisher, clock, log('notifications'));
  const { invoices } = clients;
  const shared = { ...repos, notifications, provider, clock, invoices };
  const access = createAccessServices(
    { config, repos, clock, publisher, tokens, aiBudget, clients, db, provider },
    log,
  );
  const { demo, mail, auth } = access;
  const aiSettings = new AiSettingsService({ users: repos.users, clinics: repos.clinics });
  return {
    demo,
    aiBudget,
    aiSettings,
    auth,
    demoVisits: access.demoVisits,
    signIn: access.signIn,
    clinics: new ClinicsService({
      ...shared,
      mail,
    }),
    clients: new ClientsService(repos.owners, repos.users, repos.clinics, clock),
    medications: new MedicationsService(repos.medications),
    reports: new ReportsService(shared),
    messaging: new MessagingService({
      ...shared,
      publisher,
      log: log('messaging'),
    }),
    pets: new PetsService(repos.pets, repos.owners, repos.appointments, clock),
    petPhotos: new PetPhotosService(repos.pets, repos.owners, repos.petPhotos, clock),
    records: new RecordsService({ ...shared, explanations: repos.recordExplanations, log: log('records') }),
    appointments: new AppointmentsService({ ...shared, log: log('appointments') }),
    visits: new VisitAssistantService(shared),
    notifications,
    administrators: new AdministratorsService(repos.users),
    admin: new AdminService({ ...shared, log: log('admin') }),
    assistant: new AssistantService({
      ...shared,
      conversations: repos.assistantConversations,
      dailyLimit: config.assistantDailyLimit,
      rateLimits: repos.rateLimits,
      log: log('assistant'),
    }),
    analytics: new AnalyticsService({ ...shared, log: log('analytics') }),
    briefing: new BriefingService({ ...shared, insights: clients.clinicInsights, log: log('briefing') }),
    platformEvents: new PlatformEventsService({ ...shared, consumed: repos.outbox }),
    campaigns: new CampaignsService({ ...shared, audience: repos.campaignAudience }),
  };
}

export function buildDeps(config: Config, overrides: DepOverrides = {}): Deps {
  const { db, close } = connect(config);
  const clock = overrides.clock ?? systemClock;
  const publisher = overrides.publisher ?? new NoopPublisher();
  const tokens = new TokenService(config.jwt);
  const repos: Repos = { ...createRepos(db, config), ...overrides.repos };
  const aiBudget = new AiBudgetService(repos.demo, config.demo.budgets, clock);
  const provider = modelProvider({
    config,
    db,
    clock,
    aiBudget,
    ...(overrides.provider ? { given: overrides.provider } : {}),
  });
  const clients = serviceClients(config, tokens, overrides);
  const services = createServices({
    config,
    repos,
    clock,
    publisher,
    provider,
    tokens,
    aiBudget,
    clients,
    db,
  });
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
    sandboxes: deps.services.demo,
  };
}
