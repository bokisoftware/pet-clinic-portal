import type { Static, TSchema } from '@sinclair/typebox'
import { Value } from '@sinclair/typebox/value'
import { UpstreamError } from '../../errors.js'
import { interpolate, loadPrompt } from '../prompt.js'
import type { ModelProvider } from '../provider.js'

export type PetContext = { name: string; species: string }

export class RecordsAgent<TVisit extends TSchema> {
  constructor(
    private readonly provider: ModelProvider,
    private readonly visitSchema: TVisit,
  ) {}

  async structure(rawNotes: string, pet: PetContext): Promise<Static<TVisit>> {
    const system = interpolate(loadPrompt('records-structure'), { petName: pet.name, species: pet.species })
    const completion = await this.provider.complete({
      system,
      messages: [{ role: 'user', content: JSON.stringify({ rawNotes }) }],
      json: this.visitSchema,
      maxTokens: 600,
    })
    const raw: unknown = completion.json ?? safeParse(completion.text)
    const cleaned: unknown = JSON.parse(JSON.stringify(Value.Clean(this.visitSchema, raw) ?? null))
    if (!Value.Check(this.visitSchema, cleaned))
      throw new UpstreamError('The model returned a visit draft that does not match the schema')
    return cleaned
  }

  async summarize(
    visit: {
      diagnosis: string
      medications: { name: string; dosage: string; durationDays: number }[]
      followUpAt?: string
    },
    pet: PetContext,
  ): Promise<string> {
    const system = interpolate(loadPrompt('records-summarize'), { petName: pet.name, species: pet.species })
    const completion = await this.provider.complete({
      system,
      messages: [{ role: 'user', content: JSON.stringify({ petName: pet.name, ...visit }) }],
      maxTokens: 300,
    })
    const text = completion.text.trim()
    if (!text) throw new UpstreamError('The model returned an empty summary')
    return text
  }
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
