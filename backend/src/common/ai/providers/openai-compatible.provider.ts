import { Type, type Static, type TSchema } from '@sinclair/typebox'
import { Value } from '@sinclair/typebox/value'
import type { AiConfig } from '../../config.js'
import { UpstreamError } from '../../errors.js'
import type { CompleteRequest, Completion, Message, ModelProvider, ToolCall } from '../provider.js'

// Works with OpenAI and any server speaking the same chat/embeddings API (section 11). Plain fetch, no SDK.

type ChatMessage =
  | { role: 'system' | 'user' | 'assistant'; content: string }
  | { role: 'tool'; tool_call_id: string; content: string }

const ChatResponse = Type.Object({
  choices: Type.Optional(
    Type.Array(
      Type.Object({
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
  usage: Type.Optional(
    Type.Object({
      prompt_tokens: Type.Optional(Type.Number()),
      completion_tokens: Type.Optional(Type.Number()),
    }),
  ),
})
type ChatResponse = Static<typeof ChatResponse>

const EmbeddingsResponse = Type.Object({
  data: Type.Optional(
    Type.Array(Type.Object({ embedding: Type.Array(Type.Number()), index: Type.Number() })),
  ),
})
type EmbeddingsResponse = Static<typeof EmbeddingsResponse>

function toChatMessage(m: Message): ChatMessage {
  if (m.role === 'tool') return { role: 'tool', tool_call_id: m.toolCallId, content: m.content }
  return { role: m.role, content: m.content }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseArguments(raw: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(raw)
    return isRecord(value) ? value : {}
  } catch {
    return {}
  }
}

export class OpenAiCompatibleProvider implements ModelProvider {
  readonly name = 'openai-compatible' as const

  constructor(private readonly config: AiConfig) {}

  private async post<T extends TSchema>(path: string, body: unknown, schema: T): Promise<Static<T>> {
    let res: Response
    try {
      res = await fetch(`${this.config.baseUrl.replace(/\/$/, '')}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${this.config.apiKey}` },
        body: JSON.stringify(body),
      })
    } catch (err) {
      throw new UpstreamError('AI provider unreachable', {
        cause: err instanceof Error ? err.message : String(err),
      })
    }
    if (!res.ok) throw new UpstreamError(`AI provider returned ${res.status}`, { status: res.status })
    const data: unknown = await res.json()
    if (!Value.Check(schema, data))
      throw new UpstreamError('AI provider returned an unexpected response shape')
    return data
  }

  async complete(req: CompleteRequest): Promise<Completion> {
    const body: Record<string, unknown> = {
      model: this.config.chatModel,
      messages: [{ role: 'system', content: req.system }, ...req.messages.map(toChatMessage)],
      max_tokens: req.maxTokens ?? 800,
      temperature: 0.2,
    }
    if (req.json) body['response_format'] = { type: 'json_object' }
    if (req.tools && req.tools.length > 0) {
      body['tools'] = req.tools.map((t) => ({
        type: 'function',
        function: { name: t.name, description: t.description, parameters: t.parameters },
      }))
    }
    const data: ChatResponse = await this.post('/chat/completions', body, ChatResponse)
    const message = data.choices?.[0]?.message
    const text = message?.content ?? ''
    const toolCalls: ToolCall[] | undefined = message?.tool_calls?.map((c) => ({
      id: c.id,
      name: c.function.name,
      arguments: parseArguments(c.function.arguments),
    }))
    let json: unknown
    if (req.json && text) {
      try {
        json = JSON.parse(text)
      } catch {
        json = undefined
      }
    }
    const completion: Completion = {
      text,
      usage: {
        inputTokens: data.usage?.prompt_tokens ?? 0,
        outputTokens: data.usage?.completion_tokens ?? 0,
      },
    }
    if (toolCalls && toolCalls.length > 0) completion.toolCalls = toolCalls
    if (json !== undefined) completion.json = json
    return completion
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return []
    const data: EmbeddingsResponse = await this.post(
      '/embeddings',
      { model: this.config.embedModel, input: texts },
      EmbeddingsResponse,
    )
    const rows = [...(data.data ?? [])].sort((a, b) => a.index - b.index)
    if (rows.length !== texts.length)
      throw new UpstreamError('AI provider returned the wrong number of embeddings')
    return rows.map((r) => r.embedding)
  }
}
