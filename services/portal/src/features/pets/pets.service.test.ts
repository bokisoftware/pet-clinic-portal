import { beforeEach, describe, expect, it } from 'vitest';
import { FakeAppointmentsRepository } from '../../../test/fakes/appointments.repository.js';
import { FakeClock } from '../../../test/fakes/clock.js';
import { FakeOwnersRepository } from '../../../test/fakes/owners.repository.js';
import { FakePetsRepository } from '../../../test/fakes/pets.repository.js';
import { FakeUsersRepository } from '../../../test/fakes/users.repository.js';
import type { Actor } from '../../common/auth/actor.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../common/http/errors.js';
import { PetsService } from './pets.service.js';

const CLINIC_A = 'clinic-a';
const CLINIC_B = 'clinic-b';

describe('PetsService', () => {
  let users: FakeUsersRepository;
  let owners: FakeOwnersRepository;
  let pets: FakePetsRepository;
  let appointments: FakeAppointmentsRepository;
  let clock: FakeClock;
  let service: PetsService;
  let mia: Actor;
  let sam: Actor;
  let noah: Actor;
  let vetA: Actor;
  let admin: Actor;
  let miaOwnerId: string;

  beforeEach(async () => {
    users = new FakeUsersRepository();
    owners = new FakeOwnersRepository(users);
    pets = new FakePetsRepository(owners, users);
    appointments = new FakeAppointmentsRepository();
    clock = new FakeClock(new Date('2026-06-15T10:00:00.000Z'));
    service = new PetsService(pets, owners, appointments, clock);
    const mk = async (clinicId: string, email: string, name: string) => {
      const { owner, user } = await owners.createWithUser(
        { clinicId, email, passwordHash: 'h', role: 'owner', displayName: name },
        { phone: '1' },
      );
      return { actor: { sub: user.id, role: 'owner' as const, clinicId }, ownerId: owner.id };
    };
    const m = await mk(CLINIC_A, 'mia@x', 'Mia');
    mia = m.actor;
    miaOwnerId = m.ownerId;
    sam = (await mk(CLINIC_A, 'sam@x', 'Sam')).actor;
    noah = (await mk(CLINIC_B, 'noah@x', 'Noah')).actor;
    const vet = await users.create({
      clinicId: CLINIC_A,
      email: 'vet@a',
      passwordHash: 'h',
      role: 'vet',
      displayName: 'Vet',
    });
    vetA = { sub: vet.id, role: 'vet', clinicId: CLINIC_A };
    admin = { sub: 'admin', role: 'admin' };
  });

  const max = () => service.create(mia, { name: 'Max', species: 'dog', sex: 'male', microchip: '985-1' });

  describe('create', () => {
    it('a vet adds a patient for a client of the clinic; owners and other clinics cannot', async () => {
      const row = await service.createPatient(vetA, miaOwnerId, {
        name: ' Bo ',
        species: 'cat',
        sex: 'female',
      });
      expect(row.pet).toMatchObject({ name: 'Bo', clinicId: CLINIC_A, ownerId: miaOwnerId });
      expect(row).toMatchObject({ ownerDisplayName: 'Mia', ownerPortalActive: true });
      await expect(
        service.createPatient(mia, miaOwnerId, { name: 'X', species: 'cat', sex: 'female' }),
      ).rejects.toBeInstanceOf(ForbiddenError);
      const noahOwner = owners.rows.find((o) => o.userId === noah.sub)?.id ?? '';
      await expect(
        service.createPatient(vetA, noahOwner, { name: 'X', species: 'cat', sex: 'female' }),
      ).rejects.toBeInstanceOf(ValidationError);
    });

    it("copies the clinic from the owner's account, never from the request", async () => {
      const pet = await max();
      expect(pet.clinicId).toBe(CLINIC_A);
      expect(pet.ownerId).toBe(miaOwnerId);
    });

    it('microchip is unique within a clinic but may repeat at another clinic', async () => {
      await max();
      await expect(
        service.create(sam, { name: 'Other', species: 'cat', sex: 'female', microchip: '985-1' }),
      ).rejects.toBeInstanceOf(ConflictError);
      await expect(
        service.create(noah, { name: 'Twin', species: 'dog', sex: 'male', microchip: '985-1' }),
      ).resolves.toMatchObject({ clinicId: CLINIC_B });
    });

    it('birth_date cannot be in the future', async () => {
      await expect(
        service.create(mia, { name: 'Future', species: 'dog', sex: 'male', birthDate: '2027-01-01' }),
      ).rejects.toBeInstanceOf(ValidationError);
      await expect(
        service.create(mia, { name: 'Past', species: 'dog', sex: 'male', birthDate: '2026-06-15' }),
      ).resolves.toBeTruthy();
    });

    it('a vet or admin cannot create pets through the owner API', async () => {
      await expect(service.create(vetA, { name: 'x', species: 'dog', sex: 'male' })).rejects.toBeInstanceOf(
        ForbiddenError,
      );
      await expect(service.create(admin, { name: 'x', species: 'dog', sex: 'male' })).rejects.toBeInstanceOf(
        ForbiddenError,
      );
    });
  });

  describe('read side', () => {
    it('an owner sees only their own non-archived pets', async () => {
      const pet = await max();
      await service.create(sam, { name: 'Luna', species: 'cat', sex: 'female' });
      expect((await service.listMine(mia)).map((p) => p.name)).toEqual(['Max']);
      await service.archive(mia, pet.id);
      expect(await service.listMine(mia)).toEqual([]);
    });

    it("another owner's pet in the same clinic is 403; a pet of another clinic is 404", async () => {
      const pet = await max();
      await expect(service.getMine(sam, pet.id)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(service.getMine(noah, pet.id)).rejects.toBeInstanceOf(NotFoundError);
    });

    it('readable as a patient by any vet of the same clinic and by an admin naming the clinic; not by another clinic', async () => {
      const pet = await max();
      expect((await service.getPatient(vetA, pet.id, undefined)).ownerDisplayName).toBe('Mia');
      expect((await service.getPatient(admin, pet.id, CLINIC_A)).pet.id).toBe(pet.id);
      const vetB: Actor = { sub: 'vb', role: 'vet', clinicId: CLINIC_B };
      await expect(service.getPatient(vetB, pet.id, undefined)).rejects.toBeInstanceOf(NotFoundError);
      await expect(service.getPatient(admin, pet.id, CLINIC_B)).rejects.toBeInstanceOf(NotFoundError);
    });

    it('an admin must name the clinic when listing patients', async () => {
      await max();
      await expect(service.listPatients(admin, undefined)).rejects.toBeInstanceOf(ValidationError);
      expect((await service.listPatients(admin, CLINIC_A)).map((r) => r.pet.name)).toEqual(['Max']);
      expect((await service.listPatients(vetA, undefined)).map((r) => r.pet.name)).toEqual(['Max']);
    });
  });

  describe('update', () => {
    it('lets the owner rename a pet and nothing else', async () => {
      const pet = await max();
      const updated = await service.update(mia, pet.id, { name: ' Maximus ' });
      expect(updated).toMatchObject({ name: 'Maximus', microchip: pet.microchip, clinicId: CLINIC_A });
    });

    it('lets a vet of the clinic correct every detail, and only a vet', async () => {
      const pet = await max();
      const row = await service.updatePatient(vetA, pet.id, {
        neutered: true,
        breed: ' Lab ',
        microchip: ' 985-9 ',
      });
      expect(row.pet).toMatchObject({
        neutered: true,
        breed: 'Lab',
        microchip: '985-9',
        ownerId: miaOwnerId,
      });
      await expect(service.updatePatient(mia, pet.id, { microchip: '1' })).rejects.toBeInstanceOf(
        ForbiddenError,
      );
    });

    it('rejects a microchip already used by another pet of the clinic', async () => {
      await max();
      const luna = await service.create(mia, { name: 'Luna', species: 'cat', sex: 'female' });
      await expect(service.updatePatient(vetA, luna.id, { microchip: '985-1' })).rejects.toBeInstanceOf(
        ConflictError,
      );
    });

    it("cannot update another owner's pet", async () => {
      const pet = await max();
      await expect(service.update(sam, pet.id, { name: 'x' })).rejects.toBeInstanceOf(ForbiddenError);
    });
  });

  describe('archive', () => {
    it('archiving a pet cancels its future open appointments but not past or completed ones', async () => {
      const pet = await max();
      const future = new Date('2026-06-20T10:00:00.000Z');
      const past = new Date('2026-06-10T10:00:00.000Z');
      appointments.add({
        petId: pet.id,
        clinicId: CLINIC_A,
        vetUserId: vetA.sub,
        startsAt: future,
        endsAt: future,
        status: 'confirmed',
        reason: 'r',
      });
      appointments.add({
        petId: pet.id,
        clinicId: CLINIC_A,
        vetUserId: vetA.sub,
        startsAt: past,
        endsAt: past,
        status: 'completed',
        reason: 'r',
      });
      appointments.add({
        petId: 'other',
        clinicId: CLINIC_A,
        vetUserId: vetA.sub,
        startsAt: future,
        endsAt: future,
        status: 'requested',
        reason: 'r',
      });
      const result = await service.archive(mia, pet.id);
      expect(result.pet.archivedAt).toEqual(clock.now());
      expect(result.cancelledAppointments).toHaveLength(1);
      expect(result.cancelledAppointments[0]).toMatchObject({
        petId: pet.id,
        status: 'cancelled',
        cancelReason: 'Pet archived by owner',
      });
      expect(appointments.rows.filter((a) => a.status === 'cancelled')).toHaveLength(1);
    });

    it('is idempotent and keeps the original archive time', async () => {
      const pet = await max();
      const first = await service.archive(mia, pet.id);
      clock.advance(60_000);
      const second = await service.archive(mia, pet.id);
      expect(second.pet.archivedAt).toEqual(first.pet.archivedAt);
    });
  });
});
