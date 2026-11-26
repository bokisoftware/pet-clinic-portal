import bcrypt from 'bcryptjs';
import { Value } from '@sinclair/typebox/value';
import { beforeEach, describe, expect, it } from 'vitest';
import { FakeAppointmentsRepository } from '../../../test/fakes/appointments.repository.js';
import { FakeClinicsRepository } from '../../../test/fakes/clinics.repository.js';
import { FakeClock } from '../../../test/fakes/clock.js';
import { fakeNotifications } from '../../../test/fakes/notifications.js';
import { FakeOwnersRepository } from '../../../test/fakes/owners.repository.js';
import { FakePetsRepository } from '../../../test/fakes/pets.repository.js';
import { FakeUsersRepository } from '../../../test/fakes/users.repository.js';
import type { Actor } from '../../common/auth/actor.js';
import { CreateClinicBody } from './clinics.schema.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../common/http/errors.js';
import { HOUR_MS } from '../../common/time.js';
import { ClinicsService } from './clinics.service.js';

const closed = { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null };
const berlinHours = {
  ...closed,
  mon: { open: '08:00', close: '18:00' },
  sat: { open: '09:00', close: '13:00' },
};
const admin: Actor = { sub: 'admin-1', role: 'admin' };

const ADMIN = { sub: '00000000-0000-4000-8000-0000000000ad', role: 'admin' as const };

