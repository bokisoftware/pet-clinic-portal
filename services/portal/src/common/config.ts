import type { MailConfig } from './mailer.js';
import { readFileSync } from 'node:fs';
import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { EMBEDDING_DIMENSIONS } from './ai/provider.js';
import { parseDuration } from './time.js';

const MIN_SEED_PASSWORD = 12;

const EnvSchema = Type.Object({
  NODE_ENV: Type.Union([Type.Literal('development'), Type.Literal('test'), Type.Literal('production')], {
    default: 'development',
  }),
  PORT: Type.Integer({ minimum: 1, maximum: 65535, default: 3000 }),
  LOG_LEVEL: Type.Union(
    [
      Type.Literal('fatal'),
      Type.Literal('error'),
      Type.Literal('warn'),
      Type.Literal('info'),
      Type.Literal('debug'),
      Type.Literal('trace'),
      Type.Literal('silent'),
    ],
    { default: 'info' },
  ),
  DATABASE_URL: Type.String({ minLength: 1 }),
  JWT_SECRET: Type.String({ minLength: 16 }),
  JWT_ACCESS_TTL: Type.String({ default: '1h' }),
  JWT_REFRESH_TTL: Type.String({ default: '7d' }),
  COOKIE_SECURE: Type.Optional(Type.Boolean()),
  TRUST_PROXY: Type.Boolean({ default: false }),
  AI_PROVIDER: Type.Union(
    [Type.Literal('fake'), Type.Literal('openai-compatible'), Type.Literal('openrouter')],
    {
      default: 'fake',
    },
  ),
  OPENROUTER_API_KEY: Type.String({ default: '' }),
  OPENROUTER_BASE_URL: Type.String({ default: 'https://openrouter.ai/api/v1' }),
  OPENROUTER_CHAT_MODEL: Type.String({ default: 'openai/gpt-oss-120b' }),
  OPENROUTER_EMBED_MODEL: Type.String({ default: 'openai/text-embedding-3-small' }),
  OPENROUTER_RETRIEVAL_MAX_DISTANCE: Type.Number({ minimum: 0, maximum: 2, default: 0.65 }),
  AI_BASE_URL: Type.String({ default: 'http://llm:8080/v1' }),
  AI_API_KEY: Type.String({ default: '' }),
  AI_CHAT_MODEL: Type.String({ default: 'chat' }),
  AI_REASONING_EFFORT: Type.Union(
    [Type.Literal('none'), Type.Literal('low'), Type.Literal('medium'), Type.Literal('high')],
    { default: 'low' },
  ),
  AI_TIMEOUT_MS: Type.Integer({ minimum: 1000, default: 60000 }),
  AI_EMBED_BASE_URL: Type.String({ default: 'http://embed:8080/v1' }),
  AI_EMBED_MODEL: Type.String({ default: 'embed' }),
  AI_EMBED_QUERY_PREFIX: Type.String({ default: 'search_query: ' }),
  AI_EMBED_DOCUMENT_PREFIX: Type.String({ default: 'search_document: ' }),
  AI_RETRIEVAL_MAX_DISTANCE: Type.Number({ minimum: 0, maximum: 2, default: 0.4 }),
  AI_RERANK_BASE_URL: Type.String({ default: 'http://rerank:8080/v1' }),
  AI_RERANK_MODEL: Type.String({ default: 'rerank' }),
  AI_RERANK_MIN_SCORE: Type.Number({ default: -6 }),
  ASSISTANT_DAILY_LIMIT: Type.Integer({ minimum: 1, default: 20 }),
  JOBS_ENABLED: Type.Boolean({ default: true }),
  EVENTS_ENABLED: Type.Boolean({ default: false }),
  KAFKA_BROKERS: Type.String({ default: 'kafka:9092' }),
  OUTBOX_POLL_MS: Type.Integer({ minimum: 50, default: 500 }),
  OUTBOX_BATCH_SIZE: Type.Integer({ minimum: 1, maximum: 1000, default: 200 }),
  BILLING_URL: Type.String({ default: 'http://billing:8080' }),
  INSIGHTS_URL: Type.String({ default: 'http://insights:8000' }),
  UPLOAD_SCAN_URL: Type.String({ default: '' }),
  VACCINATION_REMINDER_DAYS: Type.Integer({ minimum: 1, default: 10 }),
  APPOINTMENT_REMINDER_HOURS: Type.Integer({ minimum: 1, default: 24 }),
  DEMO_MODE: Type.Boolean({ default: false }),
  DEMO_LEASE_MINUTES: Type.Integer({ minimum: 2, default: 10 }),
  DEMO_SESSIONS_PER_IP_HOUR: Type.Integer({ minimum: 1, default: 6 }),
  DEMO_IP_SALT: Type.String({ default: '' }),
  DEMO_TRUST_CF_IP: Type.Boolean({ default: false }),
  DEMO_RELEASE_HOLD_MS: Type.Optional(Type.Integer({ minimum: 0 })),
  DEMO_SANDBOXES: Type.Integer({ minimum: 1, default: 10 }),
  DEMO_INBOX: Type.Boolean({ default: true }),
  SEED_PASSWORD: Type.String({ default: '' }),
  DEMO_AI_SESSION_CALLS: Type.Integer({ minimum: 0, default: 10 }),
  DEMO_AI_IP_DAILY_CALLS: Type.Integer({ minimum: 0, default: 120 }),
  DEMO_AI_DAILY_CALLS: Type.Integer({ minimum: 0, default: 3000 }),
  DEMO_AI_DAILY_USD: Type.Number({ minimum: 0, default: 2 }),
  TURNSTILE_SITE_KEY: Type.String({ default: '' }),
  TURNSTILE_SECRET: Type.String({ default: '' }),
  SENTRY_DSN: Type.String({ default: '' }),
  SMTP_HOST: Type.String({ default: '' }),
  SMTP_PORT: Type.Integer({ default: 1025 }),
  MAIL_FROM_ADDRESS: Type.String({ default: 'no-reply@petportal.local' }),
  PUBLIC_BASE_URL: Type.String({ default: 'http://localhost:7400' }),
  GOOGLE_CLIENT_ID: Type.String({ default: '' }),
  GOOGLE_CLIENT_SECRET: Type.String({ default: '' }),
  MICROSOFT_CLIENT_ID: Type.String({ default: '' }),
  MICROSOFT_CLIENT_SECRET: Type.String({ default: '' }),
  MICROSOFT_TENANT_ID: Type.String({ default: '' }),
  SENTRY_ENVIRONMENT: Type.String({ default: '' }),
  SENTRY_RELEASE: Type.String({ default: '' }),
});

