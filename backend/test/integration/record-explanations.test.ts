import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FakeProvider } from '../../src/common/ai/providers/fake.provider.js';
import * as schema from '../../src/domain/schema/index.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { manifest, seedAll, seedClinic, seedPet } from '../helpers/seed.js';

describe('record explanations API', () => {
  let app: FastifyInstance;
  let provider: FakeProvider;

  beforeAll(async () => {
    provider = new FakeProvider();
    app = await buildTestApp({ provider });
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
    provider.requests.length = 0;
  });

  const max = () => seedPet('max').id;
  const explanationUrl = (recordId: string, extra = '') =>
    `/api/v1/pets/${max()}/records/${recordId}/explanation${extra}`;
  const explainRequests = () => provider.requests.filter((r) => /agent: record-explain/.test(r.system));

  async function addLab(): Promise<string> {
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/pets/${max()}/records`,
      payload: {
        kind: 'lab',
        occurredAt: new Date(Date.now() - 3_600_000).toISOString(),
        data: { test: 'ALT', result: '140', unit: 'U/L', referenceRange: '10-100', flag: 'high' },
      },
      headers: authHeader(app, 'anaNovak'),
    });
    expect(res.statusCode).toBe(201);
    return (res.json() as { id: string }).id;
  }

  it('GET explanation: 200 for the owner with a plain-language text; the second call, by staff or admin, is served from the cache', async () => {
    const recordId = await addLab();
    const first = await app.inject({
      method: 'GET',
      url: explanationUrl(recordId),
      headers: authHeader(app, 'miaWalker'),
    });
    expect(first.statusCode).toBe(200);
    const { text } = first.json() as { text: string };
    expect(text).toContain('ALT');
    expect(text).toContain('vet');
    expect(explainRequests()).toHaveLength(1);

    const cached = await app.deps.db
      .select()
      .from(schema.recordExplanations)
      .where(eq(schema.recordExplanations.recordId, recordId));
    expect(cached).toEqual([expect.objectContaining({ recordId, text, model: 'fake' })]);

    for (const [key, extra] of [
      ['anaNovak', ''],
      ['admin', `?clinicId=${seedClinic('northPaws').id}`],
    ] as const) {
      const again = await app.inject({
        method: 'GET',
        url: explanationUrl(recordId, extra),
        headers: authHeader(app, key),
      });
      expect(again.statusCode, key).toBe(200);
      expect(again.json()).toEqual({ text });
    }
    expect(explainRequests()).toHaveLength(1);
  });

  it('GET explanation: 200 for the seeded visit; 400 for a weight record', async () => {
    const visit = await app.inject({
      method: 'GET',
      url: explanationUrl(manifest().records['maxVisit']!),
      headers: authHeader(app, 'miaWalker'),
    });
    expect(visit.statusCode).toBe(200);
    expect((visit.json() as { text: string }).text.length).toBeGreaterThan(20);
    const weight = await app.inject({
      method: 'GET',
      url: explanationUrl(manifest().records['maxWeight1']!),
      headers: authHeader(app, 'miaWalker'),
    });
    expect(weight.statusCode).toBe(400);
  });

  it('GET explanation: 404 for an owner of another clinic and a vet of another clinic, 403 for another owner of the clinic, 404 when the record belongs to another pet, 401 without a token', async () => {
    const recordId = await addLab();
    for (const [key, status] of [
      ['samRiversSouth', 404],
      ['weiChen', 404],
      ['samRiversNorth', 403],
    ] as const) {
      const res = await app.inject({
        method: 'GET',
        url: explanationUrl(recordId),
        headers: authHeader(app, key),
      });
      expect(res.statusCode, key).toBe(status);
    }
    const otherPet = await app.inject({
      method: 'GET',
      url: `/api/v1/pets/${seedPet('luna').id}/records/${recordId}/explanation`,
      headers: authHeader(app, 'anaNovak'),
    });
    expect(otherPet.statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: explanationUrl(recordId) })).statusCode).toBe(401);
    expect(explainRequests()).toHaveLength(0);
  });
});