describe('ClinicsService', () => {
  let clinics: FakeClinicsRepository;
  let users: FakeUsersRepository;
  let appointments: FakeAppointmentsRepository;
  let clock: FakeClock;
  let service: ClinicsService;
  let owners: FakeOwnersRepository;
  let pets: FakePetsRepository;
  let notifications: ReturnType<typeof fakeNotifications>;
  let clinicA: string;
  let vetA: string;

  beforeEach(async () => {
    clinics = new FakeClinicsRepository();
    users = new FakeUsersRepository();
    appointments = new FakeAppointmentsRepository();
    clock = new FakeClock(new Date('2026-06-14T10:00:00.000Z'));
    owners = new FakeOwnersRepository(users);
    pets = new FakePetsRepository(owners, users);
    notifications = fakeNotifications(clock);
    service = new ClinicsService({
      clinics,
      users,
      appointments,
      pets,
      owners,
      notifications: notifications.service,
      clock,
    });
    clinicA = (
      await clinics.create({
        slug: 'a',
        name: 'Zeta',
        address: '',
        timezone: 'Europe/Berlin',
        openingHours: berlinHours,
      })
    ).id;
    await clinics.create({ slug: 'b', name: 'Alpha', address: '', timezone: 'UTC', openingHours: closed });
    await clinics.create({
      slug: 'off',
      name: 'Off',
      address: '',
      timezone: 'UTC',
      openingHours: closed,
      isActive: false,
    });
    vetA = (
      await users.create({
        clinicId: clinicA,
        email: 'v1@a',
        passwordHash: 'h',
        role: 'vet',
        displayName: 'Vet One',
        specialties: ['surgery'],
        isManager: true,
      })
    ).id;
    await users.create({
      clinicId: clinicA,
      email: 'v2@a',
      passwordHash: 'h',
      role: 'vet',
      displayName: 'Vet Two',
      isActive: false,
    });
    await users.create({
      clinicId: clinicA,
      email: 'o@a',
      passwordHash: 'h',
      role: 'owner',
      displayName: 'Owner',
    });
  });

  describe('read side', () => {
    it('getBySlug throws NotFoundError for an unknown slug', async () => {
      await expect(service.getBySlug('nope')).rejects.toBeInstanceOf(NotFoundError);
    });

    it('listStaff returns only active vets with their specialties', async () => {
      expect(await service.listStaff('a')).toEqual([
        { id: vetA, displayName: 'Vet One', specialties: ['surgery'] },
      ]);
    });
  });

  describe('create / update', () => {
    const input = {
      slug: 'new-clinic',
      name: 'New',
      address: '1 St',
      timezone: 'Europe/Paris',
      openingHours: berlinHours,
    };

    it('creates an active clinic', async () => {
      const c = await service.create(input, admin);
      expect(c.isActive).toBe(true);
      expect((await service.getBySlug('new-clinic')).id).toBe(c.id);
    });

    it('slug must be unique → ConflictError', async () => {
      await expect(service.create({ ...input, slug: 'a' }, admin)).rejects.toBeInstanceOf(ConflictError);
    });

    it('the schema keeps the slug kebab-case', () => {
      expect(Value.Check(CreateClinicBody, { ...input, slug: 'Not Valid' })).toBe(false);
      expect(Value.Check(CreateClinicBody, { ...input, slug: 'north-paws-2' })).toBe(true);
    });

    it('timezone must be a valid IANA name and hours must open before they close → ValidationError', async () => {
      await expect(service.create({ ...input, timezone: 'Mars/Olympus' }, admin)).rejects.toBeInstanceOf(
        ValidationError,
      );
      await expect(
        service.create(
          { ...input, openingHours: { ...closed, mon: { open: '18:00', close: '08:00' } } },
          admin,
        ),
      ).rejects.toBeInstanceOf(ValidationError);
    });

    it('a vet updates only their own clinic and may rename the portal; a taken name is a ConflictError', async () => {
      const self: Actor = { sub: vetA, role: 'vet', clinicId: clinicA };
      const renamed = await service.update(clinicA, { slug: 'zeta-portal' }, self);
      expect(renamed.slug).toBe('zeta-portal');
      const clinicB = (await clinics.findBySlug('b'))!.id;
      await expect(service.update(clinicB, { name: 'x' }, self)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(service.update(clinicA, { slug: 'b' }, self)).rejects.toBeInstanceOf(ConflictError);
    });

    it('update changes fields and leaves the slug alone; unknown id → NotFoundError', async () => {
      const c = await service.update(clinicA, { name: 'Renamed' }, admin);
      expect(c.name).toBe('Renamed');
      expect(c.slug).toBe('a');
      await expect(
        service.update('00000000-0000-4000-8000-000000000000', { name: 'x' }, admin),
      ).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('clinic managers', () => {
    async function addVet(email: string, isManager = false): Promise<string> {
      return (
        await users.create({
          clinicId: clinicA,
          email,
          passwordHash: 'h',
          role: 'vet',
          displayName: email,
          specialties: [],
          isManager,
        })
      ).id;
    }

    it('a vet who is not a manager cannot change clinic settings or the team', async () => {
      const plain = await addVet('plain@a');
      const actor: Actor = { sub: plain, role: 'vet', clinicId: clinicA };
      await expect(service.update(clinicA, { name: 'x' }, actor)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(
        service.createStaff(
          clinicA,
          { email: 'n@a', password: 'tall-otter-sails-42', displayName: 'N' },
          actor,
        ),
      ).rejects.toBeInstanceOf(ForbiddenError);
      await expect(service.deactivateStaff(clinicA, vetA, actor)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(service.updateStaff(clinicA, vetA, { displayName: 'x' }, actor)).rejects.toBeInstanceOf(
        ForbiddenError,
      );
      await expect(service.updateStaff(clinicA, plain, { isManager: true }, actor)).rejects.toBeInstanceOf(
        ForbiddenError,
      );
      expect((await service.updateStaff(clinicA, plain, { displayName: 'Me' }, actor)).displayName).toBe(
        'Me',
      );
    });

    it('a manager adds colleagues, promotes them, and cannot remove the last manager', async () => {
      const manager: Actor = { sub: vetA, role: 'vet', clinicId: clinicA };
      const added = await service.createStaff(
        clinicA,
        { email: 'second@a', password: 'tall-otter-sails-42', displayName: 'Second' },
        manager,
      );
      expect(added.isManager).toBe(false);
      await expect(service.updateStaff(clinicA, vetA, { isManager: false }, manager)).rejects.toBeInstanceOf(
        ValidationError,
      );
      await expect(service.deactivateStaff(clinicA, vetA, manager)).rejects.toBeInstanceOf(ValidationError);
      expect((await service.updateStaff(clinicA, added.id, { isManager: true }, manager)).isManager).toBe(
        true,
      );
      expect((await service.updateStaff(clinicA, vetA, { isManager: false }, manager)).isManager).toBe(false);
    });

    it('lists the whole team for staff of the clinic and nobody else', async () => {
      await addVet('another@a');
      const team = await service.listTeam(clinicA, { sub: vetA, role: 'vet', clinicId: clinicA });
      expect(team.map((m) => m.email).sort()).toEqual(['another@a', 'v1@a', 'v2@a']);
      expect(team.find((m) => m.id === vetA)?.isManager).toBe(true);
      const clinicB = (await clinics.findBySlug('b'))!.id;
      await expect(
        service.listTeam(clinicB, { sub: vetA, role: 'vet', clinicId: clinicA }),
      ).rejects.toBeInstanceOf(ForbiddenError);
      await expect(
        service.listTeam(clinicA, { sub: 'x', role: 'owner', clinicId: clinicA }),
      ).rejects.toBeInstanceOf(ForbiddenError);
      expect(await service.listTeam(clinicB, admin)).toEqual([]);
    });
  });

  describe('deactivate', () => {
    it('deactivating a clinic deactivates its staff and owners and cancels its open appointments', async () => {
      const at = (h: number) => new Date(Date.UTC(2026, 5, 15, h));
      appointments.add({
        petId: 'p1',
        clinicId: clinicA,
        vetUserId: vetA,
        startsAt: at(9),
        endsAt: at(10),
        status: 'requested',
        reason: 'r',
      });
      appointments.add({
        petId: 'p1',
        clinicId: clinicA,
        vetUserId: vetA,
        startsAt: at(11),
        endsAt: at(12),
        status: 'completed',
        reason: 'r',
      });
      const result = await service.deactivate(clinicA, admin);
      expect(result.clinic.isActive).toBe(false);
      expect(result.deactivatedUsers).toBe(2);
      expect(result.cancelledAppointments).toHaveLength(1);
      expect(result.cancelledAppointments[0]).toMatchObject({
        status: 'cancelled',
        cancelledByUserId: 'admin-1',
        cancelReason: 'Clinic deactivated',
      });
      expect(users.rows.filter((u) => u.clinicId === clinicA).every((u) => !u.isActive)).toBe(true);
      expect(notifications.publisher.disconnected).toHaveLength(result.deactivatedUsers);
    });
  });

  describe('staff', () => {
    const input = {
      email: 'New.Vet@A.com',
      password: 'tall-otter-sails-42',
      displayName: 'Dr New',
      specialties: ['exotics'],
    };

    it('creating staff creates a vet user with the clinic id and a hashed password', async () => {
      const staff = await service.createStaff(clinicA, input, ADMIN);
      expect(staff).toMatchObject({
        email: 'new.vet@a.com',
        displayName: 'Dr New',
        specialties: ['exotics'],
        clinicId: clinicA,
        isActive: true,
      });
      const stored = users.rows.find((u) => u.id === staff.id);
      expect(stored?.role).toBe('vet');
      expect(await bcrypt.compare('tall-otter-sails-42', stored?.passwordHash ?? '')).toBe(true);
    });

    it('staff email must be unused within the clinic → ConflictError; unknown clinic → NotFoundError; inactive clinic → ValidationError', async () => {
      await expect(service.createStaff(clinicA, { ...input, email: 'o@a' }, ADMIN)).rejects.toBeInstanceOf(
        ConflictError,
      );
      await expect(
        service.createStaff('00000000-0000-4000-8000-000000000000', input, ADMIN),
      ).rejects.toBeInstanceOf(NotFoundError);
      const off = await clinics.findBySlug('off');
      await expect(service.createStaff(off!.id, input, ADMIN)).rejects.toBeInstanceOf(ValidationError);
    });

    it('an admin updates any staff member; a vet updates only themself and only in their clinic', async () => {
      const byAdmin = await service.updateStaff(clinicA, vetA, { displayName: 'Renamed' }, admin);
      expect(byAdmin.displayName).toBe('Renamed');
      await users.update(clinicA, vetA, { isManager: false });
      const self: Actor = { sub: vetA, role: 'vet', clinicId: clinicA };
      const bySelf = await service.updateStaff(clinicA, vetA, { specialties: ['dentistry'] }, self);
      expect(bySelf.specialties).toEqual(['dentistry']);
      const other = users.rows.find((u) => u.email === 'v2@a')!;
      await expect(service.updateStaff(clinicA, other.id, { displayName: 'x' }, self)).rejects.toBeInstanceOf(
        ForbiddenError,
      );
      const clinicB = (await clinics.findBySlug('b'))!.id;
      await expect(service.updateStaff(clinicB, vetA, { displayName: 'x' }, self)).rejects.toBeInstanceOf(
        ForbiddenError,
      );
    });

    it('updating an owner through the staff endpoint → NotFoundError', async () => {
      const owner = users.rows.find((u) => u.email === 'o@a')!;
      await expect(
        service.updateStaff(clinicA, owner.id, { displayName: 'x' }, admin),
      ).rejects.toBeInstanceOf(NotFoundError);
    });

    it("deactivating a vet cancels that vet's open appointments only", async () => {
      const other = users.rows.find((u) => u.email === 'v2@a')!;
      const at = (h: number) => new Date(Date.UTC(2026, 5, 15, h));
      appointments.add({
        petId: 'p1',
        clinicId: clinicA,
        vetUserId: vetA,
        startsAt: at(9),
        endsAt: at(10),
        status: 'confirmed',
        reason: 'r',
      });
      appointments.add({
        petId: 'p1',
        clinicId: clinicA,
        vetUserId: other.id,
        startsAt: at(9),
        endsAt: at(10),
        status: 'confirmed',
        reason: 'r',
      });
      await users.update(clinicA, vetA, { isManager: false });
      const result = await service.deactivateStaff(clinicA, vetA, admin);
      expect(result.staff.isActive).toBe(false);
      expect(result.cancelledAppointments).toHaveLength(1);
      expect(result.cancelledAppointments[0]?.vetUserId).toBe(vetA);
      expect(appointments.rows.find((a) => a.vetUserId === other.id)?.status).toBe('confirmed');
    });
  });

  describe('a demo admin', () => {
    const demo = (): Actor => ({ sub: vetA, role: 'admin', clinicId: clinicA, demo: 'session' });

    it('works on its own clinic like the manager and answers 404 for any other clinic', async () => {
      const other = (await service.getBySlug('b')).id;
      expect((await service.update(clinicA, { name: 'Renamed' }, demo())).name).toBe('Renamed');
      expect((await service.listTeam(clinicA, demo())).map((m) => m.id)).toContain(vetA);
      expect((await service.updateStaff(clinicA, vetA, { displayName: 'Newer' }, demo())).displayName).toBe(
        'Newer',
      );
      expect(await service.isManagerOf(demo(), other)).toBe(false);
      await expect(service.update(other, { name: 'x' }, demo())).rejects.toBeInstanceOf(NotFoundError);
      await expect(service.listTeam(other, demo())).rejects.toBeInstanceOf(NotFoundError);
      await expect(
        service.createStaff(
          other,
          { email: 'x@b', password: 'tall-otter-sails-42', displayName: 'X' },
          demo(),
        ),
      ).rejects.toBeInstanceOf(NotFoundError);
      await expect(service.updateStaff(other, vetA, { displayName: 'x' }, demo())).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });

    it('cannot create or deactivate clinics or deactivate staff', async () => {
      await expect(
        service.create(
          { slug: 'demo-new', name: 'N', address: '', timezone: 'UTC', openingHours: closed },
          demo(),
        ),
      ).rejects.toThrow(new ForbiddenError('Not available in the demo.'));
      await expect(service.deactivate(clinicA, demo())).rejects.toBeInstanceOf(ForbiddenError);
      await expect(service.deactivateStaff(clinicA, vetA, demo())).rejects.toBeInstanceOf(ForbiddenError);
      expect((await service.getById(clinicA)).isActive).toBe(true);
    });

    it('cannot add a staff login, so it cannot probe which emails are taken', async () => {
      const demoVet: Actor = { sub: vetA, role: 'vet', clinicId: clinicA, demo: 'session' };
      const before = await service.listTeam(clinicA, demo());
      for (const actor of [demo(), demoVet])
        for (const email of ['new@a', 'v1@a', 'v2@a'])
          await expect(
            service.createStaff(
              clinicA,
              { email, password: 'tall-otter-sails-42', displayName: 'New' },
              actor,
            ),
          ).rejects.toThrow(new ForbiddenError('Not available in the demo.'));
      expect(await service.listTeam(clinicA, demo())).toEqual(before);
    });
  });

  describe('availability', () => {
    it('returns 15-minute steps inside opening hours that fit the duration, in the clinic time zone', async () => {
      const a = await service.availability('a', { vetUserId: vetA, date: '2026-06-15', durationMinutes: 60 });
      expect(a.timezone).toBe('Europe/Berlin');
      expect(a.slots[0]?.startsAt.toISOString()).toBe('2026-06-15T06:00:00.000Z');
      expect(a.slots.at(-1)?.startsAt.toISOString()).toBe('2026-06-15T15:00:00.000Z');
      expect(a.slots).toHaveLength(37);
    });

    it('is empty on a closed day', async () => {
      expect(
        (await service.availability('a', { vetUserId: vetA, date: '2026-06-16', durationMinutes: 30 })).slots,
      ).toEqual([]);
    });

    it('excludes slots overlapping an open booking but not a cancelled one', async () => {
      const ten = new Date('2026-06-15T08:00:00.000Z');
      appointments.add({
        petId: 'p1',
        clinicId: clinicA,
        vetUserId: vetA,
        startsAt: ten,
        endsAt: new Date(ten.getTime() + 30 * 60_000),
        status: 'confirmed',
        reason: 'r',
      });
      appointments.add({
        petId: 'p1',
        clinicId: clinicA,
        vetUserId: vetA,
        startsAt: new Date('2026-06-15T12:00:00.000Z'),
        endsAt: new Date('2026-06-15T13:00:00.000Z'),
        status: 'cancelled',
        reason: 'r',
      });
      const starts = (
        await service.availability('a', { vetUserId: vetA, date: '2026-06-15', durationMinutes: 30 })
      ).slots.map((s) => s.startsAt.toISOString());
      expect(starts).not.toContain('2026-06-15T07:45:00.000Z');
      expect(starts).not.toContain('2026-06-15T08:00:00.000Z');
      expect(starts).not.toContain('2026-06-15T08:15:00.000Z');
      expect(starts).toContain('2026-06-15T08:30:00.000Z');
      expect(starts).toContain('2026-06-15T12:00:00.000Z');
    });

    it('excludes slots starting less than 1 hour from now', async () => {
      clock.set(new Date('2026-06-15T09:10:00.000Z'));
      const starts = (
        await service.availability('a', { vetUserId: vetA, date: '2026-06-15', durationMinutes: 15 })
      ).slots.map((s) => s.startsAt.toISOString());
      expect(starts[0]).toBe('2026-06-15T10:15:00.000Z');
      clock.advance(HOUR_MS * 3);
      const later = (
        await service.availability('a', { vetUserId: vetA, date: '2026-06-15', durationMinutes: 60 })
      ).slots.map((s) => s.startsAt.toISOString());
      expect(later[0]).toBe('2026-06-15T13:15:00.000Z');
      expect(later.at(-1)).toBe('2026-06-15T15:00:00.000Z');
    });

    it("shows the clinic's own vets the slots within the next hour, but not other clinics' vets", async () => {
      clock.set(new Date('2026-06-15T09:10:00.000Z'));
      const own = await service.availability(
        'a',
        { vetUserId: vetA, date: '2026-06-15', durationMinutes: 15 },
        clinicA,
      );
      expect(own.slots[0]?.startsAt.toISOString()).toBe('2026-06-15T09:15:00.000Z');
      const other = await service.availability(
        'a',
        { vetUserId: vetA, date: '2026-06-15', durationMinutes: 15 },
        'another-clinic',
      );
      expect(other.slots[0]?.startsAt.toISOString()).toBe('2026-06-15T10:15:00.000Z');
    });

    it('rejects an unknown or inactive vet (NotFoundError) and a bad duration (ValidationError)', async () => {
      const inactive = users.rows.find((u) => u.email === 'v2@a')!;
      await expect(
        service.availability('a', { vetUserId: inactive.id, date: '2026-06-15', durationMinutes: 30 }),
      ).rejects.toBeInstanceOf(NotFoundError);
      await expect(
        service.availability('a', { vetUserId: vetA, date: '2026-06-15', durationMinutes: 45 }),
      ).rejects.toBeInstanceOf(ValidationError);
    });
  });
});