type Env = Static<typeof EnvSchema>;

export type JwtConfig = { secret: string; accessTtl: string; refreshTtl: string };
export type AiConfig = {
  provider: 'fake' | 'openai-compatible' | 'openrouter';
  rerank: boolean;
  embedDimensions: number | null;
  routing: Record<string, unknown> | null;
  baseUrl: string;
  apiKey: string;
  chatModel: string;
  reasoningEffort: 'none' | 'low' | 'medium' | 'high';
  timeoutMs: number;
  embedBaseUrl: string;
  embedModel: string;
  embedQueryPrefix: string;
  embedDocumentPrefix: string;
  retrievalMaxDistance: number;
  rerankBaseUrl: string;
  rerankModel: string;
  rerankMinScore: number;
};

export type EventsConfig = {
  enabled: boolean;
  brokers: string[];
  outboxPollMs: number;
  outboxBatchSize: number;
};

export type AiBudgets = {
  sessionCalls: number;
  ipDailyCalls: number;
  dailyCalls: number;
  dailyUsd: number;
};

export type DemoConfig = {
  enabled: boolean;
  leaseMs: number;
  sessionsPerIpHour: number;
  sandboxes: number;
  inbox: boolean;
  ipSalt: string;
  trustCfIp: boolean;
  releaseHoldMs?: number | undefined;
  budgets: AiBudgets;
  turnstileSiteKey: string;
  turnstileSecret: string;
};

export type ErrorTrackingConfig = { dsn: string | null; environment: string; release: string };

export type Config = {
  env: Env['NODE_ENV'];
  port: number;
  logLevel: Env['LOG_LEVEL'];
  databaseUrl: string;
  jwt: JwtConfig;
  cookieSecure: boolean;
  trustProxy: boolean;
  ai: AiConfig;
  assistantDailyLimit: number;
  jobsEnabled: boolean;
  events: EventsConfig;
  billingUrl: string;
  insightsUrl: string;
  uploadScanUrl: string;
  vaccinationReminderDays: number;
  appointmentReminderHours: number;
  demo: DemoConfig;
  seedPassword: string | null;
  errorTracking: ErrorTrackingConfig;
  mail: MailConfig;
  signIn: SignInProviderConfig[];
};

