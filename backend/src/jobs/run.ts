import { buildDeps } from '../app.js'
import { loadConfig } from '../common/config.js'
import { createLogger } from '../common/logger.js'
import { JOB_NAMES, runJob, type JobName } from './scheduler.js'

// CLI: `node dist/jobs/run.js <job-name>` (dev: `pnpm job <job-name>`). Uses buildDeps without HTTP and the
// NoopPublisher, so recipients see the result on their next fetch (section 12.6).

function isJobName(value: string | undefined): value is JobName {
  return value !== undefined && JOB_NAMES.some((n) => n === value)
}

async function main(): Promise<void> {
  const name = process.argv[2]
  if (!isJobName(name)) {
    process.stderr.write(`usage: run <${JOB_NAMES.join('|')}>\n`)
    process.exit(2)
  }
  const config = loadConfig()
  const log = createLogger(config, `job:${name}`)
  const deps = buildDeps(config)
  try {
    const result = await runJob(
      name,
      {
        records: deps.repos.records,
        appointments: deps.repos.appointments,
        notifications: deps.services.notifications,
        clock: deps.clock,
      },
      config,
    )
    log.info(result, 'job finished')
  } finally {
    await deps.closeDb()
  }
}

main().catch((err: unknown) => {
  process.stderr.write(`job failed: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}\n`)
  process.exit(1)
})
