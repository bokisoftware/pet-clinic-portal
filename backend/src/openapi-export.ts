import { writeFile } from 'node:fs/promises'
import { buildApp } from './app.js'
import { loadConfig } from './common/config.js'

// `pnpm openapi:export` → writes ./openapi.json (committed, consumed by the frontend client generator).
// Builds the app without listening; the database is never contacted.

async function main(): Promise<void> {
  const config = { ...loadConfig(), logLevel: 'silent' as const, jobsEnabled: false }
  const app = await buildApp({ config })
  await app.ready()
  const spec = app.swagger()
  await writeFile(new URL('../openapi.json', import.meta.url), `${JSON.stringify(spec, null, 2)}\n`)
  await app.close()
  process.stdout.write('openapi.json written\n')
}

main().catch((err: unknown) => {
  process.stderr.write(
    `openapi export failed: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}\n`,
  )
  process.exit(1)
})
