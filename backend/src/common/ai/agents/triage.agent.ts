import { Type } from '@sinclair/typebox'
import { Value } from '@sinclair/typebox/value'
import { interpolate, loadPrompt } from '../prompt.js'
import type { ModelProvider } from '../provider.js'

// Section 11: classification only. Input: reason, species, age. Timeout 5s; on any failure returns null.

export const TriageOutput = Type.Object({
  urgency: Type.Union([Type.Literal('routine'), Type.Literal('soon'), Type.Literal('urgent')]),
  note: Type.String(),
  durationMinutes: Type.Union([Type.Literal(15), Type.Literal(30), Type.Literal(60)]),
})

export type TriageInput = { reason: string; species: string; ageYears: number | null }
export type TriageResult = {
  urgency: 'routine' | 'soon' | 'urgent'
  note: string
  durationMinutes: 15 | 30 | 60
}

export const TRIAGE_TIMEOUT_MS = 5000

export class TriageAgent {
  constructor(
    private readonly provider: ModelProvider,
    private readonly timeoutMs = TRIAGE_TIMEOUT_MS,
  ) {}

  async run(input: TriageInput): Promise<TriageResult | null> {
    const system = interpolate(loadPrompt('triage'), {
      species: input.species,
      age: input.ageYears === null ? 'unknown' : `${input.ageYears} years`,
    })
    try {
      const completion = await withTimeout(
        this.provider.complete({
          system,
          messages: [{ role: 'user', content: JSON.stringify({ reason: input.reason }) }],
          json: TriageOutput,
          maxTokens: 200,
        }),
        this.timeoutMs,
      )
      const raw: unknown = completion.json ?? safeParse(completion.text)
      if (!Value.Check(TriageOutput, raw)) return null
      return { urgency: raw.urgency, note: raw.note, durationMinutes: raw.durationMinutes }
    } catch {
      return null
    }
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`triage timed out after ${ms}ms`)), ms)
    promise.then(
      (v) => {
        clearTimeout(timer)
        resolve(v)
      },
      (e: unknown) => {
        clearTimeout(timer)
        reject(e instanceof Error ? e : new Error(String(e)))
      },
    )
  })
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
