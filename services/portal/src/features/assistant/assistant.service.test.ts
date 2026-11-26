import { beforeEach, describe, expect, it } from 'vitest';
import { RecordingProvider } from '../../../test/fakes/recording-provider.js';
import { FakeAssistantConversationsRepository } from '../../../test/fakes/assistant-conversations.repository.js';
import { FakeClinicsRepository } from '../../../test/fakes/clinics.repository.js';
import { FakeClock } from '../../../test/fakes/clock.js';
import { FakeKnowledgeRepository } from '../../../test/fakes/knowledge.repository.js';
import { FakeOwnersRepository } from '../../../test/fakes/owners.repository.js';
import { FakePetsRepository } from '../../../test/fakes/pets.repository.js';
import { FakeRecordsRepository } from '../../../test/fakes/records.repository.js';
import { FakeUsersRepository } from '../../../test/fakes/users.repository.js';
import type { Actor } from '../../common/auth/actor.js';
import { fakeEmbedding } from '../../common/ai/providers/fake.provider.js';
import { ForbiddenError, NotFoundError, RateLimitError } from '../../common/http/errors.js';
import { DAY_MS } from '../../common/time.js';
import { AssistantService, turnsOf } from './assistant.service.js';

const closed = { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null };

describe('AssistantService', () => {
  let users: FakeUsersRepository;
  let owners: FakeOwnersRepository;
  let pets: FakePetsRepository;
  let records: FakeRecordsRepository;
  let knowledge: FakeKnowledgeRepository;
  let clinics: FakeClinicsRepository;
  let provider: RecordingProvider;
  let conversations: FakeAssistantConversationsRepository;
  let clock: FakeClock;
  let service: AssistantService;
  let clinicA: string;
  let clinicB: string;
  let mia: Actor;
  let sam: Actor;
  let maxId: string;
  let lunaId: string;
  let rexId: string;

  beforeEach(async () => {
    users = new FakeUsersRepository();
    owners = new FakeOwnersRepository(users);
    pets = new FakePetsRepository(owners, users);
    records = new FakeRecordsRepository({ pets, owners, users });
    knowledge = new FakeKnowledgeRepository();
    clinics = new FakeClinicsRepository();
    provider = new RecordingProvider();
    clock = new FakeClock(new Date('2026-06-15T10:00:00.000Z'));
    conversations = new FakeAssistantConversationsRepository();
    service = new AssistantService({
      pets,
      owners,
      conversations,
      records,
      knowledge,
      clinics,
      provider,
      clock,
      dailyLimit: 3,
    });
    clinicA = (
      await clinics.create({
        slug: 'a',
        name: 'North Paws',
        address: '',
        timezone: 'UTC',
        openingHours: closed,
      })
    ).id;
    clinicB = (
      await clinics.create({
        slug: 'b',
        name: 'South Tails',
        address: '',
        timezone: 'UTC',
        openingHours: closed,
      })
    ).id;
    const m = await owners.createWithUser(
      { clinicId: clinicA, email: 'mia@x', passwordHash: 'h', role: 'owner', displayName: 'Mia' },
      { phone: '1' },
    );
    const s = await owners.createWithUser(
      { clinicId: clinicA, email: 'sam@x', passwordHash: 'h', role: 'owner', displayName: 'Sam' },
      { phone: '1' },
    );
    mia = { sub: m.user.id, role: 'owner', clinicId: clinicA };
    sam = { sub: s.user.id, role: 'owner', clinicId: clinicA };
    maxId = (
      await pets.create({ ownerId: m.owner.id, clinicId: clinicA, name: 'Max', species: 'dog', sex: 'male' })
    ).id;
    rexId = (
      await pets.create({ ownerId: m.owner.id, clinicId: clinicA, name: 'Rex', species: 'dog', sex: 'male' })
    ).id;
    lunaId = (
      await pets.create({
        ownerId: s.owner.id,
        clinicId: clinicA,
        name: 'Luna',
        species: 'cat',
        sex: 'female',
      })
    ).id;
    await records.create({
      petId: maxId,
      clinicId: clinicA,
      authorUserId: 'v',
      kind: 'weight',
      occurredAt: new Date('2026-06-01'),
      data: { kg: 32 },
    });
    await records.create({
      petId: lunaId,
      clinicId: clinicA,
      authorUserId: 'v',
      kind: 'note',
      occurredAt: new Date('2026-06-01'),
      data: { text: 'Luna secret' },
    });
    const ears = await knowledge.create({
      clinicId: clinicA,
      title: 'Dog ears',
      body: 'b',
      species: ['dog'],
      published: true,
    });
    await knowledge.replaceChunks(ears.id, [
      {
        index: 0,
        content: 'Dry your dog ears after swimming',
        embedding: fakeEmbedding('Dry your dog ears after swimming'),
      },
    ]);
    const rabbit = await knowledge.create({
      clinicId: clinicB,
      title: 'Rabbit teeth',
      body: 'b',
      species: ['rabbit'],
      published: true,
    });
    await knowledge.replaceChunks(rabbit.id, [
      { index: 0, content: 'Rabbit teeth grow', embedding: fakeEmbedding('Rabbit teeth grow') },
    ]);
    const cats = await knowledge.create({
      clinicId: clinicA,
      title: 'Cat care',
      body: 'b',
      species: ['cat'],
      published: true,
    });
    await knowledge.replaceChunks(cats.id, [
      { index: 0, content: 'Cats groom', embedding: fakeEmbedding('Cats groom') },
    ]);
  });

  it('scope is always { ownerId, petId }: retrieval includes the pet’s records and the clinic’s plus global knowledge articles filtered by species; the response includes citations { recordId? articleId? }[]', async () => {
    const reply = await service.ask(mia, maxId, 'How do I care for his ears?');
    expect(reply.answer).toBe(
      "This demo has used all its AI requests, so the assistant can't answer. Message the clinic instead.",
    );
    expect(reply.citations).toEqual([{ articleId: expect.any(String), label: 'Dog ears' }]);
    const ctx = JSON.parse(provider.requests[0]!.messages[0]!.content) as {
      chunks: { title: string }[];
      records: { data: unknown }[];
    };
    expect(ctx.chunks.map((c) => c.title)).toEqual(['Dog ears']);
    expect(ctx.records).toEqual([expect.objectContaining({ data: { kg: 32 } })]);
    expect(JSON.stringify(ctx)).not.toContain('Luna secret');
  });

  it('a general question needs no pet: it is answered from knowledge alone and saved without a pet', async () => {
    const reply = await service.ask(mia, null, 'How often should a dog be wormed?');
    const ctx = JSON.parse(provider.requests[0]!.messages[0]!.content) as { records: unknown[] };
    expect(ctx.records).toEqual([]);
    expect(conversations.rows).toEqual([expect.objectContaining({ id: reply.conversationId, petId: null })]);
    await service.ask(mia, null, 'And a cat?', reply.conversationId);
    expect(conversations.rows).toHaveLength(1);
    await expect(service.ask(mia, maxId, 'His ears?', reply.conversationId)).rejects.toThrow(
      'Conversation not found',
    );
  });

  it('suggestBooking → suggestedAppointment with urgency and 30 minutes', async () => {
    const reply = await service.ask(mia, maxId, 'Should I book a visit?');
    expect(reply.suggestedAppointment).toEqual({ urgency: 'routine', durationMinutes: 30 });
    expect((await service.ask(mia, maxId, 'What does he weigh?')).suggestedAppointment).toBeUndefined();
  });

  it('never answers about another owner’s pet (403) or a pet of another clinic (404); vets and admins are refused', async () => {
    await expect(service.ask(sam, maxId, 'q')).rejects.toBeInstanceOf(ForbiddenError);
    await expect(service.ask({ ...mia, clinicId: clinicB }, maxId, 'q')).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(service.ask(mia, '00000000-0000-4000-8000-000000000000', 'q')).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(
      service.ask({ sub: 'v', role: 'vet', clinicId: clinicA }, maxId, 'q'),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('rate limit: 20 (here 3) questions per owner per day, counted per owner, reset the next day', async () => {
    await service.ask(mia, maxId, 'one');
    await service.ask(mia, maxId, 'two');
    await service.ask(mia, maxId, 'three');
    await expect(service.ask(mia, maxId, 'four')).rejects.toBeInstanceOf(RateLimitError);
    await expect(service.ask(sam, lunaId, 'other owner')).resolves.toBeTruthy();
    clock.advance(DAY_MS);
    await expect(service.ask(mia, maxId, 'next day')).resolves.toBeTruthy();
  });

  it('citations the model invents outside the retrieved context are dropped', async () => {
    provider.complete = async () => ({
      text: '',
      json: {
        answer: 'a',
        citations: [{ articleId: 'made-up' }, { recordId: 'made-up' }],
        suggestBooking: false,
      },
      usage: { inputTokens: 1, outputTokens: 1 },
    });
    const reply = await service.ask(mia, maxId, 'q');
    expect(reply.citations).toEqual([]);
  });

  it('a question without a conversation id starts one titled with the question (80 characters) and stores both turns with the citations', async () => {
    const question = `  How do I care for his ears?   ${'x'.repeat(100)}`;
    const reply = await service.ask(mia, maxId, question);
    expect(reply.title).toBe(`How do I care for his ears? ${'x'.repeat(52)}`);
    expect(reply.title).toHaveLength(80);
    expect(conversations.rows).toEqual([
      expect.objectContaining({
        id: reply.conversationId,
        petId: maxId,
        clinicId: clinicA,
        title: reply.title,
      }),
    ]);
    const stored = await conversations.messages(reply.conversationId);
    expect(stored.map((m) => [m.role, m.content])).toEqual([
      ['user', question],
      ['assistant', reply.answer],
    ]);
    expect(stored[1]!.citations).toEqual([{ articleId: expect.any(String), label: 'Dog ears' }]);
    expect(stored[1]!.createdAt.getTime()).toBeGreaterThan(stored[0]!.createdAt.getTime());
  });

  it('a follow-up reads the history from the store, keeps the title, bumps updatedAt and stores the suggested visit', async () => {
    const first = await service.ask(mia, maxId, 'Why does he scratch?');
    clock.advance(60_000);
    const other = await service.ask(mia, rexId, 'Is Rex due for shots?');
    clock.advance(60_000);
    const second = await service.ask(mia, maxId, 'Should I book a visit?', first.conversationId);
    expect(second.conversationId).toBe(first.conversationId);
    expect(second.title).toBe('Why does he scratch?');
    const sent = provider.requests.at(-1)!.messages;
    expect(sent.slice(0, 2)).toEqual([
      { role: 'user', content: 'Why does he scratch?' },
      { role: 'assistant', content: first.answer },
    ]);
    expect(sent).toHaveLength(3);
    const thread = await service.conversation(mia, first.conversationId);
    expect(thread.messages).toHaveLength(4);
    expect(thread.messages[3]!.suggestedAppointment).toEqual({ urgency: 'routine', durationMinutes: 30 });
    expect(thread.conversation.updatedAt.getTime()).toBeGreaterThanOrEqual(clock.now().getTime());
    const listed = await service.list(mia);
    expect(listed.map((c) => [c.id, c.messageCount])).toEqual([
      [first.conversationId, 4],
      [other.conversationId, 2],
    ]);
    expect((await service.list(mia, rexId)).map((c) => c.id)).toEqual([other.conversationId]);
  });

  it('owners only reach their own conversations: another owner or clinic gets 404, a vet 403; a conversation stays with its pet', async () => {
    const mine = await service.ask(mia, maxId, 'q');
    expect(await service.list(sam)).toEqual([]);
    await expect(service.conversation(sam, mine.conversationId)).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.remove(sam, mine.conversationId)).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      service.conversation({ ...mia, clinicId: clinicB }, mine.conversationId),
    ).rejects.toBeInstanceOf(ForbiddenError);
    const vet: Actor = { sub: 'v', role: 'vet', clinicId: clinicA };
    await expect(service.list(vet)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(service.conversation(vet, mine.conversationId)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(service.ask(sam, lunaId, 'q', mine.conversationId)).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.ask(mia, rexId, 'q', mine.conversationId)).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.ask(mia, maxId, 'q', '00000000-0000-4000-8000-000000000000')).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(await conversations.messages(mine.conversationId)).toHaveLength(2);
  });

  it('delete removes the conversation and its messages; a second delete is 404', async () => {
    const mine = await service.ask(mia, maxId, 'q');
    await service.remove(mia, mine.conversationId);
    expect(conversations.rows).toEqual([]);
    expect(conversations.messageRows).toEqual([]);
    await expect(service.remove(mia, mine.conversationId)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('a conversation deleted while its answer was on the way is 404 and stores nothing', async () => {
    const mine = await service.ask(mia, maxId, 'q');
    const complete = provider.complete.bind(provider);
    provider.complete = async (request) => {
      await service.remove(mia, mine.conversationId);
      return complete(request);
    };
    await expect(service.ask(mia, maxId, 'follow-up', mine.conversationId)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(conversations.messageRows).toEqual([]);
    provider.complete = complete;
  });

  it('a failed answer stores nothing and gives the question back to the daily limit', async () => {
    const complete = provider.complete.bind(provider);
    provider.complete = async () => {
      throw new Error('model down');
    };
    await expect(service.ask(mia, maxId, 'one')).rejects.toThrow('model down');
    expect(conversations.rows).toEqual([]);
    provider.complete = complete;
    await service.ask(mia, maxId, 'one');
    await service.ask(mia, maxId, 'two');
    await service.ask(mia, maxId, 'three');
    await expect(service.ask(mia, maxId, 'four')).rejects.toBeInstanceOf(RateLimitError);
  });

  it('turnsOf pairs each answer with the question before it and skips an unanswered question', () => {
    const at = new Date();
    const message = (role: 'user' | 'assistant', content: string) => ({
      id: content,
      conversationId: 'c',
      role,
      content,
      citations: [],
      suggestedAppointment: null,
      createdAt: at,
    });
    expect(
      turnsOf([
        message('assistant', 'orphan'),
        message('user', 'q1'),
        message('user', 'q2'),
        message('assistant', 'a2'),
      ]),
    ).toEqual([{ question: 'q2', answer: 'a2' }]);
  });
});
