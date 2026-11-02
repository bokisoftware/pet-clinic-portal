import { describe, expect, it } from 'vitest';
import { EMBEDDING_DIMENSIONS } from './provider.js';
import { FakeProvider } from './providers/fake.provider.js';
import { RERANK_CANDIDATES, retrieve, type RetrievalSources } from './retrieval.js';

describe('retrieve', () => {
  it('passes the scope to every source, over-fetches knowledge for reranking and returns both blocks', async () => {
    const calls: unknown[] = [];
    const sources: RetrievalSources = {
      searchKnowledge: async (scope, embedding, limit) => {
        calls.push(['knowledge', scope, embedding.length, limit]);
        return [{ articleId: 'a1', chunkIndex: 0, title: 't', content: 'c', distance: 0.1 }];
      },
      recentRecords: async (scope, limit) => {
        calls.push(['records', scope, limit]);
        return [
          {
            id: 'r1',
            kind: 'weight',
            occurredAt: '2026-01-01T00:00:00.000Z',
            data: { kg: 30 },
            summary: null,
          },
        ];
      },
    };
    const result = await retrieve(new FakeProvider(), sources, {
      ownerId: 'o1',
      petId: 'p1',
      question: 'ears?',
      limit: 3,
    });
    expect(calls).toEqual([
      ['knowledge', { ownerId: 'o1', petId: 'p1' }, EMBEDDING_DIMENSIONS, RERANK_CANDIDATES],
      ['records', { ownerId: 'o1', petId: 'p1' }, 20],
    ]);
    expect(result.chunks).toHaveLength(1);
    expect(result.records).toHaveLength(1);
  });

  it('drops knowledge hits farther than the embedding model allows', async () => {
    const provider = new FakeProvider();
    const strict = { embed: provider.embed.bind(provider), retrievalMaxDistance: 0.4 };
    const sources: RetrievalSources = {
      searchKnowledge: async () => [
        { articleId: 'near', chunkIndex: 0, title: 'n', content: 'c', distance: 0.31 },
        { articleId: 'far', chunkIndex: 0, title: 'f', content: 'c', distance: 0.47 },
      ],
      recentRecords: async () => [],
    };
    const result = await retrieve(strict, sources, { ownerId: 'o', petId: 'p', question: 'q' });
    expect(result.chunks.map((chunk) => chunk.articleId)).toEqual(['near']);
  });

  it('still answers from records when the embedding model is down', async () => {
    const failing = { embed: async () => Promise.reject(new Error('down')), retrievalMaxDistance: 0.4 };
    const sources: RetrievalSources = {
      searchKnowledge: async () => [{ articleId: 'a', chunkIndex: 0, title: 't', content: 'c', distance: 0 }],
      recentRecords: async () => [
        { id: 'r', kind: 'note', occurredAt: '2026-01-01', data: {}, summary: null },
      ],
    };
    const stages: string[] = [];
    const result = await retrieve(failing, sources, { ownerId: 'o', petId: 'p', question: 'q' }, (stage) =>
      stages.push(stage),
    );
    expect(stages).toEqual(['embed']);
    expect(result.chunks).toEqual([]);
    expect(result.records).toHaveLength(1);
  });

  it('reorders by reranker score, drops weak matches and keeps the limit', async () => {
    const provider = new FakeProvider();
    const reranking = {
      embed: provider.embed.bind(provider),
      retrievalMaxDistance: 0.4,
      rerankMinScore: -6,
      rerank: async (_query: string, documents: string[]) => documents.map((document) => Number(document)),
    };
    const sources: RetrievalSources = {
      searchKnowledge: async () =>
        ['-9', '1', '3', '-2'].map((score, index) => ({
          articleId: `a${index}`,
          chunkIndex: 0,
          title: 't',
          content: score,
          distance: 0.9,
        })),
      recentRecords: async () => [],
    };
    const result = await retrieve(reranking, sources, { ownerId: 'o', petId: 'p', question: 'q', limit: 2 });
    expect(result.chunks.map((chunk) => chunk.articleId)).toEqual(['a2', 'a1']);
  });

  it('falls back to the distance cutoff when the reranker fails', async () => {
    const provider = new FakeProvider();
    const broken = {
      embed: provider.embed.bind(provider),
      retrievalMaxDistance: 0.4,
      rerankMinScore: -6,
      rerank: async () => Promise.reject(new Error('down')),
    };
    const sources: RetrievalSources = {
      searchKnowledge: async () => [
        { articleId: 'near', chunkIndex: 0, title: 'n', content: 'c', distance: 0.2 },
        { articleId: 'far', chunkIndex: 0, title: 'f', content: 'c', distance: 0.6 },
      ],
      recentRecords: async () => [],
    };
    const stages: string[] = [];
    const result = await retrieve(broken, sources, { ownerId: 'o', petId: 'p', question: 'q' }, (stage) =>
      stages.push(stage),
    );
    expect(stages).toEqual(['rerank']);
    expect(result.chunks.map((chunk) => chunk.articleId)).toEqual(['near']);
  });
});
