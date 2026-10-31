import { UpstreamError } from '../../errors.js'
import { interpolate, loadPrompt } from '../prompt.js'
import type { ModelProvider } from '../provider.js'
import { toPlainText } from '../plain-text.js'
import { withDateFacts } from '../record-facts.js'

export type SynopsisRecord = { kind: string; occurredAt: string; data: unknown; summary: string | null }
export type SynopsisInput = {
  petName: string
  species: string
  breed: string | null
  ageYears: number | null
  today: string
  records: SynopsisRecord[]
}

export const MAX_SYNOPSIS_LINES = 4

function describePet(input: SynopsisInput): string {
  const age = input.ageYears === null ? '' : `${input.ageYears}-year-old `
  return `a ${age}${input.breed ? `${input.breed} ` : ''}${input.species}`
}

export class SynopsisAgent {
  constructor(private readonly provider: ModelProvider) {}

  async run(input: SynopsisInput): Promise<string[]> {
    const system = interpolate(loadPrompt('patient-synopsis'), {
      petName: input.petName,
      description: describePet(input),
      today: input.today,
    })
    const completion = await this.provider.complete({
      system,
      messages: [
        {
          role: 'user',
          content: JSON.stringify(input.records.map((record) => withDateFacts(record, input.today))),
        },
      ],
    })
    const lines = toPlainText(completion.text)
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.charAt(0).toUpperCase() + line.slice(1))
      .slice(0, MAX_SYNOPSIS_LINES)
    if (lines.length === 0) throw new UpstreamError('The model returned an empty synopsis')
    return lines
  }
}
