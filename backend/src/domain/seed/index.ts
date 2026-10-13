import { loadConfig } from '../../common/config.js'
import { createLogger } from '../../common/logger.js'

// Seed runner (section 16). Idempotent; refuses NODE_ENV=production. Step 2 adds the tables.

async function main(): Promise<void> {
  const config = loadConfig()
  const log = createLogger(config, 'seed')
  if (config.env === 'production') {
    log.error('refusing to seed: NODE_ENV=production')
    process.exit(1)
  }
  log.info('nothing to seed yet (schema arrives in step 2)')
}

main().catch((err: unknown) => {
  process.stderr.write(`seed failed: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}\n`)
  process.exit(1)
})
