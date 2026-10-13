import type { AiConfig } from '../config.js'
import type { ModelProvider } from './provider.js'
import { FakeProvider } from './providers/fake.provider.js'
import { OpenAiCompatibleProvider } from './providers/openai-compatible.provider.js'

/** Picks the adapter named by AI_PROVIDER (section 11). */
export function createProvider(config: AiConfig): ModelProvider {
  if (config.provider === 'openai-compatible') return new OpenAiCompatibleProvider(config)
  return new FakeProvider()
}
