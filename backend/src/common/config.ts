import { Type, type Static } from '@sinclair/typebox'
import { Value } from '@sinclair/typebox/value'

// The only file that reads process.env (section 13). Validated at startup; exits with a readable message.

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
  AI_PROVIDER: Type.Union([Type.Literal('fake'), Type.Literal('openai-compatible')], { default: 'fake' }),
  AI_BASE_URL: Type.String({ default: 'https://api.openai.com/v1' }),
  AI_API_KEY: Type.String({ default: '' }),
  AI_CHAT_MODEL: Type.String({ default: 'gpt-4o-mini' }),
  AI_EMBED_MODEL: Type.String({ default: 'text-embedding-3-small' }),
  ASSISTANT_DAILY_LIMIT: Type.Integer({ minimum: 1, default: 20 }),
  JOBS_ENABLED: Type.Boolean({ default: true }),
  VACCINATION_REMINDER_DAYS: Type.Integer({ minimum: 1, default: 10 }),
  APPOINTMENT_REMINDER_HOURS: Type.Integer({ minimum: 1, default: 24 }),
})

type Env = Static<typeof EnvSchema>

export type JwtConfig = { secret: string; accessTtl: string; refreshTtl: string }
export type AiConfig = {
  provider: 'fake' | 'openai-compatible'
  baseUrl: string
  apiKey: string
  chatModel: string
  embedModel: string
}

export type Config = {
  env: Env['NODE_ENV']
  port: number
  logLevel: Env['LOG_LEVEL']
  databaseUrl: string
  jwt: JwtConfig
  ai: AiConfig
  assistantDailyLimit: number
  jobsEnabled: boolean
  vaccinationReminderDays: number
  appointmentReminderHours: number
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConfigError'
  }
}

/** Builds a Config from an env map; throws ConfigError listing every invalid variable. */
export function parseConfig(source: Record<string, string | undefined>): Config {
  // Only keep the keys the schema knows and drop empty strings so defaults apply.
  const picked: Record<string, string> = {}
  for (const key of Object.keys(EnvSchema.properties)) {
    const value = source[key]
    if (value !== undefined && value !== '') picked[key] = value
  }
  const converted = Value.Default(EnvSchema, Value.Convert(EnvSchema, picked))
  const errors = [...Value.Errors(EnvSchema, converted)]
  if (errors.length > 0) {
    const lines = errors.map((e) => `  ${e.path.replace(/^\//, '')}: ${e.message}`)
    throw new ConfigError(`Invalid configuration:\n${lines.join('\n')}`)
  }
  const env = Value.Cast(EnvSchema, converted)
  return {
    env: env.NODE_ENV,
    port: env.PORT,
    logLevel: env.LOG_LEVEL,
    databaseUrl: env.DATABASE_URL,
    jwt: { secret: env.JWT_SECRET, accessTtl: env.JWT_ACCESS_TTL, refreshTtl: env.JWT_REFRESH_TTL },
    ai: {
      provider: env.AI_PROVIDER,
      baseUrl: env.AI_BASE_URL,
      apiKey: env.AI_API_KEY,
      chatModel: env.AI_CHAT_MODEL,
      embedModel: env.AI_EMBED_MODEL,
    },
    assistantDailyLimit: env.ASSISTANT_DAILY_LIMIT,
    jobsEnabled: env.JOBS_ENABLED,
    vaccinationReminderDays: env.VACCINATION_REMINDER_DAYS,
    appointmentReminderHours: env.APPOINTMENT_REMINDER_HOURS,
  }
}

/** Loads Config from process.env. */
export function loadConfig(): Config {
  return parseConfig(process.env)
}
