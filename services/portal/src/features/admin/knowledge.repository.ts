import { and, asc, cosineDistance, desc, eq, isNull, or, sql } from 'drizzle-orm';
import type { Db } from '../../db/connection.js';
import {
  knowledgeArticles,
  knowledgeChunks,
  type KnowledgeArticle,
  type NewKnowledgeArticle,
} from '../../db/schema/knowledge.js';
import { firstRow } from '../../db/rows.js';

export type ChunkInput = { index: number; content: string; embedding: number[] };
export type ChunkHit = {
  articleId: string;
  chunkIndex: number;
  title: string;
  content: string;
  distance: number;
};

export interface KnowledgeRepo {
  listAll(): Promise<KnowledgeArticle[]>;
  findById(id: string): Promise<KnowledgeArticle | undefined>;
  create(row: NewKnowledgeArticle): Promise<KnowledgeArticle>;
  update(id: string, patch: Partial<NewKnowledgeArticle>): Promise<KnowledgeArticle | undefined>;
  replaceChunks(articleId: string, chunks: ChunkInput[]): Promise<number>;
  remove(id: string): Promise<void>;
  countChunks(articleId: string): Promise<number>;
  countChunksByArticle(): Promise<Map<string, number>>;
  searchChunks(
    clinicId: string,
    species: string | null,
    embedding: number[],
    limit: number,
  ): Promise<ChunkHit[]>;
}

export class KnowledgeRepository implements KnowledgeRepo {
  constructor(private readonly db: Db) {}

  async listAll(): Promise<KnowledgeArticle[]> {
    return this.db.select().from(knowledgeArticles).orderBy(asc(knowledgeArticles.title));
  }

  async findById(id: string): Promise<KnowledgeArticle | undefined> {
    const [row] = await this.db.select().from(knowledgeArticles).where(eq(knowledgeArticles.id, id)).limit(1);
    return row;
  }

  async create(row: NewKnowledgeArticle): Promise<KnowledgeArticle> {
    const created = firstRow(
      await this.db.insert(knowledgeArticles).values(row).returning(),
      'knowledge_articles',
    );
    return created;
  }

  async update(id: string, patch: Partial<NewKnowledgeArticle>): Promise<KnowledgeArticle | undefined> {
    const [updated] = await this.db
      .update(knowledgeArticles)
      .set(patch)
      .where(eq(knowledgeArticles.id, id))
      .returning();
    return updated;
  }

  async remove(id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.delete(knowledgeChunks).where(eq(knowledgeChunks.articleId, id));
      await tx.delete(knowledgeArticles).where(eq(knowledgeArticles.id, id));
    });
  }

  async replaceChunks(articleId: string, chunks: ChunkInput[]): Promise<number> {
    return this.db.transaction(async (tx) => {
      await tx.delete(knowledgeChunks).where(eq(knowledgeChunks.articleId, articleId));
      if (chunks.length === 0) return 0;
      await tx.insert(knowledgeChunks).values(
        chunks.map((chunk) => ({
          articleId,
          chunkIndex: chunk.index,
          content: chunk.content,
          embedding: chunk.embedding,
        })),
      );
      return chunks.length;
    });
  }

  async countChunksByArticle(): Promise<Map<string, number>> {
    const rows = await this.db
      .select({ articleId: knowledgeChunks.articleId, n: sql<number>`count(*)::int` })
      .from(knowledgeChunks)
      .groupBy(knowledgeChunks.articleId);
    return new Map(rows.map((row) => [row.articleId, row.n]));
  }

  async countChunks(articleId: string): Promise<number> {
    const [row] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(knowledgeChunks)
      .where(eq(knowledgeChunks.articleId, articleId));
    return row?.n ?? 0;
  }

  async searchChunks(
    clinicId: string,
    species: string | null,
    embedding: number[],
    limit: number,
  ): Promise<ChunkHit[]> {
    const distance = cosineDistance(knowledgeChunks.embedding, embedding);
    const speciesFilter = species
      ? or(isNull(knowledgeArticles.species), sql`${species} = ANY(${knowledgeArticles.species})`)
      : undefined;
    return this.db
      .select({
        articleId: knowledgeArticles.id,
        chunkIndex: knowledgeChunks.chunkIndex,
        title: knowledgeArticles.title,
        content: knowledgeChunks.content,
        distance: sql<number>`(${distance})::float`,
      })
      .from(knowledgeChunks)
      .innerJoin(knowledgeArticles, eq(knowledgeArticles.id, knowledgeChunks.articleId))
      .where(
        and(
          eq(knowledgeArticles.published, true),
          or(eq(knowledgeArticles.clinicId, clinicId), isNull(knowledgeArticles.clinicId)),
          speciesFilter,
        ),
      )
      .orderBy(distance, desc(knowledgeArticles.updatedAt))
      .limit(limit);
  }
}
