import { existsSync } from 'node:fs'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { loadConfig } from '../common/config.js'
import { createLogger } from '../common/logger.js'
import { createDb } from './db.js'

// Applies committed SQL migrations (section 15). Never runs on app boot: `make migrate` only.
// Works from src/ (tsx) and dist/ (node) because the migrations folder sits next to this file in both.

const migrationsFolder = new URL('./migrations', import.meta.url).pathname

export async function runMigrations(databaseUrl: string, opts: { silent?: boolean } = {}): Promise<void> {
  if (!existsSync(`${migrationsFolder}/meta/_journal.json`)) {
    if (!opts.silent) process.stdout.write('no migrations to apply\n')
    return
  }
  const { db, close } = createDb(databaseUrl)
  try {
    await migrate(db, { migrationsFolder })
  } finally {
    await close()
  }
  if (!opts.silent) process.stdout.write('migrations applied\n')
}

const isCli = process.argv[1] !== undefined && /migrate\.(ts|js)$/.test(process.argv[1])
if (isCli) {
  const config = loadConfig()
  const log = createLogger(config, 'migrate')
  runMigrations(config.databaseUrl, { silent: true })
    .then(() => {
      log.info({ migrationsFolder }, 'migrations applied')
    })
    .catch((err: unknown) => {
      log.error({ err }, 'migration failed')
      process.exit(1)
    })
}
