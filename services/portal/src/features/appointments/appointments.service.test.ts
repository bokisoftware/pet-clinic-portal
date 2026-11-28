import { recordingLogger } from '../../../test/fakes/logger.js';
import { RecordingProvider } from '../../../test/fakes/recording-provider.js';
import { beforeEach, describe, expect, it } from 'vitest';
import { FakeAppointmentsRepository } from '../../../test/fakes/appointments.repository.js';
import { FakeClinicsRepository } from '../../../test/fakes/clinics.repository.js';
import { FakeClock } from '../../../test/fakes/clock.js';
import { fakeNotifications } from '../../../test/fakes/notifications.js';
import { FakeOwnersRepository } from '../../../test/fakes/owners.repository.js';
import { FakePetsRepository } from '../../../test/fakes/pets.repository.js';
import { FakeRecordsRepository } from '../../../test/fakes/records.repository.js';
import { FakeUsersRepository } from '../../../test/fakes/users.repository.js';
import type { Actor } from '../../common/auth/actor.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../common/http/errors.js';
import { HOUR_MS } from '../../common/time.js';
import { AppointmentsService } from './appointments.service.js';
import { formatVisitDate, recordsOfVisit, VisitAssistantService } from './visit-assistant.service.js';
import type { RecordRow } from '../../db/schema/records.js';

const closed = { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null };
const hours = { ...closed, mon: { open: '08:00', close: '18:00' } };