export type SignInProviderConfig = {
  id: 'google' | 'microsoft';
  label: string;
  issuer: string;
  clientId: string;
  clientSecret: string;
};

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

function invalid(lines: string[]): ConfigError {
  return new ConfigError(`Invalid configuration:\n${lines.map((line) => `  ${line}`).join('\n')}`);
}

function readEnv(source: Record<string, string | undefined>): Env {
  const picked: Record<string, string> = {};
  for (const key of Object.keys(EnvSchema.properties)) {
    const value = source[key];
    if (value !== undefined && value !== '') picked[key] = value;
  }
  const converted = Value.Default(EnvSchema, Value.Convert(EnvSchema, picked));
  const errors = [...Value.Errors(EnvSchema, converted)];
  if (errors.length > 0)
    throw invalid(errors.map((issue) => `${issue.path.replace(/^\//, '')}: ${issue.message}`));
  const env = Value.Cast(EnvSchema, converted);
  if (env.AI_PROVIDER === 'openrouter' && !env.OPENROUTER_API_KEY)
    throw invalid(['OPENROUTER_API_KEY: required when AI_PROVIDER=openrouter']);
  if (env.DEMO_MODE && parseDuration(env.JWT_ACCESS_TTL) >= leaseMsOf(env))
    throw invalid(['JWT_ACCESS_TTL: must be shorter than DEMO_LEASE_MINUTES in demo mode']);
  return env;
}

function leaseMsOf(env: Env): number {
  return env.DEMO_LEASE_MINUTES * 60 * 1000;
}

function aiConfig(env: Env): Config['ai'] {
  const openRouter = env.AI_PROVIDER === 'openrouter';
  return openRouter
    ? {
        provider: 'openrouter',
        rerank: false,
        embedDimensions: EMBEDDING_DIMENSIONS,
        routing: { data_collection: 'deny', zdr: true, sort: 'throughput' },
        baseUrl: env.OPENROUTER_BASE_URL,
        apiKey: env.OPENROUTER_API_KEY,
        chatModel: env.OPENROUTER_CHAT_MODEL,
        reasoningEffort: env.AI_REASONING_EFFORT,
        timeoutMs: env.AI_TIMEOUT_MS,
        embedBaseUrl: env.OPENROUTER_BASE_URL,
        embedModel: env.OPENROUTER_EMBED_MODEL,
        embedQueryPrefix: '',
        embedDocumentPrefix: '',
        retrievalMaxDistance: env.OPENROUTER_RETRIEVAL_MAX_DISTANCE,
        rerankBaseUrl: '',
        rerankModel: '',
        rerankMinScore: env.AI_RERANK_MIN_SCORE,
      }
    : {
        provider: env.AI_PROVIDER,
        rerank: true,
        embedDimensions: null,
        routing: null,
        baseUrl: env.AI_BASE_URL,
        apiKey: env.AI_API_KEY,
        chatModel: env.AI_CHAT_MODEL,
        reasoningEffort: env.AI_REASONING_EFFORT,
        timeoutMs: env.AI_TIMEOUT_MS,
        embedBaseUrl: env.AI_EMBED_BASE_URL,
        embedModel: env.AI_EMBED_MODEL,
        embedQueryPrefix: env.AI_EMBED_QUERY_PREFIX,
        embedDocumentPrefix: env.AI_EMBED_DOCUMENT_PREFIX,
        retrievalMaxDistance: env.AI_RETRIEVAL_MAX_DISTANCE,
        rerankBaseUrl: env.AI_RERANK_BASE_URL,
        rerankModel: env.AI_RERANK_MODEL,
        rerankMinScore: env.AI_RERANK_MIN_SCORE,
      };
}

function demoConfig(env: Env): Config['demo'] {
  const leaseMs = leaseMsOf(env);
  return {
    enabled: env.DEMO_MODE,
    leaseMs,
    sessionsPerIpHour: env.DEMO_SESSIONS_PER_IP_HOUR,
    sandboxes: env.DEMO_SANDBOXES,
    inbox: env.DEMO_INBOX,
    ipSalt: env.DEMO_IP_SALT || env.JWT_SECRET,
    trustCfIp: env.DEMO_TRUST_CF_IP,
    releaseHoldMs: env.DEMO_RELEASE_HOLD_MS,
    budgets: {
      sessionCalls: env.DEMO_AI_SESSION_CALLS,
      ipDailyCalls: env.DEMO_AI_IP_DAILY_CALLS,
      dailyCalls: env.DEMO_AI_DAILY_CALLS,
      dailyUsd: env.DEMO_AI_DAILY_USD,
    },
    turnstileSiteKey: env.TURNSTILE_SITE_KEY,
    turnstileSecret: env.TURNSTILE_SECRET,
  };
}

