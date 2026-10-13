import { Type } from '@sinclair/typebox'
import { describe, expect, it } from 'vitest'
import { UpstreamError } from '../../errors.js'
import { FakeProvider } from '../providers/fake.provider.js'
import { RecordsAgent } from './records.agent.js'

const Visit = Type.Object({
  diagnosis: Type.String({ minLength: 1 }),
  medications: Type.Array(
    Type.Object({ name: Type.String(), dosage: Type.String(), durationDays: Type.Integer() }),
  ),
  followUpAt: Type.Optional(Type.String()),
})
const pet = { name: 'Max', species: 'dog' }

describe('RecordsAgent', () => {
  it('structure: the fake echoes the first line of the notes as the diagnosis and the draft matches the schema', async () => {
    const agent = new RecordsAgent(new FakeProvider(), Visit)
    const draft = await agent.structure('Mild otitis externa, left ear\nDrops twice daily for a week', pet)
    expect(draft.diagnosis).toBe('Mild otitis externa, left ear')
    expect(draft.medications[0]?.durationDays).toBe(7)
    expect('followUpAt' in draft).toBe(false) // undefined is cleaned away
  })

  it('structure: a draft that does not fit the schema is an UpstreamError', async () => {
    const odd = new FakeProvider()
    odd.complete = async () => ({ text: '{"diagnosis":""}', usage: { inputTokens: 1, outputTokens: 1 } })
    await expect(new RecordsAgent(odd, Visit).structure('x', pet)).rejects.toBeInstanceOf(UpstreamError)
  })

  it('summarize: returns the owner-facing paragraph and names the pet; empty output is an UpstreamError', async () => {
    const agent = new RecordsAgent(new FakeProvider(), Visit)
    const text = await agent.summarize({ diagnosis: 'Mild otitis externa', medications: [] }, pet)
    expect(text).toContain('Max was seen today')
    expect(text.toLowerCase()).toContain('otitis')
    const empty = new FakeProvider()
    empty.complete = async () => ({ text: '   ', usage: { inputTokens: 1, outputTokens: 1 } })
    await expect(
      new RecordsAgent(empty, Visit).summarize({ diagnosis: 'x', medications: [] }, pet),
    ).rejects.toBeInstanceOf(UpstreamError)
  })
})
