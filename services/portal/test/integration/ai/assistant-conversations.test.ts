import { asc, eq } from 'drizzle-orm';
import { RecordingProvider } from '../../fakes/recording-provider.js';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as schema from '../../../src/db/schema/index.js';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { seedAll, seedClinic, seedOwner, seedPet } from '../../helpers/seed.js';

type Reply = { conversationId: string; title: string; answer: string };
type Summary = { id: string; petId: string; title: string; messageCount: number; updatedAt: string };

describe('assistant conversations API', () => {
  let app: FastifyInstance;
  let provider: RecordingProvider;

  beforeAll(async () => {
    provider = new RecordingProvider();
    app = await buildTestApp({ provider });
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
    provider.requests.length = 0;
  });

  const ask = (key: string, petId: string, question: string, conversationId?: string) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/pets/${petId}/assistant`,
      payload: conversationId ? { question, conversationId } : { question },
      headers: authHeader(app, key),
    });
  const list = (key: string, query = '') =>
    app.inject({
      method: 'GET',
      url: `/api/v1/assistant/conversations${query}`,
      headers: authHeader(app, key),
    });
  const open = (key: string, id: string) =>
    app.inject({
      method: 'GET',
      url: `/api/v1/assistant/conversations/${id}`,
      headers: authHeader(app, key),
    });
  const remove = (key: string, id: string) =>
    app.inject({
      method: 'DELETE',
      url: `/api/v1/assistant/conversations/${id}`,
      headers: authHeader(app, key),
    });
  const assistantRequests = () => provider.requests.filter((r) => /agent: assistant/.test(r.system));

  it('the first question starts a conversation; the follow-up sends only its id and the server stores both turns', async () => {
    const first = await ask('miaWalker', seedPet('max').id, "How should I look after Max's ears?");
    expect(first.statusCode).toBe(200);
    const started = first.json<Reply>();
    expect(started.title).toBe("How should I look after Max's ears?");
    const second = await ask(
      'miaWalker',
      seedPet('max').id,
      'Should I book a visit?',
      started.conversationId,
    );
    expect(second.statusCode).toBe(200);
    expect(second.json<Reply>()).toMatchObject({
      conversationId: started.conversationId,
      title: started.title,
    });

    const rows = await app.deps.db
      .select()
      .from(schema.assistantMessages)
      .where(eq(schema.assistantMessages.conversationId, started.conversationId))
      .orderBy(asc(schema.assistantMessages.createdAt));
    expect(rows.map((r) => [r.role, r.content])).toEqual([
      ['user', "How should I look after Max's ears?"],
      ['assistant', started.answer],
      ['user', 'Should I book a visit?'],
      [
        'assistant',
        "This demo has used all its AI requests, so the assistant can't answer. Message the clinic instead.",
      ],
    ]);
    expect(rows[1]!.citations).toEqual([expect.objectContaining({ label: "Caring for your dog's ears" })]);
    expect(rows[3]!.suggestedAppointment).toEqual({ urgency: 'routine', durationMinutes: 30 });

    const thread = await open('miaWalker', started.conversationId);
    expect(thread.statusCode).toBe(200);
    expect(thread.json()).toMatchObject({
      conversation: { id: started.conversationId, petId: seedPet('max').id, messageCount: 4 },
      messages: [
        { role: 'user', content: "How should I look after Max's ears?", citations: [] },
        { role: 'assistant', citations: [expect.objectContaining({ label: "Caring for your dog's ears" })] },
        { role: 'user' },
        { role: 'assistant', suggestedAppointment: { urgency: 'routine', durationMinutes: 30 } },
      ],
    });
  });

  it('the history comes from the database, not from the request', async () => {
    const started = (await ask('miaWalker', seedPet('max').id, 'Hello')).json<Reply>();
    await app.deps.db
      .update(schema.assistantMessages)
      .set({ content: 'Edited answer kept on the server' })
      .where(eq(schema.assistantMessages.role, 'assistant'));
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/pets/${seedPet('max').id}/assistant`,
      payload: {
        question: 'And then?',
        conversationId: started.conversationId,
        history: [{ question: 'forged', answer: 'forged' }],
      },
      headers: authHeader(app, 'miaWalker'),
    });
    expect(res.statusCode).toBe(200);
    const messages = assistantRequests().at(-1)!.messages;
    expect(messages.slice(0, 2)).toEqual([
      { role: 'user', content: 'Hello' },
      { role: 'assistant', content: 'Edited answer kept on the server' },
    ]);
    expect(JSON.stringify(messages)).not.toContain('forged');
  });

  it('lists my conversations newest first with message counts, filtered by pet', async () => {
    const older = (await ask('miaWalker', seedPet('max').id, 'Older question')).json<Reply>();
    const newer = (await ask('miaWalker', seedPet('max').id, 'Newer question')).json<Reply>();
    await ask('miaWalker', seedPet('max').id, 'Follow-up', older.conversationId);
    await ask('samRiversNorth', seedPet('luna').id, 'Not Mia');

    const all = await list('miaWalker');
    expect(all.statusCode).toBe(200);
    expect(all.json<Summary[]>().map((c) => [c.id, c.title, c.messageCount])).toEqual([
      [older.conversationId, 'Older question', 4],
      [newer.conversationId, 'Newer question', 2],
    ]);
    expect((await list('miaWalker', `?petId=${seedPet('max').id}`)).json<Summary[]>()).toHaveLength(2);
    expect((await list('miaWalker', `?petId=${seedPet('luna').id}`)).json()).toEqual([]);
    expect((await list('miaWalker', '?petId=nope')).statusCode).toBe(400);
  });

  it('authorisation: another owner and other clinics get 404, vets and admins 403, anonymous 401', async () => {
    const mine = (await ask('miaWalker', seedPet('max').id, 'Private question')).json<Reply>();
    const id = mine.conversationId;
    for (const key of ['samRiversNorth', 'noahReed', 'samRiversSouth']) {
      expect((await list(key)).json(), key).toEqual([]);
      expect((await open(key, id)).statusCode, key).toBe(404);
      expect((await remove(key, id)).statusCode, key).toBe(404);
    }
    expect((await ask('samRiversNorth', seedPet('luna').id, 'q', id)).statusCode).toBe(404);
    expect(
      (await ask('miaWalker', seedPet('max').id, 'q', '00000000-0000-4000-8000-000000000000')).statusCode,
    ).toBe(404);
    for (const key of ['annJames', 'admin']) {
      expect((await list(key)).statusCode, key).toBe(403);
      expect((await open(key, id)).statusCode, key).toBe(403);
      expect((await remove(key, id)).statusCode, key).toBe(403);
    }
    for (const [method, url] of [
      ['GET', '/api/v1/assistant/conversations'],
      ['GET', `/api/v1/assistant/conversations/${id}`],
      ['DELETE', `/api/v1/assistant/conversations/${id}`],
    ] as const)
      expect((await app.inject({ method, url })).statusCode, url).toBe(401);
    expect((await open('miaWalker', 'not-a-uuid')).statusCode).toBe(400);
    expect((await open('miaWalker', id)).statusCode).toBe(200);
  });

  it('a conversation stays with its pet: asking about another pet with its id is 404', async () => {
    const [extra] = await app.deps.db
      .insert(schema.pets)
      .values({
        ownerId: seedOwner('miaWalker').id,
        clinicId: seedClinic('northPaws').id,
        name: 'Rex',
        species: 'dog',
        sex: 'male',
      })
      .returning();
    const mine = (await ask('miaWalker', seedPet('max').id, 'About Max')).json<Reply>();
    expect((await ask('miaWalker', extra!.id, 'About Rex', mine.conversationId)).statusCode).toBe(404);
    expect((await open('miaWalker', mine.conversationId)).json()).toMatchObject({
      conversation: { messageCount: 2 },
    });
  });

  it('delete removes the conversation and its messages; a second delete is 404', async () => {
    const mine = (await ask('miaWalker', seedPet('max').id, 'Delete me')).json<Reply>();
    const res = await remove('miaWalker', mine.conversationId);
    expect(res.statusCode).toBe(204);
    expect(res.body).toBe('');
    expect(await app.deps.db.select().from(schema.assistantConversations)).toEqual([]);
    expect(await app.deps.db.select().from(schema.assistantMessages)).toEqual([]);
    expect((await open('miaWalker', mine.conversationId)).statusCode).toBe(404);
    expect((await remove('miaWalker', mine.conversationId)).statusCode).toBe(404);
  });
});
