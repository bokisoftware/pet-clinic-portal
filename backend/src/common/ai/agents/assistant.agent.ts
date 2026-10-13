import { Type } from '@sinclair/typebox'
import { Value } from '@sinclair/typebox/value'
import { UpstreamError } from '../../errors.js'
import { interpolate, loadPrompt } from '../prompt.js'
import type { ModelProvider } from '../provider.js'
import type { KnowledgeHit, RecordContext } from '../retrieval.js'

// Section 11: builds scoped context and asks for JSON { answer, citations, suggestBooking, urgency? }.

export const AssistantOutput = Type.Object({
  answer: Type.String({ minLength: 1 }),
  citations: Type.Array(
    Type.Object({ recordId: Type.Optional(Type.String()), articleId: Type.Optional(Type.String()) }),
  ),
  suggestBooking: Type.Boolean(),
  urgency: Type.Optional(Type.Union([Type.Literal('routine'), Type.Literal('soon'), Type.Literal('urgent')])),
})

export type AssistantInput = {
  question: string
  petName: string
  species: string
  clinicName: string
  chunks: KnowledgeHit[]
  records: RecordContext[]
}

export type AssistantAnswer = {
  answer: string
  citations: { recordId?: string; articleId?: string }[]
  suggestBooking: boolean
  urgency?: 'routine' | 'soon' | 'urgent'
}

export class AssistantAgent {
  constructor(private readonly provider: ModelProvider) {}

  async run(input: AssistantInput): Promise<AssistantAnswer> {
    const system = interpolate(loadPrompt('assistant'), {
      clinicName: input.clinicName,
      petName: input.petName,
      species: input.species,
    })
    const context = {
      question: input.question,
      chunks: input.chunks.map((c) => ({ articleId: c.articleId, title: c.title, content: c.content })),
      records: input.records.map((r) => ({
        id: r.id,
        kind: r.kind,
        occurredAt: r.occurredAt,
        data: r.data,
        summary: r.summary,
      })),
    }
    const completion = await this.provider.complete({
      system,
      messages: [{ role: 'user', content: JSON.stringify(context) }],
      json: AssistantOutput,
      maxTokens: 600,
    })
    const raw: unknown = completion.json ?? safeParse(completion.text)
    if (!Value.Check(AssistantOutput, raw))
      throw new UpstreamError('The assistant returned an unexpected answer shape')
    const out: AssistantAnswer = {
      answer: raw.answer,
      citations: raw.citations,
      suggestBooking: raw.suggestBooking,
    }
    if (raw.urgency) out.urgency = raw.urgency
    return out
  }
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
