import Fastify, { type FastifyInstance } from 'fastify'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { type TypeBoxTypeProvider } from '@fastify/type-provider-typebox'
import { sql } from 'drizzle-orm'
import type { Config } from './common/config.js'
import { errorHandler, notFoundHandler } from './common/errors.js'
import { buildLoggerOptions } from './common/logger.js'
import { systemClock, type Clock } from './common/time.js'
import { createDb, type Db } from './domain/db.js'
import { HealthResponse } from './schemas/common.schema.js'

// Manual dependency injection (section 5): buildDeps and buildApp are the only places where
// concrete classes are instantiated.

export type Deps = {
  db: Db
  closeDb: () => Promise<void>
  clock: Clock
}

export type DepOverrides = Partial<Pick<Deps, 'clock'>>

export function buildDeps(config: Config, overrides: DepOverrides = {}): Deps {
  const { db, close } = createDb(config.databaseUrl)
  const clock = overrides.clock ?? systemClock
  return { db, closeDb: close, clock }
}

export type BuildOptions = {
  config: Config
  overrides?: DepOverrides
}

declare module 'fastify' {
  interface FastifyInstance {
    deps: Deps
  }
}

export async function buildApp(opts: BuildOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: buildLoggerOptions(opts.config),
    ajv: { customOptions: { removeAdditional: false, coerceTypes: 'array', allErrors: true } },
  }).withTypeProvider<TypeBoxTypeProvider>()

  await app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: { title: 'Pet Portal API', version: '1.0.0' },
      components: {
        securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      },
    },
  })
  await app.register(swaggerUi, { routePrefix: '/api/docs' })

  app.setErrorHandler(errorHandler)
  app.setNotFoundHandler(notFoundHandler)

  const deps = buildDeps(opts.config, opts.overrides ?? {})
  app.decorate('deps', deps)
  app.addHook('onClose', async () => {
    await deps.closeDb()
  })

  const healthHandler = async () => {
    let db: 'ok' | 'fail' = 'ok'
    try {
      await deps.db.execute(sql`select 1`)
    } catch (err) {
      app.log.warn({ err }, 'health: database check failed')
      db = 'fail'
    }
    return { status: 'ok' as const, db }
  }
  app.get(
    '/api/v1/health',
    { schema: { tags: ['health'], response: { 200: HealthResponse } } },
    healthHandler,
  )
  // Same handler at the root for container healthchecks; hidden from OpenAPI.
  app.get('/health', { schema: { hide: true, response: { 200: HealthResponse } } }, healthHandler)

  return app
}
