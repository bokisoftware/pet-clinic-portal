import type { FastifyInstance } from 'fastify'
import { buildApp, type DepOverrides } from '../../src/app.js'
import { loadConfig, type Config } from '../../src/common/config.js'

// Builds the real app against the test database with the fake provider and jobs disabled.

export function testConfig(): Config {
  const config = loadConfig()
  return { ...config, logLevel: 'silent', jobsEnabled: false, ai: { ...config.ai, provider: 'fake' } }
}

export async function buildTestApp(
  overrides: DepOverrides = {},
  configPatch: Partial<Config> = {},
): Promise<FastifyInstance> {
  const app = await buildApp({ config: { ...testConfig(), ...configPatch }, overrides })
  await app.ready()
  return app
}
