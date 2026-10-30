import type { ModelProvider } from './provider.js'

export type RetrievalScope = { ownerId: string; petId: string }

export type KnowledgeHit = {
  articleId: string
  chunkIndex: number
  title: string
  content: string
  distance: number
}
export type RecordContext = {
  id: string
  kind: string
  occurredAt: string
  data: unknown
  summary: string | null
}

export type RetrievalSources = {
  searchKnowledge(scope: RetrievalScope, embedding: number[], limit: number): Promise<KnowledgeHit[]>
  recentRecords(scope: RetrievalScope, limit: number): Promise<RecordContext[]>
}

export type RetrievalResult = { chunks: KnowledgeHit[]; records: RecordContext[] }

export async function retrieve(
  provider: Pick<ModelProvider, 'embed'>,
  sources: RetrievalSources,
  input: RetrievalScope & { question: string; limit?: number },
): Promise<RetrievalResult> {
  const scope: RetrievalScope = { ownerId: input.ownerId, petId: input.petId }
  const [embedding] = await provider.embed([input.question])
  const chunks = embedding ? await sources.searchKnowledge(scope, embedding, input.limit ?? 5) : []
  const records = await sources.recentRecords(scope, 20)
  return { chunks, records }
}