describe('AppointmentsService', () => {
  let users: FakeUsersRepository;
  let owners: FakeOwnersRepository;
  let pets: FakePetsRepository;
  let clinics: FakeClinicsRepository;
  let appointments: FakeAppointmentsRepository;
  let records: FakeRecordsRepository;
  let clock: FakeClock;
  let service: AppointmentsService;
  let visits: VisitAssistantService;
  let notifications: ReturnType<typeof fakeNotifications>;
  let clinicA: string;
  let clinicB: string;
  let mia: Actor;
  let sam: Actor;
  let vetA: Actor;
  let vetA2: Actor;
  let vetB: Actor;
  let admin: Actor;
  let maxId: string;

  beforeEach(async () => {
    users = new FakeUsersRepository();
    owners = new FakeOwnersRepository(users);
    pets = new FakePetsRepository(owners, users);
    clinics = new FakeClinicsRepository();
    appointments = new FakeAppointmentsRepository({ pets, owners, users });
    records = new FakeRecordsRepository({ pets, owners, users });
    clock = new FakeClock(new Date('2026-06-14T10:00:00.000Z'));
    notifications = fakeNotifications(clock);
    service = new AppointmentsService({
      appointments,
      pets,
      users,
      clinics,
      owners,
      notifications: notifications.service,
      provider: new RecordingProvider(),
      clock,
    });
    visits = new VisitAssistantService({
      appointments,
      pets,
      clinics,
      owners,
      records,
      provider: new RecordingProvider(),
      clock,
    });
    clinicA = (
      await clinics.create({
        slug: 'a',
        name: 'A',
        address: '',
        timezone: 'Europe/Berlin',
        openingHours: hours,
      })
    ).id;
    clinicB = (
      await clinics.create({
        slug: 'b',
        name: 'B',
        address: '',
        timezone: 'Europe/Berlin',
        openingHours: hours,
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
    const va = await users.create({
      clinicId: clinicA,
      email: 'va@x',
      passwordHash: 'h',
      role: 'vet',
      displayName: 'Vet A',
    });
    const va2 = await users.create({
      clinicId: clinicA,
      email: 'va2@x',
      passwordHash: 'h',
      role: 'vet',
      displayName: 'Vet A2',
    });
    const vb = await users.create({
      clinicId: clinicB,
      email: 'vb@x',
      passwordHash: 'h',
      role: 'vet',
      displayName: 'Vet B',
    });
    vetA = { sub: va.id, role: 'vet', clinicId: clinicA };
    vetA2 = { sub: va2.id, role: 'vet', clinicId: clinicA };
    vetB = { sub: vb.id, role: 'vet', clinicId: clinicB };
    admin = { sub: 'admin', role: 'admin' };
    maxId = (
      await pets.create({ ownerId: m.owner.id, clinicId: clinicA, name: 'Max', species: 'dog', sex: 'male' })
    ).id;
  });

  const monday10 = '2026-06-15T08:00:00.000Z';
  const book = (over: Partial<Parameters<AppointmentsService['create']>[1]> = {}, actor: Actor = mia) =>
    service.create(actor, {
      petId: maxId,
      vetUserId: vetA.sub,
      startsAt: monday10,
      durationMinutes: 30,
      reason: 'Check-up',
      ...over,
    });

  describe('create', () => {
    it("books at the owner's clinic with the pet's clinic copied, status requested, end = start + duration", async () => {
      const v = await book();
      expect(v.appointment).toMatchObject({
        clinicId: clinicA,
        status: 'requested',
        vetUserId: vetA.sub,
        reason: 'Check-up',
      });
      expect(v.appointment.endsAt.toISOString()).toBe('2026-06-15T08:30:00.000Z');
      expect(v.petName).toBe('Max');
      expect(v.vetDisplayName).toBe('Vet A');
    });

    it('the pet must belong to the acting owner (403) and exist in their clinic (404)', async () => {
      await expect(book({}, sam)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(book({ petId: '00000000-0000-4000-8000-000000000000' })).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });

    it('the vet must be active staff of that clinic → ValidationError', async () => {
      await expect(book({ vetUserId: vetB.sub })).rejects.toBeInstanceOf(ValidationError);
      await users.update(clinicA, vetA.sub, { isActive: false });
      await expect(book()).rejects.toBeInstanceOf(ValidationError);
    });

    it('must be inside clinic opening hours for the clinic time zone', async () => {
      await expect(book({ startsAt: '2026-06-15T05:45:00.000Z' })).rejects.toBeInstanceOf(ValidationError);
      await expect(book({ startsAt: '2026-06-15T15:45:00.000Z' })).rejects.toBeInstanceOf(ValidationError);
      await expect(book({ startsAt: '2026-06-16T08:00:00.000Z' })).rejects.toBeInstanceOf(ValidationError);
      await expect(book({ startsAt: '2026-06-15T15:30:00.000Z' })).resolves.toBeTruthy();
    });

    it('must start in the future, at least 1 hour ahead', async () => {
      clock.set(new Date('2026-06-15T07:30:00.000Z'));
      await expect(book({ startsAt: monday10 })).rejects.toBeInstanceOf(ValidationError);
      clock.set(new Date('2026-06-15T07:00:00.000Z'));
      await expect(book({ startsAt: monday10 })).resolves.toBeTruthy();
    });

    it('duration is 15, 30 or 60 minutes', async () => {
      await expect(book({ durationMinutes: 45 })).rejects.toBeInstanceOf(ValidationError);
      await expect(book({ durationMinutes: 0 })).rejects.toBeInstanceOf(ValidationError);
      await expect(book({ durationMinutes: 60 })).resolves.toBeTruthy();
    });

    it('no overlap per vet → ConflictError; a different vet at the same time is fine', async () => {
      await book();
      await expect(book({ startsAt: '2026-06-15T08:15:00.000Z' })).rejects.toBeInstanceOf(ConflictError);
      await expect(book({ startsAt: '2026-06-15T08:30:00.000Z' })).resolves.toBeTruthy();
      await expect(
        book({ startsAt: '2026-06-15T08:15:00.000Z', vetUserId: vetA2.sub }),
      ).resolves.toBeTruthy();
    });

    it('an owner request is announced to the chosen vet and to the clinic managers, once each', async () => {
      const manager = await users.create({
        clinicId: clinicA,
        email: 'manager@x',
        passwordHash: 'h',
        role: 'vet',
        displayName: 'Manager',
        isManager: true,
      });
      await book({ vetUserId: vetA2.sub });
      await book({ startsAt: '2026-06-15T09:00:00.000Z', vetUserId: manager.id });
      const requested = notifications.repo.rows
        .filter((n) => n.kind === 'appointment.requested')
        .map((n) => n.recipientUserId);
      expect(requested).toEqual([vetA2.sub, manager.id, manager.id]);
    });

    it('a vet books any patient of the clinic as confirmed, with no lead time, and tells the owner and the assigned vet', async () => {
      clock.set(new Date('2026-06-15T07:50:00.000Z'));
      const v = await book({ vetUserId: vetA2.sub }, vetA);
      expect(v.appointment).toMatchObject({ clinicId: clinicA, status: 'confirmed', vetUserId: vetA2.sub });
      const recipients = notifications.repo.rows.map((n) => [n.recipientUserId, n.kind]);
      expect(recipients).toEqual(
        expect.arrayContaining([
          [mia.sub, 'appointment.confirmed'],
          [vetA2.sub, 'appointment.confirmed'],
        ]),
      );
      expect(recipients.some(([recipient]) => recipient === vetA.sub)).toBe(false);
    });

    it('a vet cannot book in the past or a patient of another clinic', async () => {
      await expect(book({ startsAt: '2026-06-14T08:00:00.000Z' }, vetA)).rejects.toBeInstanceOf(
        ValidationError,
      );
      await expect(book({ vetUserId: vetB.sub }, vetB)).rejects.toBeInstanceOf(NotFoundError);
    });

    it('an archived pet cannot be booked', async () => {
      await pets.update(clinicA, maxId, { archivedAt: new Date() });
      await expect(book()).rejects.toBeInstanceOf(ValidationError);
    });
  });

  describe('triage (section 7)', () => {
    it('sets urgency and triage_note from the reason: "breath" → urgent', async () => {
      const v = await book({ reason: 'Coughing and short of breath since last night' });
      expect(v.appointment.urgency).toBe('urgent');
      expect(v.appointment.triageNote).toContain('breathing');
      const routine = await book({ startsAt: '2026-06-15T09:00:00.000Z', reason: 'Annual check-up' });
      expect(routine.appointment.urgency).toBe('routine');
    });

    it('a triage failure never blocks the booking: urgency stays null and the reason is logged', async () => {
      const log = recordingLogger();
      const failing = new RecordingProvider();
      failing.complete = async () => {
        throw new Error('provider down');
      };
      const svc = new AppointmentsService({
        appointments,
        pets,
        users,
        clinics,
        owners,
        notifications: notifications.service,
        provider: failing,
        clock,
        log: log,
      });
      const v = await svc.create(mia, {
        petId: maxId,
        vetUserId: vetA.sub,
        startsAt: monday10,
        durationMinutes: 30,
        reason: 'Check-up',
      });
      expect(v.appointment.status).toBe('requested');
      expect(v.appointment.urgency).toBeNull();
      expect(v.appointment.triageNote).toBeNull();
      expect(log.warnings).toEqual([
        {
          fields: { err: 'provider down', appointmentId: v.appointment.id },
          message: 'triage fell back to no urgency',
        },
      ]);
    });
  });

  describe('history summary', () => {
    it('does not ask the model about a pet with no records, and caches a summary for the day', async () => {
      const provider = new RecordingProvider();
      const summarising = new VisitAssistantService({
        appointments,
        pets,
        clinics,
        owners,
        records,
        provider,
        clock,
      });
      expect(await summarising.patientSynopsis(vetA, maxId)).toEqual([]);
      expect(provider.requests).toHaveLength(0);
      await records.create({
        petId: maxId,
        clinicId: clinicA,
        authorUserId: 'v',
        kind: 'weight',
        occurredAt: new Date('2026-06-10T09:00:00.000Z'),
        data: { kg: 30 },
      });
      const [first, second] = await Promise.all([
        summarising.patientSynopsis(vetA, maxId),
        summarising.patientSynopsis(vetA, maxId),
      ]);
      expect(first).toEqual(second);
      expect(first?.length).toBeGreaterThan(0);
      expect(provider.requests).toHaveLength(1);
    });
  });

  describe('brief (section 7)', () => {
    const rec = (
      kind: 'weight' | 'vaccination' | 'note',
      occurredAt: string,
      data: Record<string, unknown>,
    ) =>
      records.create({
        petId: maxId,
        clinicId: clinicA,
        authorUserId: 'v',
        kind,
        occurredAt: new Date(occurredAt),
        data: data as never,
      });

    it('contains the reason, triage note, the last 5 records, due vaccinations and the weight trend', async () => {
      await rec('weight', '2026-03-01T00:00:00Z', { kg: 30.2 });
      await rec('weight', '2026-05-01T00:00:00Z', { kg: 31.8 });
      await rec('weight', '2026-06-01T00:00:00Z', { kg: 32.5 });
      await rec('vaccination', '2025-06-20T00:00:00Z', { vaccine: 'Rabies', nextDueAt: '2026-06-20' });
      await rec('vaccination', '2025-10-01T00:00:00Z', { vaccine: 'DHPP', nextDueAt: '2026-08-20' });
      await rec('vaccination', '2025-01-01T00:00:00Z', { vaccine: 'Lepto', nextDueAt: '2026-06-01' });
      for (let i = 0; i < 3; i++) await rec('note', `2026-06-0${i + 2}T00:00:00Z`, { text: `n${i}` });
      const a = await book({ reason: 'Follow-up on ear infection' });
      const brief = await visits.brief(vetA, a.appointment.id);
      expect(brief.reason).toBe('Follow-up on ear infection');
      expect(brief.urgency).toBe('routine');
      expect(brief.lastRecords).toHaveLength(5);
      expect(brief.lastRecords[0]?.occurredAt.toISOString()).toBe('2026-06-04T00:00:00.000Z');
      expect(brief.dueVaccinations).toEqual([
        { recordId: expect.any(String), vaccine: 'Lepto', nextDueAt: '2026-06-01', overdue: true },
        { recordId: expect.any(String), vaccine: 'Rabies', nextDueAt: '2026-06-20', overdue: false },
      ]);
      expect(brief.lastWeight).toMatchObject({ kg: 32.5, trend: 'up', deltaKg: 0.7 });
    });

    it('a single weight has no trend; no records yields null and empty lists', async () => {
      const a = await book();
      const empty = await visits.brief(vetA, a.appointment.id);
      expect(empty.lastWeight).toBeNull();
      expect(empty.lastRecords).toEqual([]);
      await rec('weight', '2026-06-01T00:00:00Z', { kg: 30 });
      expect((await visits.brief(vetA, a.appointment.id)).lastWeight).toMatchObject({
        kg: 30,
        trend: null,
        deltaKg: null,
      });
    });

    it('a vet of another clinic gets 404', async () => {
      const a = await book();
      await expect(visits.brief(vetB, a.appointment.id)).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('status machine', () => {
    it('requested → confirmed by a vet of the clinic or an admin', async () => {
      const a = await book();
      expect((await service.confirm(vetA2, a.appointment.id, undefined)).appointment.status).toBe(
        'confirmed',
      );
      const b = await book({ startsAt: '2026-06-15T09:00:00.000Z' });
      expect((await service.confirm(admin, b.appointment.id, clinicA)).appointment.status).toBe('confirmed');
    });

    it('confirmed → completed only by the assigned vet', async () => {
      const a = await book();
      await expect(service.complete(vetA, a.appointment.id)).rejects.toBeInstanceOf(ConflictError);
      await service.confirm(vetA, a.appointment.id, undefined);
      await expect(service.complete(vetA2, a.appointment.id)).rejects.toBeInstanceOf(ForbiddenError);
      expect((await service.complete(vetA, a.appointment.id)).appointment.status).toBe('completed');
    });

    it('a visit is completed only after something was recorded for the pet', async () => {
      const written = new FakeRecordsRepository();
      const strict = new AppointmentsService({
        appointments,
        pets,
        users,
        clinics,
        owners,
        notifications: notifications.service,
        provider: new RecordingProvider(),
        clock,
        records: written,
      });
      const a = await book();
      await strict.confirm(vetA, a.appointment.id, undefined);
      await expect(strict.complete(vetA, a.appointment.id)).rejects.toBeInstanceOf(ValidationError);
      await written.create({
        petId: a.appointment.petId,
        clinicId: clinicA,
        authorUserId: vetA.sub,
        kind: 'note',
        occurredAt: clock.now(),
        data: { text: 'Examined, no findings.' },
        byOwner: false,
      });
      expect((await strict.complete(vetA, a.appointment.id)).appointment.status).toBe('completed');
    });

    it('confirmed → no_show by a vet of the clinic or an admin; not from requested', async () => {
      const a = await book();
      await expect(service.noShow(vetA, a.appointment.id, undefined)).rejects.toBeInstanceOf(ConflictError);
      await service.confirm(vetA, a.appointment.id, undefined);
      expect((await service.noShow(admin, a.appointment.id, clinicA)).appointment.status).toBe('no_show');
    });

    it('anything else is a ConflictError (completed and cancelled are terminal)', async () => {
      const a = await book();
      await service.confirm(vetA, a.appointment.id, undefined);
      await service.complete(vetA, a.appointment.id);
      await expect(service.cancel(vetA, a.appointment.id, 'late', undefined)).rejects.toBeInstanceOf(
        ConflictError,
      );
      await expect(service.confirm(vetA, a.appointment.id, undefined)).rejects.toBeInstanceOf(ConflictError);
      const b = await book({ startsAt: '2026-06-15T09:00:00.000Z' });
      await service.cancel(mia, b.appointment.id, undefined, undefined);
      await expect(service.confirm(vetA, b.appointment.id, undefined)).rejects.toBeInstanceOf(ConflictError);
    });

    it('cross-clinic: a vet of clinic B cannot see or confirm a clinic A appointment (404)', async () => {
      const a = await book();
      await expect(service.get(vetB, a.appointment.id, undefined)).rejects.toBeInstanceOf(NotFoundError);
      await expect(service.confirm(vetB, a.appointment.id, undefined)).rejects.toBeInstanceOf(NotFoundError);
      await expect(service.confirm(admin, a.appointment.id, clinicB)).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('reschedule', () => {
    it('a vet moves a confirmed visit and it stays confirmed; an owner moves theirs and it is requested again', async () => {
      const a = await book();
      await service.confirm(vetA, a.appointment.id, undefined);
      const moved = await service.reschedule(vetA, a.appointment.id, {
        startsAt: '2026-06-15T11:00:00.000Z',
      });
      expect(moved.appointment).toMatchObject({ status: 'confirmed', vetUserId: vetA.sub });
      expect(moved.appointment.startsAt.toISOString()).toBe('2026-06-15T11:00:00.000Z');
      expect(moved.appointment.endsAt.toISOString()).toBe('2026-06-15T11:30:00.000Z');
      const again = await service.reschedule(mia, a.appointment.id, { startsAt: '2026-06-15T11:15:00.000Z' });
      expect(again.appointment.status).toBe('requested');
    });

    it('refuses a time the vet is already booked, a finished visit and the platform admin', async () => {
      const a = await book();
      const b = await book({ startsAt: '2026-06-15T09:00:00.000Z' });
      await expect(
        service.reschedule(vetA, a.appointment.id, { startsAt: '2026-06-15T09:15:00.000Z' }),
      ).rejects.toBeInstanceOf(ConflictError);
      await service.cancel(vetA, b.appointment.id, 'x', undefined);
      await expect(
        service.reschedule(vetA, b.appointment.id, { startsAt: '2026-06-15T12:00:00.000Z' }),
      ).rejects.toBeInstanceOf(ConflictError);
      await expect(
        service.reschedule(admin, a.appointment.id, { startsAt: '2026-06-15T12:00:00.000Z' }),
      ).rejects.toBeInstanceOf(ForbiddenError);
    });
  });

  describe('cancellation policy', () => {
    it('owners may cancel their own appointment up to 2 hours before the start', async () => {
      const a = await book();
      clock.set(new Date(a.appointment.startsAt.getTime() - 2 * HOUR_MS - 1));
      const cancelled = await service.cancel(mia, a.appointment.id, undefined, undefined);
      expect(cancelled.appointment).toMatchObject({
        status: 'cancelled',
        cancelledByUserId: mia.sub,
        cancelReason: null,
      });
    });

    it('owners cannot cancel less than 2 hours before the start → ConflictError', async () => {
      const a = await book();
      clock.set(new Date(a.appointment.startsAt.getTime() - 2 * HOUR_MS + 1));
      await expect(service.cancel(mia, a.appointment.id, undefined, undefined)).rejects.toBeInstanceOf(
        ConflictError,
      );
    });

    it("owners cannot cancel another owner's appointment (403)", async () => {
      const a = await book();
      await expect(service.cancel(sam, a.appointment.id, undefined, undefined)).rejects.toBeInstanceOf(
        ForbiddenError,
      );
    });

    it('vets may cancel any time but must give a reason; the platform admin may not cancel', async () => {
      const a = await book();
      clock.set(new Date(a.appointment.startsAt.getTime() - 60_000));
      await expect(service.cancel(vetA2, a.appointment.id, '  ', undefined)).rejects.toBeInstanceOf(
        ValidationError,
      );
      const cancelled = await service.cancel(vetA2, a.appointment.id, 'Vet is ill', undefined);
      expect(cancelled.appointment).toMatchObject({
        status: 'cancelled',
        cancelledByUserId: vetA2.sub,
        cancelReason: 'Vet is ill',
      });
      const b = await book({ startsAt: '2026-06-15T09:00:00.000Z' });
      await expect(service.cancel(admin, b.appointment.id, 'Clinic closed', clinicA)).rejects.toBeInstanceOf(
        ForbiddenError,
      );
    });
  });

  describe('list and get', () => {
    it("owners see their own pets' appointments only; vets see the clinic, optionally only theirs; admins must name the clinic", async () => {
      const a = await book();
      await book({ startsAt: '2026-06-15T09:00:00.000Z', vetUserId: vetA2.sub });
      expect((await service.list(mia, {}, undefined)).map((v) => v.appointment.id)).toContain(
        a.appointment.id,
      );
      expect(await service.list(sam, {}, undefined)).toEqual([]);
      expect(await service.list(vetA, {}, undefined)).toHaveLength(2);
      expect(await service.list(vetA, { mine: true }, undefined)).toHaveLength(1);
      expect(await service.list(vetB, {}, undefined)).toEqual([]);
      await expect(service.list(admin, {}, undefined)).rejects.toBeInstanceOf(ValidationError);
      expect(await service.list(admin, { status: 'requested' }, clinicA)).toHaveLength(2);
      expect(await service.list(admin, { from: '2026-06-15T08:30:00.000Z' }, clinicA)).toHaveLength(1);
    });

    it('get: owner of the pet, any vet of the clinic, admin naming the clinic; another owner 403', async () => {
      const a = await book();
      expect((await service.get(mia, a.appointment.id, undefined)).petName).toBe('Max');
      expect((await service.get(vetA2, a.appointment.id, undefined)).appointment.id).toBe(a.appointment.id);
      expect((await service.get(admin, a.appointment.id, clinicA)).appointment.id).toBe(a.appointment.id);
      await expect(service.get(sam, a.appointment.id, undefined)).rejects.toBeInstanceOf(ForbiddenError);
    });
  });

  describe('home-care instructions', () => {
    let provider: RecordingProvider;
    let completedId: string;

    beforeEach(async () => {
      provider = new RecordingProvider();
      visits = new VisitAssistantService({ appointments, pets, clinics, owners, records, provider, clock });
      completedId = appointments.add({
        petId: maxId,
        clinicId: clinicA,
        vetUserId: vetA.sub,
        startsAt: new Date('2026-06-13T08:00:00.000Z'),
        endsAt: new Date('2026-06-13T08:30:00.000Z'),
        status: 'completed',
        reason: 'Ear scratching',
      }).id;
      await records.create({
        petId: maxId,
        clinicId: clinicA,
        authorUserId: vetA.sub,
        kind: 'visit',
        occurredAt: new Date('2026-06-13T08:20:00.000Z'),
        data: {
          diagnosis: 'Otitis externa',
          medications: [{ name: 'Surolan', dosage: '3 drops twice daily', durationDays: 7 }],
        },
      });
      await records.create({
        petId: maxId,
        clinicId: clinicA,
        authorUserId: vetA.sub,
        kind: 'medication',
        occurredAt: new Date('2026-05-01T08:00:00.000Z'),
        data: { name: 'Bravecto', dosage: 'one chew' },
      });
    });

    it('drafts from the records of the visit day only, dated in the clinic time zone', async () => {
      const text = await visits.homeCareDraft(vetA, completedId);
      expect(text.startsWith('Home care after the visit on 13 June 2026:')).toBe(true);
      expect(text).toContain('Surolan: 3 drops twice daily');
      expect(text).not.toContain('Bravecto');
      const sent = JSON.parse(provider.requests[0]!.messages[0]!.content) as { records: unknown[] };
      expect(sent.records).toHaveLength(1);
    });

    it('only for completed visits at the clinic', async () => {
      await expect(visits.homeCareDraft(vetB, completedId)).rejects.toBeInstanceOf(NotFoundError);
      const open = await book();
      await expect(visits.homeCareDraft(vetA, open.appointment.id)).rejects.toBeInstanceOf(ConflictError);
    });

    it('picks the records of the visit day across midnight in the clinic time zone', () => {
      const row = (occurredAt: string, kind: 'visit' | 'weight' | 'allergy' = 'visit'): RecordRow => {
        const base = { ...records.rows[0]!, occurredAt: new Date(occurredAt) };
        if (kind === 'weight') return { ...base, kind, data: { kg: 4 } };
        if (kind === 'allergy') return { ...base, kind, data: { substance: 'Penicillin', severity: 'mild' } };
        return { ...base, kind, data: { diagnosis: 'Check-up', medications: [] } };
      };
      const startsAt = new Date('2026-06-13T22:30:00.000Z');
      const chosen = recordsOfVisit(
        [
          row('2026-06-13T23:30:00.000Z'),
          row('2026-06-13T21:00:00.000Z'),
          row('2026-06-13T22:30:00.000Z', 'weight'),
          row('2026-06-13T22:00:00.000Z', 'allergy'),
        ],
        startsAt,
        'Europe/Berlin',
      );
      expect(chosen.map((r) => r.occurredAt.toISOString())).toEqual([
        '2026-06-13T22:30:00.000Z',
        '2026-06-13T23:30:00.000Z',
      ]);
      expect(formatVisitDate(startsAt, 'Europe/Berlin')).toBe('14 June 2026');
    });
  });

  describe('preparation notes', () => {
    let provider: RecordingProvider;

    beforeEach(() => {
      provider = new RecordingProvider();
      visits = new VisitAssistantService({ appointments, pets, clinics, owners, records, provider, clock });
    });

    it('owner and vet get the lines; the same appointment is answered from cache for a day', async () => {
      const booked = await book({ reason: 'Blood test' });
      const id = booked.appointment.id;
      const lines = await visits.prep(mia, id);
      expect(lines[0]).toMatch(/No food from midnight/);
      expect(lines.length).toBeGreaterThanOrEqual(3);
      expect(lines.length).toBeLessThanOrEqual(5);
      expect(await visits.prep(vetA, id)).toEqual(lines);
      expect(provider.requests.filter((r) => /visit-prep/.test(r.system))).toHaveLength(1);
      clock.set(new Date(clock.now().getTime() + 25 * HOUR_MS));
      await visits.prep(mia, id);
      expect(provider.requests.filter((r) => /visit-prep/.test(r.system))).toHaveLength(2);
    });

    it('tells the model about a first visit and the recent records otherwise', async () => {
      const first = await book();
      await visits.prep(mia, first.appointment.id);
      expect(provider.requests.at(-1)!.messages[0]!.content).toContain('"firstVisit":true');
      await records.create({
        petId: maxId,
        clinicId: clinicA,
        authorUserId: vetA.sub,
        kind: 'vaccination',
        occurredAt: new Date('2025-06-01T08:00:00.000Z'),
        data: { vaccine: 'Rabies', nextDueAt: '2026-06-01' },
      });
      const second = await book({ startsAt: '2026-06-15T09:00:00.000Z' });
      await visits.prep(mia, second.appointment.id);
      const content = provider.requests.at(-1)!.messages[0]!.content;
      expect(content).toContain('"firstVisit":false');
      expect(content).toContain('"due":"overdue by 13 days"');
    });

    it("another owner's appointment is not found", async () => {
      const booked = await book();
      await expect(visits.prep(sam, booked.appointment.id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(visits.prep(vetB, booked.appointment.id)).rejects.toBeInstanceOf(NotFoundError);
    });

    it('a failed draft is not cached', async () => {
      const booked = await book();
      const real = provider.complete.bind(provider);
      provider.complete = async () => {
        throw new Error('down');
      };
      await expect(visits.prep(mia, booked.appointment.id)).rejects.toThrow('down');
      provider.complete = real;
      expect((await visits.prep(mia, booked.appointment.id)).length).toBeGreaterThan(0);
    });
  });
});
