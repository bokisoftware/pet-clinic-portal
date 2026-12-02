import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { EMBEDDING_DIMENSIONS } from '../../../src/common/ai/provider.js';
import { fakeEmbedding } from '../../../src/common/ai/providers/fake.provider.js';
import * as schema from '../../../src/db/schema/index.js';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { manifest, seedAll, seedClinic } from '../../helpers/seed.js';

describe('knowledge API and search', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
  });

  it('GET /admin/knowledge: 200 with the seeded articles and their chunk counts; 403 vet; 401 anonymous', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/knowledge',
      headers: authHeader(app, 'admin'),
    });
    expect(res.statusCode).toBe(200);
    const rows: { id: string; chunkCount: number; clinicId: string | null }[] = res.json();
    expect(rows.map((r) => r.id).sort()).toEqual(Object.values(manifest().knowledgeArticles).sort());
    expect(rows.every((r) => r.chunkCount >= 1)).toBe(true);
    expect(rows.find((r) => r.id === manifest().knowledgeArticles['coreVaccines'])?.clinicId).toBeNull();
    expect(
      (
        await app.inject({
          method: 'GET',
          url: '/api/v1/admin/knowledge',
          headers: authHeader(app, 'annJames'),
        })
      ).statusCode,
    ).toBe(403);
    expect((await app.inject({ method: 'GET', url: '/api/v1/admin/knowledge' })).statusCode).toBe(401);
  });

  it('POST /admin/knowledge: 201 creates, chunks and embeds; 400 unknown clinic; 400 empty title', async () => {
    const body = {
      clinicId: seedClinic('northPaws').id,
      title: 'Grooming at home',
      body: 'Brush gently.\n\nReward calm behaviour.',
      species: ['dog', 'cat'],
      published: true,
    };
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge',
      payload: body,
      headers: authHeader(app, 'admin'),
    });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ title: 'Grooming at home', chunkCount: 1, published: true });
    const chunks = await app.deps.db
      .select()
      .from(schema.knowledgeChunks)
      .where(eq(schema.knowledgeChunks.articleId, res.json().id));
    expect(chunks).toHaveLength(1);
    expect(chunks[0]?.embedding).toHaveLength(EMBEDDING_DIMENSIONS);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/v1/admin/knowledge',
          payload: { ...body, clinicId: '00000000-0000-4000-8000-000000000000' },
          headers: authHeader(app, 'admin'),
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/v1/admin/knowledge',
          payload: { ...body, title: '' },
          headers: authHeader(app, 'admin'),
        })
      ).statusCode,
    ).toBe(400);
  });

  it('PATCH /admin/knowledge/:id: 200 re-embeds on a body change; 404 unknown', async () => {
    const id = manifest().knowledgeArticles['dogEars']!;
    const before = (
      await app.inject({ method: 'GET', url: '/api/v1/admin/knowledge', headers: authHeader(app, 'admin') })
    )
      .json()
      .find((r: { id: string }) => r.id === id);
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/knowledge/${id}`,
      payload: { body: 'Rewritten short body.' },
      headers: authHeader(app, 'admin'),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().chunkCount).toBe(1);
    expect(before.chunkCount).toBeGreaterThanOrEqual(1);
    expect(
      (
        await app.inject({
          method: 'PATCH',
          url: '/api/v1/admin/knowledge/00000000-0000-4000-8000-000000000000',
          payload: { title: 'x' },
          headers: authHeader(app, 'admin'),
        })
      ).statusCode,
    ).toBe(404);
  });

  it('search is scoped: a dog query sees dog and global articles, a rabbit query only rabbit and all-species ones', async () => {
    const hits = await app.deps.repos.knowledge.searchChunks(
      seedClinic('northPaws').id,
      'dog',
      fakeEmbedding('dog ears swimming moisture infection'),
      10,
    );
    const articleIds = new Set(hits.map((h) => h.articleId));
    expect(articleIds.has(manifest().knowledgeArticles['dogEars']!)).toBe(true);
    expect(articleIds.has(manifest().knowledgeArticles['coreVaccines']!)).toBe(true);
    expect(articleIds.has(manifest().knowledgeArticles['rabbitDental']!)).toBe(false);
    expect(hits[0]?.articleId).toBe(manifest().knowledgeArticles['dogEars']);
    const rabbit = await app.deps.repos.knowledge.searchChunks(
      seedClinic('southTails').id,
      'rabbit',
      fakeEmbedding('rabbit teeth hay chewing'),
      10,
    );
    const rabbitIds = new Set(rabbit.map((h) => h.articleId));
    expect(rabbitIds.has(manifest().knowledgeArticles['rabbitDental']!)).toBe(true);
    expect(rabbitIds.has(manifest().knowledgeArticles['rabbitGutStasis']!)).toBe(true);
    for (const dogOrCatOnly of ['dogEars', 'coreVaccines', 'toxicFoods', 'dogWeight', 'catUrinary'])
      expect(rabbitIds.has(manifest().knowledgeArticles[dogOrCatOnly]!)).toBe(false);
  });
});
