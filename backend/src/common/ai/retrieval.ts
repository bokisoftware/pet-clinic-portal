import type { ModelProvider } from './provider.js'

// Section 11: scoped retrieval. Scope arguments are required at the type level; there is no unscoped function.
// The data sources are interfaces so this file never imports the domain layer (section 4).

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
  /** Chunks of articles for the pet's clinic plus global ones, filtered by species, nearest first. */
  searchKnowledge(scope: RetrievalScope, embedding: number[], limit: number): Promise<KnowledgeHit[]>
  /** The pet's most recent records (at most `limit`). */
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
