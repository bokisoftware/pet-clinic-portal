import type { ModelProvider } from './provider.js';

export type RetrievalScope = { ownerId: string; petId: string };

export type KnowledgeHit = {
  articleId: string;
  chunkIndex: number;
  title: string;
  content: string;
  distance: number;
};
export type RecordContext = {
  id: string;
  kind: string;
  occurredAt: string;
  data: unknown;
  summary: string | null;
};

export type RetrievalSources = {
  searchKnowledge(scope: RetrievalScope, embedding: number[], limit: number): Promise<KnowledgeHit[]>;
  recentRecords(scope: RetrievalScope, limit: number): Promise<RecordContext[]>;
};

export type RetrievalResult = { chunks: KnowledgeHit[]; records: RecordContext[] };

export type RetrievalProvider = Pick<
  ModelProvider,
  'embed' | 'retrievalMaxDistance' | 'rerank' | 'rerankMinScore'
>;

export const RERANK_CANDIDATES = 12;

export type RetrievalFallback = (stage: 'embed' | 'rerank', error: unknown) => void;

const ignoreFallback: RetrievalFallback = () => undefined;

type RerankRequest = { question: string; hits: KnowledgeHit[]; limit: number };

async function rerankHits(
  provider: RetrievalProvider,
  { question, hits, limit }: RerankRequest,
  onFallback: RetrievalFallback,
): Promise<KnowledgeHit[] | null> {
  if (!provider.rerank || provider.rerankMinScore === undefined || hits.length === 0) return null;
  const minScore = provider.rerankMinScore;
  const scores = await provider
    .rerank(
      question,
      hits.map((hit) => hit.content),
    )
    .catch((error: unknown) => {
      onFallback('rerank', error);
      return null;
    });
  if (!scores) return null;
  return hits
    .map((hit, index) => ({ hit, score: scores[index] ?? Number.NEGATIVE_INFINITY }))
    .filter((scored) => scored.score >= minScore)
    .sort((first, second) => second.score - first.score)
    .slice(0, limit)
    .map((scored) => scored.hit);
}

export async function retrieve(
  provider: RetrievalProvider,
  sources: RetrievalSources,
  input: RetrievalScope & { question: string; limit?: number },
  onFallback: RetrievalFallback = ignoreFallback,
): Promise<RetrievalResult> {
  const scope: RetrievalScope = { ownerId: input.ownerId, petId: input.petId };
  const limit = input.limit ?? 5;
  const embedding = await provider.embed([input.question], 'query').then(
    (vectors) => vectors[0],
    (error: unknown) => {
      onFallback('embed', error);
      return undefined;
    },
  );
  const candidates = embedding
    ? await sources.searchKnowledge(scope, embedding, Math.max(limit, RERANK_CANDIDATES))
    : [];
  const reranked = await rerankHits(
    provider,
    { question: input.question, hits: candidates, limit },
    onFallback,
  );
  const chunks =
    reranked ?? candidates.filter((hit) => hit.distance <= provider.retrievalMaxDistance).slice(0, limit);
  const records = await sources.recentRecords(scope, 20);
  return { chunks, records };
}
