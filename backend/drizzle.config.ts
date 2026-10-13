import { defineConfig } from 'drizzle-kit'

// Schema → SQL migrations (section 15). `make generate` runs this in the api container; no DB needed.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/domain/schema/index.ts',
  out: './src/domain/migrations',
  strict: true,
  verbose: true,
})
