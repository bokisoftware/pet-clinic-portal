import { describe, expect, it } from 'vitest'
import { UpstreamError } from '../../errors.js'
import { FakeProvider } from '../providers/fake.provider.js'
import { MAX_SYNOPSIS_LINES, SynopsisAgent } from './synopsis.agent.js'

const input = {
  petName: 'Max',
  species: 'dog',
  breed: 'Labrador Retriever',
  ageYears: 7,
  today: '2026-10-30',
  records: [
    {
      kind: 'vaccination',
      occurredAt: '2025-11-04',
      data: { vaccine: 'Rabies', nextDueAt: '2026-11-04' },
      summary: null,
    },
  ],
}

function scripted(text: string): FakeProvider {
  const provider = new FakeProvider()
  provider.complete = async (request) => {
    provider.requests.push(request)
    return { text, usage: { inputTokens: 1, outputTokens: 1 } }
  }
  return provider
}

describe('SynopsisAgent', () => {
  it('describes the pet and hands the model computed due dates', async () => {
    const provider = scripted('Rabies due in 5 days')
    await new SynopsisAgent(provider).run(input)
    const request = provider.requests[0]!
    expect(request.system).toContain('a 7-year-old Labrador Retriever dog')
    expect(request.messages[0]!.content).toContain('"due":"due in 5 days"')
  })

  it('strips bullets, drops blank lines and keeps at most four lines', async () => {
    const lines = await new SynopsisAgent(scripted('- one\n\n* two\n• three\nfour\nfive')).run(input)
    expect(lines).toEqual(['One', 'Two', 'Three', 'Four'])
    expect(lines.length).toBeLessThanOrEqual(MAX_SYNOPSIS_LINES)
  })

  it('treats an empty answer as an upstream failure', async () => {
    await expect(new SynopsisAgent(scripted('  \n ')).run(input)).rejects.toBeInstanceOf(UpstreamError)
  })
})
