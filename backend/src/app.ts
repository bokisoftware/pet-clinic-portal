import Fastify, { type FastifyInstance } from 'fastify'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { type TypeBoxTypeProvider } from '@fastify/type-provider-typebox'
import { sql } from 'drizzle-orm'
import { jwtPlugin, TokenService } from './common/auth.js'
import type { Config } from './common/config.js'
import { errorHandler, notFoundHandler } from './common/errors.js'
import { buildLoggerOptions } from './common/logger.js'
import { systemClock, type Clock } from './common/time.js'
import { authController } from './controllers/auth.controller.js'
import { clinicsController } from './controllers/clinics.controller.js'
import { patientsController } from './controllers/patients.controller.js'
import { petsController } from './controllers/pets.controller.js'
import { createDb, type Db } from './domain/db.js'
import {
  AppointmentsRepository,
  type AppointmentsRepo,
} from './domain/repositories/appointments.repository.js'
import { ClinicsRepository, type ClinicsRepo } from './domain/repositories/clinics.repository.js'
import { OwnersRepository, type OwnersRepo } from './domain/repositories/owners.repository.js'
import { PetsRepository, type PetsRepo } from './domain/repositories/pets.repository.js'
import { UsersRepository, type UsersRepo } from './domain/repositories/users.repository.js'
import { HealthResponse } from './schemas/common.schema.js'
import { AuthService } from './services/auth.service.js'
import { ClinicsService } from './services/clinics.service.js'
import { PetsService } from './services/pets.service.js'

// Manual dependency injection (section 5): buildDeps and buildApp are the only places where
// concrete classes are instantiated. Tests inject fakes through `overrides`.

export type Repos = {
  users: UsersRepo
  owners: OwnersRepo
  clinics: ClinicsRepo
  appointments: AppointmentsRepo
  pets: PetsRepo
}

export type Services = {
  auth: AuthService
  clinics: ClinicsService
  pets: PetsService
}

export type Deps = {
  db: Db
  closeDb: () => Promise<void>
  clock: Clock
  tokens: TokenService
  repos: Repos
  services: Services
}

export type DepOverrides = {
  clock?: Clock
  repos?: Partial<Repos>
}

export function buildDeps(config: Config, overrides: DepOverrides = {}): Deps {
  const { db, close } = createDb(config.databaseUrl)
  const clock = overrides.clock ?? systemClock
  const tokens = new TokenService(config.jwt)

  const repos: Repos = {
    users: overrides.repos?.users ?? new UsersRepository(db),
    owners: overrides.repos?.owners ?? new OwnersRepository(db),
    clinics: overrides.repos?.clinics ?? new ClinicsRepository(db),
    appointments: overrides.repos?.appointments ?? new AppointmentsRepository(db),
    pets: overrides.repos?.pets ?? new PetsRepository(db),
  }

  const services: Services = {
    auth: new AuthService(repos.users, repos.owners, repos.clinics, tokens, clock),
    clinics: new ClinicsService(repos.clinics, repos.users, repos.appointments, clock),
    pets: new PetsService(repos.pets, repos.owners, repos.appointments, clock),
  }

  return { db, closeDb: close, clock, tokens, repos, services }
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

  await app.register(jwtPlugin, opts.config.jwt)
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

  await app.register(authController(deps.services.auth, deps.tokens, opts.config.env), { prefix: '/api/v1' })
  await app.register(clinicsController(deps.services.clinics), { prefix: '/api/v1/clinics' })
  await app.register(petsController(deps.services.pets), { prefix: '/api/v1/pets' })
  await app.register(patientsController(deps.services.pets), { prefix: '/api/v1/patients' })

  return app
}
