// Vitest globalSetup for integration tests: waits for Postgres and applies migrations once per run.
import { loadConfig } from '../../src/common/config.js'
import { runMigrations } from '../../src/domain/migrate.js'

export async function setup(): Promise<void> {
  const config = loadConfig()
  if (config.env !== 'test') throw new Error(`integration tests require NODE_ENV=test (got ${config.env})`)
  await runMigrations(config.databaseUrl, { silent: true })
}