export function parseConfig(source: Record<string, string | undefined>): Config {
  const env = readEnv(source);
  return {
    env: env.NODE_ENV,
    port: env.PORT,
    logLevel: env.LOG_LEVEL,
    databaseUrl: env.DATABASE_URL,
    jwt: { secret: env.JWT_SECRET, accessTtl: env.JWT_ACCESS_TTL, refreshTtl: env.JWT_REFRESH_TTL },
    cookieSecure: env.COOKIE_SECURE ?? env.NODE_ENV === 'production',
    trustProxy: env.TRUST_PROXY,
    ai: aiConfig(env),
    assistantDailyLimit: env.ASSISTANT_DAILY_LIMIT,
    jobsEnabled: env.JOBS_ENABLED,
    events: {
      enabled: env.EVENTS_ENABLED,
      brokers: env.KAFKA_BROKERS.split(',')
        .map((broker) => broker.trim())
        .filter((broker) => broker.length > 0),
      outboxPollMs: env.OUTBOX_POLL_MS,
      outboxBatchSize: env.OUTBOX_BATCH_SIZE,
    },
    billingUrl: env.BILLING_URL,
    insightsUrl: env.INSIGHTS_URL,
    uploadScanUrl: env.UPLOAD_SCAN_URL,
    vaccinationReminderDays: env.VACCINATION_REMINDER_DAYS,
    appointmentReminderHours: env.APPOINTMENT_REMINDER_HOURS,
    demo: demoConfig(env),
    seedPassword: seedPasswordOf(env),
    mail: {
      host: env.SMTP_HOST || null,
      port: env.SMTP_PORT,
      from: env.MAIL_FROM_ADDRESS,
      publicBaseUrl: env.PUBLIC_BASE_URL.replace(/\/$/, ''),
    },
    signIn: signInProviders(env),
    errorTracking: {
      dsn: env.SENTRY_DSN || null,
      environment: env.SENTRY_ENVIRONMENT || env.NODE_ENV,
      release: env.SENTRY_RELEASE || `pet-portal-api@${packageVersion()}`,
    },
  };
}

function packageVersion(): string {
  try {
    const parsed: unknown = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'version' in parsed &&
      typeof parsed.version === 'string'
    )
      return parsed.version;
  } catch {
    return 'unknown';
  }
  return 'unknown';
}

export type TelemetryConfig = { endpoint: string | null; serviceName: string };

export function loadTelemetryConfig(): TelemetryConfig {
  return {
    endpoint: process.env['OTEL_EXPORTER_OTLP_ENDPOINT'] || null,
    serviceName: process.env['OTEL_SERVICE_NAME'] || 'api',
  };
}

export function loadConfig(): Config {
  return parseConfig(process.env);
}

function signInProviders(env: {
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  MICROSOFT_CLIENT_ID: string;
  MICROSOFT_CLIENT_SECRET: string;
  MICROSOFT_TENANT_ID: string;
}): SignInProviderConfig[] {
  const providers: SignInProviderConfig[] = [];
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
    providers.push({
      id: 'google',
      label: 'Google',
      issuer: 'https://accounts.google.com',
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    });
  if (env.MICROSOFT_CLIENT_ID && env.MICROSOFT_CLIENT_SECRET && env.MICROSOFT_TENANT_ID)
    providers.push({
      id: 'microsoft',
      label: 'Microsoft',
      issuer: `https://login.microsoftonline.com/${env.MICROSOFT_TENANT_ID}/v2.0`,
      clientId: env.MICROSOFT_CLIENT_ID,
      clientSecret: env.MICROSOFT_CLIENT_SECRET,
    });
  return providers;
}

function seedPasswordOf(env: Env): string | null {
  if (env.SEED_PASSWORD === '') return null;
  if (env.SEED_PASSWORD.length < MIN_SEED_PASSWORD)
    throw invalid([`SEED_PASSWORD: at least ${MIN_SEED_PASSWORD} characters, or empty for the default`]);
  return env.SEED_PASSWORD;
}
