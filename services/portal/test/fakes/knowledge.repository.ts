import type { ChunkHit, ChunkInput, KnowledgeRepo } from '../../src/features/admin/knowledge.repository.js';
import type { KnowledgeArticle, NewKnowledgeArticle } from '../../src/db/schema/knowledge.js';
import { baseRow, stripUndefined } from './ids.js';

export function materializeArticle(row: NewKnowledgeArticle): KnowledgeArticle {
  const base = baseRow();
  return {
    id: row.id ?? base.id,
    clinicId: row.clinicId ?? null,
    title: row.title,
    body: row.body,
    species: row.species ?? null,
    published: row.published ?? false,
    createdAt: row.createdAt ?? base.createdAt,
    updatedAt: row.updatedAt ?? base.updatedAt,
  };
}

function cosine(a: number[], b: number[]): number {
  let dot = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) dot += (a[i] ?? 0) * (b[i] ?? 0);
  return 1 - dot;
}

export class FakeKnowledgeRepository implements KnowledgeRepo {
  rows: KnowledgeArticle[] = [];
  chunks = new Map<string, ChunkInput[]>();

  async listAll(): Promise<KnowledgeArticle[]> {
    return [...this.rows].sort((a, b) => a.title.localeCompare(b.title));
  }
  async findById(id: string): Promise<KnowledgeArticle | undefined> {
    return this.rows.find((a) => a.id === id);
  }
  async create(row: NewKnowledgeArticle): Promise<KnowledgeArticle> {
    const created = materializeArticle(row);
    this.rows.push(created);
    return created;
  }
  async update(id: string, patch: Partial<NewKnowledgeArticle>): Promise<KnowledgeArticle | undefined> {
    const idx = this.rows.findIndex((a) => a.id === id);
    const current = this.rows[idx];
    if (!current) return undefined;
    const updated = materializeArticle({ ...current, ...stripUndefined(patch), id: current.id });
    this.rows[idx] = updated;
    return updated;
  }
  async remove(id: string): Promise<void> {
    this.rows = this.rows.filter((a) => a.id !== id);
    this.chunks.delete(id);
  }
  async replaceChunks(articleId: string, chunks: ChunkInput[]): Promise<number> {
    this.chunks.set(articleId, chunks);
    return chunks.length;
  }
  async countChunksByArticle(): Promise<Map<string, number>> {
    return new Map([...this.chunks.entries()].map(([articleId, chunks]) => [articleId, chunks.length]));
  }
  async countChunks(articleId: string): Promise<number> {
    return this.chunks.get(articleId)?.length ?? 0;
  }
  async searchChunks(
    clinicId: string,
    species: string | null,
    embedding: number[],
    limit: number,
  ): Promise<ChunkHit[]> {
    const hits: ChunkHit[] = [];
    for (const a of this.rows) {
      if (!a.published) continue;
      if (a.clinicId !== null && a.clinicId !== clinicId) continue;
      if (species && a.species && !a.species.includes(species)) continue;
      for (const c of this.chunks.get(a.id) ?? []) {
        hits.push({
          articleId: a.id,
          chunkIndex: c.index,
          title: a.title,
          content: c.content,
          distance: cosine(c.embedding, embedding),
        });
      }
    }
    return hits.sort((x, y) => x.distance - y.distance).slice(0, limit);
  }
}
