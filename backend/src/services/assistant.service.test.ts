import { beforeEach, describe, expect, it } from 'vitest';
import { FakeClinicsRepository } from '../../test/fakes/clinics.repository.js';
import { FakeClock } from '../../test/fakes/clock.js';
import { FakeKnowledgeRepository } from '../../test/fakes/knowledge.repository.js';
import { FakeOwnersRepository } from '../../test/fakes/owners.repository.js';
import { FakePetsRepository } from '../../test/fakes/pets.repository.js';
import { FakeRecordsRepository } from '../../test/fakes/records.repository.js';
import { FakeUsersRepository } from '../../test/fakes/users.repository.js';
import type { Actor } from '../common/actor.js';
import { fakeEmbedding, FakeProvider } from '../common/ai/providers/fake.provider.js';
import { ForbiddenError, NotFoundError, RateLimitError } from '../common/errors.js';
import { DAY_MS } from '../common/time.js';
import { AssistantService } from './assistant.service.js';

const closed = { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null };

describe('AssistantService', () => {
  let users: FakeUsersRepository;
  let owners: FakeOwnersRepository;
  let pets: FakePetsRepository;
  let records: FakeRecordsRepository;
  let knowledge: FakeKnowledgeRepository;
  let clinics: FakeClinicsRepository;
  let provider: FakeProvider;
  let clock: FakeClock;
  let service: AssistantService;
  let clinicA: string;
  let clinicB: string;
  let mia: Actor;
  let sam: Actor;
  let maxId: string;
  let lunaId: string;

  beforeEach(async () => {
    users = new FakeUsersRepository();
    owners = new FakeOwnersRepository(users);
    pets = new FakePetsRepository(owners, users);
    records = new FakeRecordsRepository({ pets, owners, users });
    knowledge = new FakeKnowledgeRepository();
    clinics = new FakeClinicsRepository();
    provider = new FakeProvider();
    clock = new FakeClock(new Date('2026-06-15T10:00:00.000Z'));
    service = new AssistantService(pets, owners, records, knowledge, clinics, provider, clock, 3);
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
    expect(reply.answer).toBe('Scripted answer for: How do I care for his ears?');
    expect(reply.citations).toEqual([{ articleId: expect.any(String), label: 'Dog ears' }]);
    const ctx = JSON.parse(provider.requests[0]!.messages[0]!.content) as {
      chunks: { title: string }[];
      records: { data: unknown }[];
    };
    expect(ctx.chunks.map((c) => c.title)).toEqual(['Dog ears']);
    expect(ctx.records).toEqual([expect.objectContaining({ data: { kg: 32 } })]);
    expect(JSON.stringify(ctx)).not.toContain('Luna secret');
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
});
