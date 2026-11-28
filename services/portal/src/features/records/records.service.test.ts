import { recordingLogger } from '../../../test/fakes/logger.js';
import { beforeEach, describe, expect, it } from 'vitest';
import { FakeClock } from '../../../test/fakes/clock.js';
import { fakeNotifications } from '../../../test/fakes/notifications.js';
import { FakeOwnersRepository } from '../../../test/fakes/owners.repository.js';
import { FakePetsRepository } from '../../../test/fakes/pets.repository.js';
import { FakeRecordExplanationsRepository } from '../../../test/fakes/record-explanations.repository.js';
import { FakeRecordsRepository } from '../../../test/fakes/records.repository.js';
import { FakeUsersRepository } from '../../../test/fakes/users.repository.js';
import type { Actor } from '../../common/auth/actor.js';
import { RecordingProvider } from '../../../test/fakes/recording-provider.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../common/http/errors.js';
import { RecordsService } from './records.service.js';

const A = 'clinic-a';
const B = 'clinic-b';

describe('RecordsService', () => {
  let records: FakeRecordsRepository;
  let explanations: FakeRecordExplanationsRepository;
  let pets: FakePetsRepository;
  let owners: FakeOwnersRepository;
  let users: FakeUsersRepository;
  let clock: FakeClock;
  let service: RecordsService;
  let notifications: ReturnType<typeof fakeNotifications>;
  let mia: Actor;
  let sam: Actor;
  let vetA: Actor;
  let vetB: Actor;
  let admin: Actor;
  let maxId: string;

  beforeEach(async () => {
    users = new FakeUsersRepository();
    owners = new FakeOwnersRepository(users);
    pets = new FakePetsRepository(owners, users);
    records = new FakeRecordsRepository();
    explanations = new FakeRecordExplanationsRepository();
    clock = new FakeClock(new Date('2026-06-15T10:00:00.000Z'));
    notifications = fakeNotifications(clock);
    service = new RecordsService({
      records,
      pets,
      owners,
      explanations,
      notifications: notifications.service,
      provider: new RecordingProvider(),
      clock,
    });
    const m = await owners.createWithUser(
      { clinicId: A, email: 'mia@x', passwordHash: 'h', role: 'owner', displayName: 'Mia' },
      { phone: '1' },
    );
    const s = await owners.createWithUser(
      { clinicId: A, email: 'sam@x', passwordHash: 'h', role: 'owner', displayName: 'Sam' },
      { phone: '1' },
    );
    mia = { sub: m.user.id, role: 'owner', clinicId: A };
    sam = { sub: s.user.id, role: 'owner', clinicId: A };
    const va = await users.create({
      clinicId: A,
      email: 'va@x',
      passwordHash: 'h',
      role: 'vet',
      displayName: 'Vet A',
    });
    const vb = await users.create({
      clinicId: B,
      email: 'vb@x',
      passwordHash: 'h',
      role: 'vet',
      displayName: 'Vet B',
    });
    vetA = { sub: va.id, role: 'vet', clinicId: A };
    vetB = { sub: vb.id, role: 'vet', clinicId: B };
    admin = { sub: 'admin', role: 'admin' };
    maxId = (
      await pets.create({ ownerId: m.owner.id, clinicId: A, name: 'Max', species: 'dog', sex: 'male' })
    ).id;
  });

  const weight = (kg: number, occurredAt = '2026-06-15T09:00:00.000Z') => ({
    kind: 'weight' as const,
    occurredAt,
    data: { kg },
  });

  describe('create: role rules', () => {
    it('owners can add a weight and a note, marked as theirs, and nothing else', async () => {
      await service.create(mia, maxId, weight(32.5));
      await service.create(mia, maxId, {
        kind: 'note',
        occurredAt: '2026-06-15T09:00:00.000Z',
        data: { text: 'Itchy ears' },
      });
      await expect(
        service.create(mia, maxId, {
          kind: 'medication',
          occurredAt: '2026-06-15T09:00:00.000Z',
          data: { name: 'Drops', dosage: '5 drops' },
        }),
      ).rejects.toBeInstanceOf(ForbiddenError);
      expect(records.rows).toHaveLength(2);
      expect(
        records.rows.every((r) => r.authorUserId === mia.sub && r.clinicId === A && r.byOwner === true),
      ).toBe(true);
    });

    it('only vets can create vaccination and visit records', async () => {
      const vacc = {
        kind: 'vaccination' as const,
        occurredAt: '2026-06-15T09:00:00.000Z',
        data: { vaccine: 'Rabies', nextDueAt: '2027-06-15' },
      };
      await expect(service.create(mia, maxId, vacc)).rejects.toBeInstanceOf(ForbiddenError);
      await service.create(vetA, maxId, vacc);
      const visit = {
        kind: 'visit' as const,
        occurredAt: '2026-06-15T09:00:00.000Z',
        data: { diagnosis: 'Otitis', medications: [], followUpAt: '2026-06-29' },
      };
      await expect(service.create(mia, maxId, visit)).rejects.toBeInstanceOf(ForbiddenError);
      await service.create(vetA, maxId, visit);
      expect(records.rows).toHaveLength(2);
    });

    it('admins do not author records', async () => {
      await expect(service.create(admin, maxId, weight(1))).rejects.toBeInstanceOf(ForbiddenError);
    });

    it("an owner cannot add records to another owner's pet; a vet of another clinic gets 404", async () => {
      await expect(service.create(sam, maxId, weight(1))).rejects.toBeInstanceOf(ForbiddenError);
      await expect(service.create(vetB, maxId, weight(1))).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('create: data rules', () => {
    it('occurred_at cannot be in the future', async () => {
      await expect(service.create(mia, maxId, weight(30, '2026-06-15T10:00:01.000Z'))).rejects.toBeInstanceOf(
        ValidationError,
      );
      await service.create(mia, maxId, weight(30, '2026-06-15T10:00:00.000Z'));
    });

    it('weight records require kg > 0', async () => {
      await expect(service.create(mia, maxId, weight(0))).rejects.toBeInstanceOf(ValidationError);
      await expect(service.create(mia, maxId, weight(-2))).rejects.toBeInstanceOf(ValidationError);
    });

    it('drops properties the kind does not define', async () => {
      const note = await service.create(mia, maxId, {
        kind: 'note',
        occurredAt: '2026-06-15T09:00:00.000Z',
        data: { text: 'hi', kg: 3 },
      });
      expect(note.data).toEqual({ text: 'hi' });
    });

    it('data must match the kind: a weight payload is rejected for a note', async () => {
      await expect(
        service.create(mia, maxId, { kind: 'note', occurredAt: '2026-06-15T09:00:00.000Z', data: { kg: 3 } }),
      ).rejects.toBeInstanceOf(ValidationError);
    });

    it('vaccination records take a vaccine and an optional next due date; visit records a diagnosis and medications, duration optional', async () => {
      await expect(
        service.create(vetA, maxId, {
          kind: 'vaccination',
          occurredAt: '2026-06-15T09:00:00.000Z',
          data: { vaccine: '' },
        }),
      ).rejects.toBeInstanceOf(ValidationError);
      await expect(
        service.create(vetA, maxId, {
          kind: 'visit',
          occurredAt: '2026-06-15T09:00:00.000Z',
          data: { diagnosis: 'x', medications: [{ name: '', dosage: 'b' }] },
        }),
      ).rejects.toBeInstanceOf(ValidationError);
      const asNeeded = await service.create(vetA, maxId, {
        kind: 'visit',
        occurredAt: '2026-06-15T09:00:00.000Z',
        data: { diagnosis: 'x', medications: [{ name: 'a', dosage: 'as needed' }] },
      });
      expect(asNeeded.kind).toBe('visit');
      const ok = await service.create(vetA, maxId, {
        kind: 'visit',
        occurredAt: '2026-06-15T09:00:00.000Z',
        data: { diagnosis: 'x', medications: [{ name: 'a', dosage: 'b', durationDays: 3 }] },
      });
      expect(ok.kind).toBe('visit');
    });
  });

  describe('records agent (section 7)', () => {
    it('a visit record created by a vet gets an owner-facing summary; other kinds stay null', async () => {
      const visit = await service.create(vetA, maxId, {
        kind: 'visit',
        occurredAt: '2026-06-15T09:00:00.000Z',
        data: { diagnosis: 'Mild otitis externa', medications: [] },
      });
      expect(visit.summary).toContain('Max was seen today');
      const w = await service.create(vetA, maxId, weight(30));
      expect(w.summary).toBeNull();
    });

    it('a summary failure never blocks the record: summary is null and the reason is logged', async () => {
      const failing = new RecordingProvider();
      failing.complete = async () => {
        throw new Error('down');
      };
      const log = recordingLogger();
      const svc = new RecordsService({
        records,
        pets,
        owners,
        explanations,
        notifications: notifications.service,
        provider: failing,
        clock,
        log,
      });
      const visit = await svc.create(vetA, maxId, {
        kind: 'visit',
        occurredAt: '2026-06-15T09:00:00.000Z',
        data: { diagnosis: 'x', medications: [] },
      });
      expect(visit.summary).toBeNull();
      expect(log.warnings).toEqual([
        { fields: { err: 'down', petId: maxId }, message: 'visit summary fell back to none' },
      ]);
    });

    it('structureVisitNotes: vets of the clinic get a draft echoing the first line; owners and other clinics are refused', async () => {
      const draft = await service.structureVisitNotes(
        vetA,
        maxId,
        'Mild otitis externa, left ear\nDrops twice daily',
      );
      expect(draft.diagnosis).toBe('Mild otitis externa, left ear');
      await expect(service.structureVisitNotes(mia, maxId, 'x')).rejects.toBeInstanceOf(ForbiddenError);
      await expect(service.structureVisitNotes(vetB, maxId, 'x')).rejects.toBeInstanceOf(NotFoundError);
      await expect(service.structureVisitNotes(vetA, maxId, '   ')).rejects.toBeInstanceOf(ValidationError);
    });

    it('refineNotes: vets of the clinic get clean prose or SOAP; owners, other clinics and empty notes are refused', async () => {
      expect(await service.refineNotes(vetA, maxId, '  bar,  eating well ', 'prose')).toBe(
        'Bar, eating well.',
      );
      const soap = await service.refineNotes(vetA, maxId, 'eating well', 'soap');
      expect(soap.split('\n').map((line) => line.slice(0, 2))).toEqual(['S:', 'O:', 'A:', 'P:']);
      await expect(service.refineNotes(mia, maxId, 'x', 'prose')).rejects.toBeInstanceOf(ForbiddenError);
      await expect(service.refineNotes(vetB, maxId, 'x', 'prose')).rejects.toBeInstanceOf(NotFoundError);
      await expect(service.refineNotes(vetA, maxId, ' ', 'prose')).rejects.toBeInstanceOf(ValidationError);
    });
  });

  describe('remove', () => {
    const weight = { kind: 'weight' as const, occurredAt: '2026-06-15T09:00:00.000Z', data: { kg: 30 } };

    it('lets the author delete a record for 24 hours, and nobody else', async () => {
      const mine = await service.create(mia, maxId, weight);
      await expect(service.remove(vetA, mine.id)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(service.remove(admin, mine.id)).rejects.toBeInstanceOf(ForbiddenError);
      await service.remove(mia, mine.id);
      expect(records.rows.find((row) => row.id === mine.id)).toBeUndefined();
    });

    it('refuses after 24 hours', async () => {
      const mine = await service.create(vetA, maxId, weight);
      const stored = records.rows.find((row) => row.id === mine.id);
      if (stored) stored.createdAt = new Date('2026-06-15T10:00:00.000Z');
      clock.set(new Date('2026-06-16T10:00:01.000Z'));
      await expect(service.remove(vetA, mine.id)).rejects.toBeInstanceOf(ConflictError);
      expect(records.rows.some((row) => row.id === mine.id)).toBe(true);
    });
  });

  describe('read side', () => {
    it('lists newest first for the owner, any vet of the clinic, and an admin naming the clinic', async () => {
      await service.create(mia, maxId, weight(30, '2026-06-01T09:00:00.000Z'));
      await service.create(mia, maxId, weight(31, '2026-06-10T09:00:00.000Z'));
      const kgs = (rows: { data: unknown }[]) => rows.map((r) => (r.data as { kg: number }).kg);
      expect(kgs(await service.listForPet(mia, maxId, undefined))).toEqual([31, 30]);
      expect(kgs(await service.listForPet(vetA, maxId, undefined))).toEqual([31, 30]);
      expect(kgs(await service.listForPet(admin, maxId, A))).toEqual([31, 30]);
      await expect(service.listForPet(admin, maxId, undefined)).rejects.toBeInstanceOf(ValidationError);
    });

    it("another owner gets 403; another clinic's vet gets 404", async () => {
      await service.create(mia, maxId, weight(30));
      await expect(service.listForPet(sam, maxId, undefined)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(service.listForPet(vetB, maxId, undefined)).rejects.toBeInstanceOf(NotFoundError);
    });

    it('getById applies the same readers as the pet', async () => {
      const r = await service.create(mia, maxId, weight(30));
      expect((await service.getById(mia, r.id, undefined)).id).toBe(r.id);
      expect((await service.getById(vetA, r.id, undefined)).id).toBe(r.id);
      await expect(service.getById(sam, r.id, undefined)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(service.getById(vetB, r.id, undefined)).rejects.toBeInstanceOf(NotFoundError);
      await expect(service.getById(admin, r.id, B)).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('explain', () => {
    const lab = {
      kind: 'lab' as const,
      occurredAt: '2026-06-10T09:00:00.000Z',
      data: { test: 'ALT', result: '140', unit: 'U/L', referenceRange: '10-100', flag: 'high' as const },
    };

    it('explains a lab record for the owner and a vet of the clinic, and caches the text per record', async () => {
      const provider = new RecordingProvider();
      const svc = new RecordsService({
        records,
        pets,
        owners,
        explanations,
        notifications: notifications.service,
        provider,
        clock,
      });
      const r = await svc.create(vetA, maxId, lab);
      const first = await svc.explain(mia, maxId, r.id, undefined);
      expect(first).toContain('ALT');
      expect(first).not.toContain('ask');
      expect(explanations.rows).toEqual([
        expect.objectContaining({ recordId: r.id, text: first, model: 'fake' }),
      ]);
      expect(await svc.explain(vetA, maxId, r.id, undefined)).toBe(first);
      expect(await svc.explain(admin, maxId, r.id, A)).toBe(first);
      expect(provider.requests).toHaveLength(1);
    });

    it('another owner gets 403, another clinic and a record of another pet get 404', async () => {
      const r = await service.create(vetA, maxId, lab);
      const samsPet = await pets.create({
        ownerId: (await owners.findByUserId(A, sam.sub))!.id,
        clinicId: A,
        name: 'Rex',
        species: 'dog',
        sex: 'male',
      });
      await expect(service.explain(sam, maxId, r.id, undefined)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(service.explain(sam, samsPet.id, r.id, undefined)).rejects.toBeInstanceOf(NotFoundError);
      await expect(service.explain(vetB, maxId, r.id, undefined)).rejects.toBeInstanceOf(NotFoundError);
      await expect(service.explain(mia, maxId, 'missing', undefined)).rejects.toBeInstanceOf(NotFoundError);
    });

    it('refuses kinds that have nothing to explain', async () => {
      const r = await service.create(mia, maxId, weight(30));
      await expect(service.explain(mia, maxId, r.id, undefined)).rejects.toBeInstanceOf(ValidationError);
      expect(explanations.rows).toHaveLength(0);
    });

    it('passes a model failure through and caches nothing', async () => {
      const failing = new RecordingProvider();
      failing.complete = async () => {
        throw new Error('down');
      };
      const svc = new RecordsService({
        records,
        pets,
        owners,
        explanations,
        notifications: notifications.service,
        provider: failing,
        clock,
      });
      const r = await svc.create(vetA, maxId, lab);
      await expect(svc.explain(mia, maxId, r.id, undefined)).rejects.toThrow('down');
      expect(explanations.rows).toHaveLength(0);
    });
  });
});
