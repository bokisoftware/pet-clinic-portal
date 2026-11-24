import { Type, type Static, type TSchema } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import type { AiConfig } from '../../config.js';
import { AI_UNAVAILABLE, errorMessage, UpstreamError } from '../../http/errors.js';
import { isRecord, parseJson } from '../json.js';
import {
  EMBEDDING_DIMENSIONS,
  type CompleteRequest,
  type Completion,
  type EmbedPurpose,
  type Message,
  type ModelProvider,
  type ToolCall,
  type UsageListener,
} from '../provider.js';

const WireUsage = Type.Object({
  prompt_tokens: Type.Optional(Type.Number()),
  completion_tokens: Type.Optional(Type.Number()),
  cost: Type.Optional(Type.Number()),
});

type WireToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } };

type WireMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string; tool_calls?: WireToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string };

const ChatResponse = Type.Object({
  choices: Type.Optional(
    Type.Array(
      Type.Object({
        finish_reason: Type.Optional(Type.Union([Type.String(), Type.Null()])),
        message: Type.Optional(
          Type.Object({
            content: Type.Optional(Type.Union([Type.String(), Type.Null()])),
            tool_calls: Type.Optional(
              Type.Array(
                Type.Object({
                  id: Type.String(),
                  function: Type.Object({ name: Type.String(), arguments: Type.String() }),
                }),
              ),
            ),
          }),
        ),
      }),
    ),
  ),
  usage: Type.Optional(WireUsage),
});
type ChatResponse = Static<typeof ChatResponse>;

const EmbeddingsResponse = Type.Object({
  data: Type.Optional(
    Type.Array(Type.Object({ embedding: Type.Array(Type.Number()), index: Type.Number() })),
  ),
  usage: Type.Optional(WireUsage),
});
type EmbeddingsResponse = Static<typeof EmbeddingsResponse>;

const RerankResponse = Type.Object({
  results: Type.Array(Type.Object({ index: Type.Integer(), relevance_score: Type.Number() })),
});
type RerankResponse = Static<typeof RerankResponse>;

const DEFAULT_MAX_TOKENS = 1200;

function toWireMessage(message: Message): WireMessage {
  if (message.role === 'tool')
    return { role: 'tool', tool_call_id: message.toolCallId, content: message.content };
  if (message.role === 'assistant' && message.toolCalls && message.toolCalls.length > 0)
    return {
      role: 'assistant',
      content: message.content,
      tool_calls: message.toolCalls.map((call) => ({
        id: call.id,
        type: 'function',
        function: { name: call.name, arguments: JSON.stringify(call.arguments) },
      })),
    };
  return { role: message.role, content: message.content };
}

type ChatChoice = NonNullable<ChatResponse['choices']>[number];

function usageOf(data: ChatResponse): Completion['usage'] {
  const usage = {
    inputTokens: data.usage?.prompt_tokens ?? 0,
    outputTokens: data.usage?.completion_tokens ?? 0,
  };
  return data.usage?.cost === undefined ? usage : { ...usage, costUsd: data.usage.cost };
}

function toolCallsOf(choice: ChatChoice | undefined): ToolCall[] {
  return (choice?.message?.tool_calls ?? []).map((call) => ({
    id: call.id,
    name: call.function.name,
    arguments: parseArguments(call.function.arguments),
  }));
}

function parseArguments(raw: string): Record<string, unknown> {
  const value = parseJson(raw);
  return isRecord(value) ? value : {};
}

type Endpoint = { baseUrl: string; path: string; timeoutMs: number };
type CompletionAttempt = { kind: 'done'; completion: Completion } | { kind: 'truncated' };

export class OpenAiCompatibleProvider implements ModelProvider {
  readonly name: 'openai-compatible' | 'openrouter';

  readonly retrievalMaxDistance: number;
  readonly rerankMinScore: number;
  readonly rerank?: (query: string, documents: string[]) => Promise<number[]>;

  constructor(
    private readonly config: AiConfig,
    private readonly onUsage: UsageListener = () => undefined,
  ) {
    this.name = config.provider === 'openrouter' ? 'openrouter' : 'openai-compatible';
    this.retrievalMaxDistance = config.retrievalMaxDistance;
    this.rerankMinScore = config.rerankMinScore;
    if (config.rerank) this.rerank = (query, documents) => this.rerankWithModel(query, documents);
  }

  async complete(request: CompleteRequest): Promise<Completion> {
    const budget = request.maxTokens ?? DEFAULT_MAX_TOKENS;
    const first = await this.completeOnce(request, budget);
    if (first.kind === 'done') return first.completion;
    const second = await this.completeOnce(request, budget * 2);
    if (second.kind === 'done') return second.completion;
    throw new UpstreamError(AI_UNAVAILABLE, {
      reason: 'completion hit the token limit twice',
      maxTokens: budget * 2,
    });
  }

