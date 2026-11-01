import { describe, expect, it } from 'vitest'
import { EMBEDDING_DIMENSIONS } from '../provider.js'
import { fakeEmbedding, FakeProvider } from './fake.provider.js'

function cosine(a: number[], b: number[]): number {
  return a.reduce((acc, x, i) => acc + x * (b[i] ?? 0), 0)
}

describe('FakeProvider', () => {
  it('embeds deterministically into the configured number of normalised dimensions, and related texts land closer', () => {
    const a = fakeEmbedding('Dry your dog’s ears after swimming')
    const b = fakeEmbedding('Dry your dog’s ears after swimming')
    const c = fakeEmbedding('Dog ears: dry them after a swim')
    const d = fakeEmbedding('Quarterly tax filing deadlines for small businesses')
    expect(a).toHaveLength(EMBEDDING_DIMENSIONS)
    expect(a).toEqual(b)
    expect(Math.abs(cosine(a, a) - 1)).toBeLessThan(1e-9)
    expect(cosine(a, c)).toBeGreaterThan(cosine(a, d))
  })

  it('scripts the assistant: answer echoes the question, cites the first chunk, suggests booking on "book"', async () => {
    const p = new FakeProvider()
    const ctx = {
      question: 'Should I book a visit for his ears?',
      chunks: [{ articleId: 'a1', content: 'x' }],
      records: [],
    }
    const c = await p.complete({
      system: '# agent: assistant\n...',
      messages: [{ role: 'user', content: JSON.stringify(ctx) }],
    })
    expect(c.json).toMatchObject({
      answer: 'Scripted answer for: Should I book a visit for his ears?',
      citations: [{ articleId: 'a1' }],
      suggestBooking: true,
    })
    const noBook = await p.complete({
      system: '# agent: assistant',
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            question: 'How much should he weigh?',
            chunks: [],
            records: [{ id: 'r1' }],
          }),
        },
      ],
    })
    expect(noBook.json).toMatchObject({ suggestBooking: false, citations: [{ recordId: 'r1' }] })
  })

  it('scripts triage: blood or breath → urgent, otherwise routine, 30 minutes', async () => {
    const p = new FakeProvider()
    const urgent = await p.complete({
      system: '# agent: triage',
      messages: [{ role: 'user', content: JSON.stringify({ reason: 'There is blood in his urine' }) }],
    })
    expect(urgent.json).toMatchObject({ urgency: 'urgent' })
    const routine = await p.complete({
      system: '# agent: triage',
      messages: [{ role: 'user', content: JSON.stringify({ reason: 'Annual check-up' }) }],
    })
    expect(routine.json).toMatchObject({ urgency: 'routine' })
  })

  it('scripts records structuring (first line = diagnosis) and summaries', async () => {
    const p = new FakeProvider()
    const draft = await p.complete({
      system: '# agent: records-structure',
      messages: [
        {
          role: 'user',
          content: JSON.stringify({ rawNotes: 'Mild otitis externa, left ear\nDrops twice daily' }),
        },
      ],
    })
    expect(draft.json).toMatchObject({
      diagnosis: 'Mild otitis externa, left ear',
      medications: [{ durationDays: 7 }],
    })
    const summary = await p.complete({
      system: '# agent: records-summarize',
      messages: [
        { role: 'user', content: JSON.stringify({ petName: 'Max', diagnosis: 'Mild otitis externa' }) },
      ],
    })
    expect(summary.text).toContain('Max was seen today')
  })

  it('scripts analytics: one tool call, then an answer quoting the tool result', async () => {
    const p = new FakeProvider()
    const tools = [{ name: 'countAppointments', description: 'd', parameters: { type: 'object' } as never }]
    const first = await p.complete({
      system: '# agent: analytics',
      messages: [{ role: 'user', content: JSON.stringify({ question: 'How many?', clinicId: 'c1' }) }],
      tools,
    })
    expect(first.toolCalls).toEqual([{ id: 'call-1', name: 'countAppointments', arguments: {} }])
    const second = await p.complete({
      system: '# agent: analytics',
      messages: [
        { role: 'user', content: '{}' },
        { role: 'tool', toolCallId: 'call-1', name: 'countAppointments', content: '{"count":8}' },
      ],
      tools,
    })
    expect(second.text).toBe('Based on the data: {"count":8}')
  })
})
