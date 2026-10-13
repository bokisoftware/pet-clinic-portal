import { boolean, index, integer, pgTable, text, uuid, vector } from 'drizzle-orm/pg-core'
import { idColumn, timestamps } from './_shared.js'
import { clinics } from './clinics.js'

export const EMBEDDING_DIMENSIONS = 1536

// clinic_id null = global article (section 6).
export const knowledgeArticles = pgTable(
  'knowledge_articles',
  {
    id: idColumn(),
    clinicId: uuid('clinic_id').references(() => clinics.id),
    title: text('title').notNull(),
    body: text('body').notNull(),
    species: text('species').array(),
    published: boolean('published').notNull().default(false),
    ...timestamps,
  },
  (t) => [index('knowledge_articles_clinic_idx').on(t.clinicId)],
)

export const knowledgeChunks = pgTable(
  'knowledge_chunks',
  {
    id: idColumn(),
    articleId: uuid('article_id')
      .notNull()
      .references(() => knowledgeArticles.id, { onDelete: 'cascade' }),
    chunkIndex: integer('chunk_index').notNull(),
    content: text('content').notNull(),
    embedding: vector('embedding', { dimensions: EMBEDDING_DIMENSIONS }).notNull(),
    ...timestamps,
  },
  (t) => [
    index('knowledge_chunks_embedding_idx').using('hnsw', t.embedding.op('vector_cosine_ops')),
    index('knowledge_chunks_article_idx').on(t.articleId, t.chunkIndex),
  ],
)

export type KnowledgeArticle = typeof knowledgeArticles.$inferSelect
export type NewKnowledgeArticle = typeof knowledgeArticles.$inferInsert
export type KnowledgeChunk = typeof knowledgeChunks.$inferSelect
export type NewKnowledgeChunk = typeof knowledgeChunks.$inferInsert