  async embed(texts: string[], purpose: EmbedPurpose): Promise<number[][]> {
    if (texts.length === 0) return [];
    const prefix = purpose === 'query' ? this.config.embedQueryPrefix : this.config.embedDocumentPrefix;
    const data: EmbeddingsResponse = await this.post(
      { baseUrl: this.config.embedBaseUrl, path: '/embeddings', timeoutMs: this.config.timeoutMs },
      {
        model: this.config.embedModel,
        input: texts.map((text) => `${prefix}${text}`),
        ...(this.config.embedDimensions ? { dimensions: this.config.embedDimensions } : {}),
      },
      EmbeddingsResponse,
    );
    this.onUsage({
      kind: 'embed',
      inputTokens: data.usage?.prompt_tokens ?? 0,
      outputTokens: 0,
      costUsd: data.usage?.cost ?? null,
    });
    const rows = [...(data.data ?? [])].sort((first, second) => first.index - second.index);
    if (rows.length !== texts.length)
      throw new UpstreamError(AI_UNAVAILABLE, { reason: 'embedding count does not match the input' });
    const wrongSize = rows.find((row) => row.embedding.length !== EMBEDDING_DIMENSIONS);
    if (wrongSize)
      throw new UpstreamError(AI_UNAVAILABLE, {
        reason: 'embedding vectors have the wrong size',
        expected: EMBEDDING_DIMENSIONS,
        received: wrongSize.embedding.length,
      });
    return rows.map((row) => row.embedding);
  }

  private async rerankWithModel(query: string, documents: string[]): Promise<number[]> {
    if (documents.length === 0) return [];
    const data: RerankResponse = await this.post(
      { baseUrl: this.config.rerankBaseUrl, path: '/rerank', timeoutMs: this.config.timeoutMs },
      { model: this.config.rerankModel, query, documents },
      RerankResponse,
    );
    this.onUsage({ kind: 'rerank', inputTokens: 0, outputTokens: 0, costUsd: null });
    const scores = documents.map(() => Number.NEGATIVE_INFINITY);
    for (const result of data.results)
      if (result.index < scores.length) scores[result.index] = result.relevance_score;
    return scores;
  }

  private chatBody(request: CompleteRequest, maxTokens: number): Record<string, unknown> {
    const body: Record<string, unknown> = {
      model: this.config.chatModel,
      messages: [{ role: 'system', content: request.system }, ...request.messages.map(toWireMessage)],
      max_tokens: maxTokens,
      temperature: 0.2,
      ...this.reasoningFields(),
    };
    if (request.json)
      body['response_format'] = {
        type: 'json_schema',
        json_schema: { name: 'answer', schema: request.json, strict: false },
      };
    if (request.tools && request.tools.length > 0)
      body['tools'] = request.tools.map((tool) => ({
        type: 'function',
        function: { name: tool.name, description: tool.description, parameters: tool.parameters },
      }));
    return body;
  }

  private reasoningFields(): Record<string, unknown> {
    const { reasoningEffort, routing } = this.config;
    const fields: Record<string, unknown> = routing ? { provider: routing, usage: { include: true } } : {};
    if (reasoningEffort === 'none') return fields;
    if (routing) return { ...fields, reasoning: { effort: reasoningEffort } };
    return {
      ...fields,
      reasoning_effort: reasoningEffort,
      chat_template_kwargs: { reasoning_effort: reasoningEffort },
    };
  }

  private async completeOnce(request: CompleteRequest, maxTokens: number): Promise<CompletionAttempt> {
    const data: ChatResponse = await this.post(
      {
        baseUrl: this.config.baseUrl,
        path: '/chat/completions',
        timeoutMs: request.timeoutMs ?? this.config.timeoutMs,
      },
      this.chatBody(request, maxTokens),
      ChatResponse,
    );
    const usage = usageOf(data);
    this.onUsage({
      kind: 'chat',
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      costUsd: usage.costUsd ?? null,
    });
    const choice = data.choices?.[0];
    const text = (choice?.message?.content ?? '').trim();
    const toolCalls = toolCallsOf(choice);
    if (choice?.finish_reason === 'length' || (text === '' && toolCalls.length === 0))
      return { kind: 'truncated' };
    const completion: Completion = { text, usage };
    if (toolCalls.length > 0) completion.toolCalls = toolCalls;
    const json = request.json && text ? parseJson(text) : undefined;
    if (json !== undefined) completion.json = json;
    return { kind: 'done', completion };
  }

  private async post<T extends TSchema>(endpoint: Endpoint, body: unknown, schema: T): Promise<Static<T>> {
    const { baseUrl, path, timeoutMs } = endpoint;
    let response: Response;
    try {
      response = await fetch(`${baseUrl.replace(/\/$/, '')}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${this.config.apiKey}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError';
      throw new UpstreamError(AI_UNAVAILABLE, {
        reason: timedOut ? 'provider timed out' : 'provider unreachable',
        cause: errorMessage(error),
      });
    }
    if (!response.ok)
      throw new UpstreamError(AI_UNAVAILABLE, {
        reason: 'provider returned an error status',
        status: response.status,
      });
    let data: unknown;
    try {
      data = await response.json();
    } catch (error) {
      throw new UpstreamError(AI_UNAVAILABLE, {
        reason: 'provider body is not JSON',
        cause: errorMessage(error),
      });
    }
    if (!Value.Check(schema, data))
      throw new UpstreamError(AI_UNAVAILABLE, { reason: 'provider response does not match the schema' });
    return data;
  }
}
