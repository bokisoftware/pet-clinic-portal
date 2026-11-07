import { beforeEach, describe, expect, it } from 'vitest';
import { FakeAppointmentsRepository } from '../../../test/fakes/appointments.repository.js';
import { FakeClinicsRepository } from '../../../test/fakes/clinics.repository.js';
import { FakeClock } from '../../../test/fakes/clock.js';
import { fakeNotifications } from '../../../test/fakes/notifications.js';
import { FakeOwnersRepository } from '../../../test/fakes/owners.repository.js';
import { FakePetsRepository } from '../../../test/fakes/pets.repository.js';
import { FakeRecordExplanationsRepository } from '../../../test/fakes/record-explanations.repository.js';
import { FakeRecordsRepository } from '../../../test/fakes/records.repository.js';
import { FakeUsersRepository } from '../../../test/fakes/users.repository.js';
import { RecordingProvider } from '../../../test/fakes/recording-provider.js';
import { AppointmentsService } from '../appointments/appointments.service.js';
import { ClinicsService } from '../clinics/clinics.service.js';
import { RecordsService } from '../records/records.service.js';

const closed = { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null };
const hours = { ...closed, mon: { open: '08:00', close: '18:00' } };
const monday10 = '2026-06-15T08:00:00.000Z';

describe('notification emission', () => {
  let users: FakeUsersRepository;
  let owners: FakeOwnersRepository;
  let pets: FakePetsRepository;
  let clinics: FakeClinicsRepository;
  let appointments: FakeAppointmentsRepository;
  let records: FakeRecordsRepository;
  let clock: FakeClock;
  let notifications: ReturnType<typeof fakeNotifications>;
  let appointmentsService: AppointmentsService;
  let recordsService: RecordsService;
  let clinicsService: ClinicsService;
  let clinicId: string;
  let mia: { sub: string; role: 'owner'; clinicId: string };
  let miaUserId: string;
  let vet: { sub: string; role: 'vet'; clinicId: string };
  let maxId: string;
  const admin = { sub: 'admin', role: 'admin' as const };

  beforeEach(async () => {
    users = new FakeUsersRepository();
    owners = new FakeOwnersRepository(users);
    pets = new FakePetsRepository(owners, users);
    clinics = new FakeClinicsRepository();
    appointments = new FakeAppointmentsRepository({ pets, owners, users });
    records = new FakeRecordsRepository();
    clock = new FakeClock(new Date('2026-06-14T10:00:00.000Z'));
    notifications = fakeNotifications(clock);
    appointmentsService = new AppointmentsService({
      appointments,
      pets,
      users,
      clinics,
      owners,
      notifications: notifications.service,
      provider: new RecordingProvider(),
      clock,
    });
    recordsService = new RecordsService({
      records,
      pets,
      owners,
      explanations: new FakeRecordExplanationsRepository(),
      notifications: notifications.service,
      provider: new RecordingProvider(),
      clock,
    });
    clinicsService = new ClinicsService({
      clinics,
      users,
      appointments,
      pets,
      owners,
      notifications: notifications.service,
      clock,
    });
    clinicId = (
      await clinics.create({
        slug: 'a',
        name: 'A',
        address: '',
        timezone: 'Europe/Berlin',
        openingHours: hours,
      })
    ).id;
    const m = await owners.createWithUser(
      { clinicId, email: 'mia@x', passwordHash: 'h', role: 'owner', displayName: 'Mia' },
      { phone: '1' },
    );
    miaUserId = m.user.id;
    mia = { sub: m.user.id, role: 'owner', clinicId };
    const v = await users.create({
      clinicId,
      email: 'v@x',
      passwordHash: 'h',
      role: 'vet',
      displayName: 'Dr. James',
    });
    vet = { sub: v.id, role: 'vet', clinicId };
    maxId = (await pets.create({ ownerId: m.owner.id, clinicId, name: 'Max', species: 'dog', sex: 'male' }))
      .id;
  });

  const book = () =>
    appointmentsService.create(mia, {
      petId: maxId,
      vetUserId: vet.sub,
      startsAt: monday10,
      durationMinutes: 30,
      reason: 'Ear check',
    });
  const last = () => notifications.repo.rows.at(-1);

  it('appointment.requested → the assigned vet, when an owner books', async () => {
    const a = await book();
    expect(last()).toMatchObject({
      kind: 'appointment.requested',
      recipientUserId: vet.sub,
      clinicId,
      data: { petId: maxId, appointmentId: a.appointment.id },
    });
    expect(last()?.title).toBe('New booking: Max, Mon 10:00');
    expect(notifications.publisher.of('notification:new').at(-1)?.userId).toBe(vet.sub);
  });

  it("appointment.confirmed → the pet's owner, when a vet confirms", async () => {
    const a = await book();
    await appointmentsService.confirm(vet, a.appointment.id, undefined);
    expect(last()).toMatchObject({ kind: 'appointment.confirmed', recipientUserId: miaUserId });
    expect(last()?.title).toBe('Confirmed: Max, Mon 10:00 with Dr. James');
  });

  it('appointment.cancelled → the vet when the owner cancels, → the owner when staff cancel', async () => {
    const a = await book();
    await appointmentsService.cancel(mia, a.appointment.id, undefined, undefined);
    expect(last()).toMatchObject({ kind: 'appointment.cancelled', recipientUserId: vet.sub });
    const b = await appointmentsService.create(mia, {
      petId: maxId,
      vetUserId: vet.sub,
      startsAt: '2026-06-15T09:00:00.000Z',
      durationMinutes: 30,
      reason: 'r',
    });
    await appointmentsService.cancel(vet, b.appointment.id, 'Vet ill', undefined);
    expect(last()).toMatchObject({
      kind: 'appointment.cancelled',
      recipientUserId: miaUserId,
      body: 'Reason: Vet ill',
    });
    const c = await appointmentsService.create(mia, {
      petId: maxId,
      vetUserId: vet.sub,
      startsAt: '2026-06-15T10:00:00.000Z',
      durationMinutes: 30,
      reason: 'r',
    });
    await appointmentsService.cancel(admin, c.appointment.id, 'Closed', clinicId);
    expect(last()).toMatchObject({ kind: 'appointment.cancelled', recipientUserId: miaUserId });
  });

  it("appointment.completed → the pet's owner, when the assigned vet completes", async () => {
    const a = await book();
    await appointmentsService.confirm(vet, a.appointment.id, undefined);
    await appointmentsService.complete(vet, a.appointment.id);
    expect(last()).toMatchObject({
      kind: 'appointment.completed',
      recipientUserId: miaUserId,
      title: 'Visit summary for Max is ready',
    });
  });

  it("record.created → the pet's owner when a vet adds a record; nothing when the owner adds one", async () => {
    await recordsService.create(mia, maxId, {
      kind: 'weight',
      occurredAt: '2026-06-14T09:00:00.000Z',
      data: { kg: 30 },
    });
    expect(notifications.repo.rows).toHaveLength(0);
    const r = await recordsService.create(vet, maxId, {
      kind: 'vaccination',
      occurredAt: '2026-06-14T09:00:00.000Z',
      data: { vaccine: 'Rabies' },
    });
    expect(last()).toMatchObject({
      kind: 'record.created',
      recipientUserId: miaUserId,
      title: 'New record for Max: vaccination',
      data: { petId: maxId, recordId: r.id },
    });
  });

  it('appointment.cancelled → each affected owner when a vet is deactivated', async () => {
    await book();
    notifications.repo.rows = [];
    const result = await clinicsService.deactivateStaff(clinicId, vet.sub, admin);
    expect(result.cancelledAppointments).toHaveLength(1);
    expect(notifications.repo.rows).toHaveLength(1);
    expect(last()).toMatchObject({
      kind: 'appointment.cancelled',
      recipientUserId: miaUserId,
      body: 'Vet no longer available. Please book again.',
    });
  });

  it('the recipient is always derived server-side from the entity (assigned vet, pet\u2019s owner), never from the request', async () => {
    const a = await book();
    expect(last()?.recipientUserId).toBe(a.appointment.vetUserId);
    expect(last()?.recipientUserId).not.toBe(mia.sub);
    await appointmentsService.confirm(vet, a.appointment.id, undefined);
    expect(last()?.recipientUserId).toBe(a.ownerUserId);
    expect(last()?.recipientUserId).not.toBe(vet.sub);
  });

  it('appointment.cancelled → each affected owner when a clinic is deactivated', async () => {
    await book();
    notifications.repo.rows = [];
    await clinicsService.deactivate(clinicId, admin);
    expect(last()).toMatchObject({
      kind: 'appointment.cancelled',
      recipientUserId: miaUserId,
      body: 'Clinic deactivated. Please book again.',
    });
  });
});
