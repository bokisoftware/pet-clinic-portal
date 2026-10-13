import type { TSchema } from '@sinclair/typebox'

// Section 11. The only place a vendor is named is providers/. Agents and services see this interface;
// create-provider.ts picks the adapter from config.

export type Message =
  | { role: 'system' | 'user' | 'assistant'; content: string }
  | { role: 'tool'; toolCallId: string; name: string; content: string }

export type ToolSpec = { name: string; description: string; parameters: TSchema }

export type ToolCall = { id: string; name: string; arguments: Record<string, unknown> }

export type Completion = {
  text: string
  toolCalls?: ToolCall[]
  json?: unknown
  usage: { inputTokens: number; outputTokens: number }
}

export type CompleteRequest = {
  system: string
  messages: Message[]
  tools?: ToolSpec[]
  json?: TSchema
  maxTokens?: number
}

export interface ModelProvider {
  readonly name: 'fake' | 'openai-compatible'
  complete(req: CompleteRequest): Promise<Completion>
  embed(texts: string[]): Promise<number[][]>
}

export const EMBEDDING_DIMENSIONS = 1536
