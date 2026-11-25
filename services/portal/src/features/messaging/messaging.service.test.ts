import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecordingProvider } from '../../../test/fakes/recording-provider.js';
import { FakeClinicsRepository } from '../../../test/fakes/clinics.repository.js';
import { FakeClock } from '../../../test/fakes/clock.js';
import { FakeConversationsRepository } from '../../../test/fakes/conversations.repository.js';
import { recordingLogger } from '../../../test/fakes/logger.js';
import { fakeNotifications } from '../../../test/fakes/notifications.js';
import { FakeOwnersRepository } from '../../../test/fakes/owners.repository.js';
import { FakePetsRepository } from '../../../test/fakes/pets.repository.js';
import { FakePublisher } from '../../../test/fakes/publisher.js';
import { FakeRecordsRepository } from '../../../test/fakes/records.repository.js';
import { FakeUsersRepository } from '../../../test/fakes/users.repository.js';
import type { Actor } from '../../common/auth/actor.js';
import { NotFoundError } from '../../common/http/errors.js';
import { MessagingService } from './messaging.service.js';

const closed = { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null };

describe('MessagingService', () => {
  let conversations: FakeConversationsRepository;
  let publisher: FakePublisher;
  let provider: RecordingProvider;
  let log: ReturnType<typeof recordingLogger>;
  let service: MessagingService;
  let notifications: ReturnType<typeof fakeNotifications>;
  let mia: Actor;
  let vetA: Actor;
  let vetB: Actor;
  let maxId: string;

  beforeEach(async () => {
    const users = new FakeUsersRepository();
    const owners = new FakeOwnersRepository(users);
    const pets = new FakePetsRepository(owners, users);
    const clinics = new FakeClinicsRepository();
    const records = new FakeRecordsRepository({ pets, owners, users });
    conversations = new FakeConversationsRepository({ owners, pets, users });
    publisher = new FakePublisher();
    provider = new RecordingProvider();
    log = recordingLogger();
    const clock = new FakeClock(new Date('2026-06-14T10:00:00.000Z'));
    const clinicA = (
      await clinics.create({
        slug: 'a',
        name: 'A',
        address: '',
        timezone: 'Europe/Berlin',
        openingHours: closed,
      })
    ).id;
    const clinicB = (
      await clinics.create({
        slug: 'b',
        name: 'B',
        address: '',
        timezone: 'Europe/Berlin',
        openingHours: closed,
      })
    ).id;
    const m = await owners.createWithUser(
      { clinicId: clinicA, email: 'mia@x', passwordHash: 'h', role: 'owner', displayName: 'Mia' },
      { phone: '1' },
    );
    mia = { sub: m.user.id, role: 'owner', clinicId: clinicA };
    const va = await users.create({
      clinicId: clinicA,
      email: 'va@x',
      passwordHash: 'h',
      role: 'vet',
      displayName: 'Vet A',
    });
    const vb = await users.create({
      clinicId: clinicB,
      email: 'vb@x',
      passwordHash: 'h',
      role: 'vet',
      displayName: 'Vet B',
    });
    vetA = { sub: va.id, role: 'vet', clinicId: clinicA };
    vetB = { sub: vb.id, role: 'vet', clinicId: clinicB };
    maxId = (
      await pets.create({
        clinicId: clinicA,
        ownerId: m.owner.id,
        name: 'Max',
        species: 'dog',
        sex: 'male',
        birthDate: '2019-01-01',
      })
    ).id;
    notifications = fakeNotifications(clock);
    service = new MessagingService({
      conversations,
      owners,
      pets,
      users,
      clinics,
      records,
      notifications: notifications.service,
      publisher,
      provider,
      clock,
      demoReplies: null,
      log,
    });
  });

  it('triages an owner message after answering and tells the clinic to refresh', async () => {
    const started = await service.start(mia, {
      subject: 'Max',
      body: 'He is vomiting since last night',
      petId: maxId,
    });
    expect(started.conversation.conversation.triage).toBeNull();
    await vi.waitFor(() =>
      expect(conversations.rows[0]?.triage).toMatchObject({ urgency: 'soon', suggestedAction: 'book' }),
    );
    expect(publisher.of('message:new').map((c) => c.userId)).toContain(vetA.sub);
    const triageRequest = provider.requests.find((r) => r.system.includes('agent: inbox-triage'));
    expect(triageRequest?.system).toContain('Species: dog.');
    expect(JSON.parse(triageRequest!.messages[0]!.content)).toMatchObject({ pet: { name: 'Max' } });
  });

  it('notifies every vet of a new owner thread, and only the owner of a vet reply', async () => {
    const started = await service.start(mia, { subject: 'Max', body: 'Annual check-up?', petId: maxId });
    expect(notifications.repo.rows.map((n) => [n.recipientUserId, n.kind])).toEqual([
      [vetA.sub, 'message.received'],
    ]);
    await service.reply(vetA, started.conversation.conversation.id, 'Yes, book any slot.');
    expect(notifications.repo.rows.map((n) => n.recipientUserId)).toEqual([vetA.sub, mia.sub]);
  });

  it('does not triage a vet reply and logs a failed triage instead of failing the message', async () => {
    const started = await service.start(mia, { subject: 'Max', body: 'Annual check-up?', petId: maxId });
    await vi.waitFor(() => expect(conversations.rows[0]?.triage).toMatchObject({ urgency: 'routine' }));
    const before = provider.requests.length;
    await service.reply(vetA, started.conversation.conversation.id, 'Yes, book any slot.');
    expect(provider.requests).toHaveLength(before);
    provider.complete = async () => {
      throw new Error('model down');
    };
    const messages = await service.reply(
      mia,
      started.conversation.conversation.id,
      'Thanks, he coughs a bit too',
    );
    expect(messages).toHaveLength(3);
    await vi.waitFor(() => expect(log.warnings.map((w) => w.message)).toContain('inbox triage failed'));
    expect(conversations.rows[0]?.triage).toMatchObject({ urgency: 'routine' });
  });

  it('suggests quick replies for the side that is viewing and hides threads of other clinics', async () => {
    const started = await service.start(mia, { subject: 'Max', body: 'Still scratching', petId: maxId });
    const id = started.conversation.conversation.id;
    const forVet = await service.quickReplies(vetA, id);
    const forOwner = await service.quickReplies(mia, id);
    expect(forVet).toHaveLength(3);
    expect(forOwner).toHaveLength(3);
    expect(forVet).not.toEqual(forOwner);
    const quick = provider.requests.filter((r) => r.system.includes('agent: quick-replies'));
    expect(JSON.parse(quick[0]!.messages[0]!.content)).toMatchObject({
      replyingAs: 'vet',
      pet: { name: 'Max' },
    });
    expect(JSON.parse(quick[1]!.messages[0]!.content)).toMatchObject({ replyingAs: 'owner' });
    await expect(service.quickReplies(vetB, id)).rejects.toBeInstanceOf(NotFoundError);
  });
});
