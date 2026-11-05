import type { AiConfig } from '../config.js';
import type { ModelProvider, UsageListener } from './provider.js';
import { FakeProvider } from './providers/fake.provider.js';
import { OpenAiCompatibleProvider } from './providers/openai-compatible.provider.js';

export function createProvider(config: AiConfig, onUsage?: UsageListener): ModelProvider {
  if (config.provider === 'fake') return new FakeProvider();
  return new OpenAiCompatibleProvider(config, onUsage);
}
