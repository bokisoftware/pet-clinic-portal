import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/domain/schema/index.ts',
  out: './src/domain/migrations',
  strict: true,
  verbose: true,
});
