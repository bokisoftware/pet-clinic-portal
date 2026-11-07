import type { TSchema } from '@sinclair/typebox';

export type ToolCall = { id: string; name: string; arguments: Record<string, unknown> };

export type Message =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string; toolCalls?: ToolCall[] }
  | { role: 'tool'; toolCallId: string; name: string; content: string };

export type ToolSpec = { name: string; description: string; parameters: TSchema };

export type Completion = {
  text: string;
  toolCalls?: ToolCall[];
  json?: unknown;
  usage: { inputTokens: number; outputTokens: number; costUsd?: number };
  fallback?: boolean;
};

export type CompleteRequest = {
  system: string;
  messages: Message[];
  tools?: ToolSpec[];
  json?: TSchema;
  maxTokens?: number;
  timeoutMs?: number;
};

export type EmbedPurpose = 'query' | 'document';

export interface ModelProvider {
  readonly name: 'fake' | 'openai-compatible' | 'openrouter';
  readonly retrievalMaxDistance: number;
  readonly rerankMinScore?: number;
  complete(request: CompleteRequest): Promise<Completion>;
  embed(texts: string[], purpose: EmbedPurpose): Promise<number[][]>;
  rerank?(query: string, documents: string[]): Promise<number[]>;
}

export type UsageKind = 'chat' | 'embed' | 'rerank';
export type Usage = { kind: UsageKind; inputTokens: number; outputTokens: number; costUsd: number | null };
export type UsageListener = (usage: Usage) => void;

export const EMBEDDING_DIMENSIONS = 768;
