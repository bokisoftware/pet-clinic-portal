import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { manifest, seedAll, seedPet } from '../../helpers/seed.js';

describe('assistant API', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp({}, { assistantDailyLimit: 2 });
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
  });

  const ask = (key: string, petId: string, question = "How should I look after Max's ears?") =>
    app.inject({
      method: 'POST',
      url: `/api/v1/pets/${petId}/assistant`,
      payload: { question },
      headers: authHeader(app, key),
    });

  it('200: scripted answer grounded in the seed, citing the north-paws ears article; booking suggested on "book"', async () => {
    const res = await ask('miaWalker', seedPet('max').id);
    expect(res.statusCode).toBe(200);
    expect(res.json().answer).toBe(
      "This demo has used all its AI requests, so the assistant can't answer. Message the clinic instead.",
    );
    expect(res.json().citations).toEqual([
      { articleId: manifest().knowledgeArticles['dogEars'], label: "Caring for your dog's ears" },
    ]);
    expect(res.json().suggestedAppointment).toBeUndefined();
    const book = await ask('miaWalker', seedPet('max').id, 'Should I book a visit?');
    expect(book.statusCode).toBe(200);
    expect(book.json().suggestedAppointment).toEqual({ urgency: 'routine', durationMinutes: 30 });
  });

  it('429 after the daily limit; 403 another owner; 404 another clinic; 403 vet; 400 empty question; 401 anonymous', async () => {
    await ask('samRiversNorth', seedPet('luna').id, 'a');
    await ask('samRiversNorth', seedPet('luna').id, 'b');
    expect((await ask('samRiversNorth', seedPet('luna').id, 'c')).statusCode).toBe(429);
    expect((await ask('samRiversNorth', seedPet('max').id)).statusCode).toBe(403);
    expect((await ask('noahReed', seedPet('max').id)).statusCode).toBe(404);
    expect((await ask('annJames', seedPet('max').id)).statusCode).toBe(403);
    expect((await ask('miaWalker', seedPet('max').id, '')).statusCode).toBe(400);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/v1/pets/${seedPet('max').id}/assistant`,
          payload: { question: 'q' },
        })
      ).statusCode,
    ).toBe(401);
  });
});
