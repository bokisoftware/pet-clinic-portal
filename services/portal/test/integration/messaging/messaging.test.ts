import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { seedAll, seedOwner, seedPet, seedUser } from '../../helpers/seed.js';

type Triage = { urgency: string; reason: string; suggestedAction: string };
type Conversation = {
  id: string;
  subject: string;
  status: string;
  unread: boolean;
  lastMessageFromClinic: boolean;
  triage?: Triage | null;
};

describe('messaging between owners and their clinic', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
    app.activeUsers.clear();
  });

  const get = (user: string, url: string) =>
    app.inject({ method: 'GET', url, headers: authHeader(app, user) });
  const post = (user: string, url: string, payload?: object) =>
    app.inject({ method: 'POST', url, headers: authHeader(app, user), ...(payload ? { payload } : {}) });

  it('shows the seeded threads to the right people with unread state', async () => {
    const ben = await get('benCarter', '/api/v1/conversations');
    const subjects = ben.json<Conversation[]>().map((c) => c.subject);
    expect(subjects).toEqual(["Luna's teeth", 'Max still scratching his ear'].sort().reverse());
    expect(ben.json<Conversation[]>().find((c) => c.subject.startsWith('Max'))?.unread).toBe(true);
    expect((await get('benCarter', '/api/v1/conversations/unread-count')).json()).toEqual({ count: 2 });
    expect(
      (await get('miaWalker', '/api/v1/conversations')).json<Conversation[]>().map((c) => c.subject),
    ).toEqual(['Max still scratching his ear']);
    expect((await get('samRiversNorth', '/api/v1/conversations/unread-count')).json()).toEqual({ count: 1 });
    expect((await get('williamClark', '/api/v1/conversations?status=open')).json()).toEqual([]);
    expect((await get('benCarter', '/api/v1/conversations?mine=true')).json<Conversation[]>()).toHaveLength(
      1,
    );
    expect((await get('admin', '/api/v1/conversations')).statusCode).toBe(403);
  });

  it('an owner writes, the clinic replies, the owner is notified, and reading clears the badge', async () => {
    const started = await post('miaWalker', '/api/v1/conversations', {
      subject: 'Max not eating',
      body: 'Max skipped breakfast and dinner.',
      petId: seedPet('max').id,
    });
    expect(started.statusCode).toBe(201);
    const id = started.json<{ conversation: { id: string } }>().conversation.id;

    const inbox = await get('annJames', '/api/v1/conversations?unread=true');
    expect(inbox.json<Conversation[]>().map((c) => c.id)).toContain(id);
    const thread = await get('annJames', `/api/v1/conversations/${id}`);
    expect(thread.json()).toMatchObject({
      conversation: {
        subject: 'Max not eating',
        pet: { name: 'Max' },
        owner: { displayName: 'Mia Walker' },
      },
      messages: [{ body: 'Max skipped breakfast and dinner.', author: { fromClinic: false } }],
    });
    expect((await post('annJames', `/api/v1/conversations/${id}/read`)).json<{ count: number }>().count).toBe(
      1,
    );

    const draft = await post('annJames', `/api/v1/conversations/${id}/draft-reply`);
    expect(draft.json<{ draft: string }>().draft.length).toBeGreaterThan(0);
    const replied = await post('annJames', `/api/v1/conversations/${id}/messages`, {
      body: 'Please bring her in today.',
    });
    expect(replied.json<{ author: { fromClinic: boolean } }[]>().at(-1)?.author.fromClinic).toBe(true);
    const notifications = await get('miaWalker', '/api/v1/notifications');
    expect(
      notifications.json<{ items: { kind: string; data: { conversationId?: string } }[] }>().items[0],
    ).toMatchObject({
      kind: 'message.received',
      data: { conversationId: id },
    });
    const mine = (await get('miaWalker', '/api/v1/conversations')).json<Conversation[]>();
    expect(mine.find((c) => c.id === id)).toMatchObject({ unread: true, lastMessageFromClinic: true });
    await post('miaWalker', `/api/v1/conversations/${id}/read`);
    expect(
      (await get('miaWalker', '/api/v1/conversations')).json<Conversation[]>().find((c) => c.id === id)
        ?.unread,
    ).toBe(false);
  });

  it('staff close, reopen by reply, assign; outsiders get 404 and bad input 400', async () => {
    const id = '00000000-0000-4000-8000-000900000001';
    const closed = await app.inject({
      method: 'PATCH',
      url: `/api/v1/conversations/${id}`,
      headers: authHeader(app, 'annJames'),
      payload: { status: 'closed', assignedVetUserId: seedUser('annJames').id },
    });
    expect(closed.json()).toMatchObject({ status: 'closed', assignedVet: { displayName: 'Dr. Ann James' } });
    await post('miaWalker', `/api/v1/conversations/${id}/messages`, { body: 'One more question.' });
    expect((await get('annJames', `/api/v1/conversations/${id}`)).json()).toMatchObject({
      conversation: { status: 'open' },
    });

    expect((await get('williamClark', `/api/v1/conversations/${id}`)).statusCode).toBe(404);
    expect((await get('samRiversNorth', `/api/v1/conversations/${id}`)).statusCode).toBe(404);
    const ownerPatch = await app.inject({
      method: 'PATCH',
      url: `/api/v1/conversations/${id}`,
      headers: authHeader(app, 'miaWalker'),
      payload: { status: 'closed' },
    });
    expect(ownerPatch.statusCode).toBe(403);
    const foreignVet = await app.inject({
      method: 'PATCH',
      url: `/api/v1/conversations/${id}`,
      headers: authHeader(app, 'annJames'),
      payload: { assignedVetUserId: seedUser('williamClark').id },
    });
    expect(foreignVet.statusCode).toBe(400);
    expect((await post('miaWalker', '/api/v1/conversations', { subject: ' ', body: 'x' })).statusCode).toBe(
      400,
    );
    expect(
      (
        await post('miaWalker', '/api/v1/conversations', {
          subject: 'x',
          body: 'y',
          petId: seedPet('luna').id,
        })
      ).statusCode,
    ).toBe(400);
    expect((await post('annJames', '/api/v1/conversations', { subject: 'x', body: 'y' })).statusCode).toBe(
      400,
    );
    const byVet = await post('annJames', '/api/v1/conversations', {
      subject: 'Vaccination reminder',
      body: 'Max is due for his booster.',
      ownerId: seedOwner('miaWalker').id,
    });
    expect(byVet.json()).toMatchObject({ conversation: { assignedVet: { displayName: 'Dr. Ann James' } } });
  });

  it('triages an owner message for the clinic only; the owner never sees it', async () => {
    const started = await post('miaWalker', '/api/v1/conversations', {
      subject: 'Max is limping',
      body: 'Max has been limping on his left front leg since yesterday and it looks worse.',
      petId: seedPet('max').id,
    });
    expect(started.statusCode).toBe(201);
    const id = started.json<{ conversation: { id: string } }>().conversation.id;
    expect('triage' in started.json<{ conversation: Conversation }>().conversation).toBe(false);

    await expect
      .poll(
        async () =>
          (await get('annJames', `/api/v1/conversations/${id}`)).json<{ conversation: Conversation }>()
            .conversation.triage,
        { timeout: 5000 },
      )
      .toMatchObject({ urgency: 'soon', suggestedAction: 'book' });
    const listed = (await get('annJames', '/api/v1/conversations'))
      .json<Conversation[]>()
      .find((c) => c.id === id);
    expect(listed?.triage?.reason.length).toBeGreaterThan(0);
    expect(listed?.triage?.reason.length).toBeLessThanOrEqual(120);

    const forOwner = (await get('miaWalker', `/api/v1/conversations/${id}`)).json<{
      conversation: Conversation;
    }>();
    expect('triage' in forOwner.conversation).toBe(false);
    const ownerList = (await get('miaWalker', '/api/v1/conversations')).json<Conversation[]>();
    expect(ownerList.every((c) => !('triage' in c))).toBe(true);

    const seeded = (await get('benCarter', '/api/v1/conversations')).json<Conversation[]>();
    expect(seeded.find((c) => c.subject === "Luna's teeth")?.triage).toBeNull();
  });

  it('suggests quick replies for the viewer and hides threads of other clinics', async () => {
    const id = '00000000-0000-4000-8000-000900000001';
    const forVet = await get('annJames', `/api/v1/conversations/${id}/quick-replies`);
    expect(forVet.statusCode).toBe(200);
    const vetSuggestions = forVet.json<{ suggestions: string[] }>().suggestions;
    expect(vetSuggestions.length).toBeGreaterThan(0);
    expect(vetSuggestions.length).toBeLessThanOrEqual(3);
    for (const text of vetSuggestions) expect(text.length).toBeLessThanOrEqual(80);
    const forOwner = await get('miaWalker', `/api/v1/conversations/${id}/quick-replies`);
    expect(forOwner.statusCode).toBe(200);
    expect(forOwner.json<{ suggestions: string[] }>().suggestions).not.toEqual(vetSuggestions);
    expect((await get('williamClark', `/api/v1/conversations/${id}/quick-replies`)).statusCode).toBe(404);
    expect((await get('samRiversNorth', `/api/v1/conversations/${id}/quick-replies`)).statusCode).toBe(404);
    expect((await get('admin', `/api/v1/conversations/${id}/quick-replies`)).statusCode).toBe(403);
  });
});
