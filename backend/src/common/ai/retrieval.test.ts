import { describe, expect, it } from 'vitest'
import { FakeProvider } from './providers/fake.provider.js'
import { retrieve, type RetrievalSources } from './retrieval.js'

describe('retrieve', () => {
  it('passes the scope to every source and returns both context blocks', async () => {
    const calls: unknown[] = []
    const sources: RetrievalSources = {
      searchKnowledge: async (scope, embedding, limit) => {
        calls.push(['knowledge', scope, embedding.length, limit])
        return [{ articleId: 'a1', chunkIndex: 0, title: 't', content: 'c', distance: 0.1 }]
      },
      recentRecords: async (scope, limit) => {
        calls.push(['records', scope, limit])
        return [
          {
            id: 'r1',
            kind: 'weight',
            occurredAt: '2026-01-01T00:00:00.000Z',
            data: { kg: 30 },
            summary: null,
          },
        ]
      },
    }
    const result = await retrieve(new FakeProvider(), sources, {
      ownerId: 'o1',
      petId: 'p1',
      question: 'ears?',
      limit: 3,
    })
    expect(calls).toEqual([
      ['knowledge', { ownerId: 'o1', petId: 'p1' }, 1536, 3],
      ['records', { ownerId: 'o1', petId: 'p1' }, 20],
    ])
    expect(result.chunks).toHaveLength(1)
    expect(result.records).toHaveLength(1)
  })
})
