import { beforeEach, describe, expect, it } from 'vitest';
import { FakeClock } from '../../test/fakes/clock.js';
import { fakeNotifications } from '../../test/fakes/notifications.js';
import { FakeOwnersRepository } from '../../test/fakes/owners.repository.js';
import { FakePetsRepository } from '../../test/fakes/pets.repository.js';
import { FakeRecordsRepository } from '../../test/fakes/records.repository.js';
import { FakeUsersRepository } from '../../test/fakes/users.repository.js';
import { runVaccinationReminders } from './vaccination-reminders.job.js';

describe('vaccination-reminders job', () => {
  let users: FakeUsersRepository;
  let owners: FakeOwnersRepository;
  let pets: FakePetsRepository;
  let records: FakeRecordsRepository;
  let clock: FakeClock;
  let notifications: ReturnType<typeof fakeNotifications>;
  let petId: string;
  let ownerUserId: string;
  const config = { vaccinationReminderDays: 10 };

  beforeEach(async () => {
    users = new FakeUsersRepository();
    owners = new FakeOwnersRepository(users);
    pets = new FakePetsRepository(owners, users);
    records = new FakeRecordsRepository({ pets, owners, users });
    clock = new FakeClock(new Date('2026-06-15T10:00:00.000Z'));
    notifications = fakeNotifications(clock);
    const m = await owners.createWithUser(
      { clinicId: 'c1', email: 'mia@x', passwordHash: 'h', role: 'owner', displayName: 'Mia' },
      { phone: '1' },
    );
    ownerUserId = m.user.id;
    petId = (
      await pets.create({ ownerId: m.owner.id, clinicId: 'c1', name: 'Max', species: 'dog', sex: 'male' })
    ).id;
  });

  const deps = () => ({ records, notifications: notifications.service, clock, config });
  const vaccination = (nextDueAt: string, pet = petId) =>
    records.create({
      petId: pet,
      clinicId: 'c1',
      authorUserId: 'vet',
      kind: 'vaccination',
      occurredAt: new Date('2025-06-15T00:00:00Z'),
      data: { vaccine: 'Rabies', nextDueAt },
    });

  it('creates a vaccination.due for the owner when nextDueAt is inside the window', async () => {
    const r = await vaccination('2026-06-20');
    expect(await runVaccinationReminders(deps())).toEqual({ created: 1, candidates: 1 });
    expect(notifications.repo.rows[0]).toMatchObject({
      kind: 'vaccination.due',
      recipientUserId: ownerUserId,
      dedupeKey: `vaccination.due:${r.id}`,
      title: 'Max: Rabies due on 20 Jun',
      data: { petId, recordId: r.id },
    });
  });

  it('ignores vaccinations outside the window (past, or later than VACCINATION_REMINDER_DAYS)', async () => {
    await vaccination('2026-06-14');
    await vaccination('2026-06-26');
    expect(await runVaccinationReminders(deps())).toEqual({ created: 0, candidates: 0 });
    await vaccination('2026-06-25');
    expect((await runVaccinationReminders(deps())).created).toBe(1);
  });

  it('a second run creates nothing: the dedupe key makes the insert a no-op', async () => {
    await vaccination('2026-06-18');
    expect((await runVaccinationReminders(deps())).created).toBe(1);
    expect(await runVaccinationReminders(deps())).toEqual({ created: 0, candidates: 1 });
    expect(notifications.repo.rows).toHaveLength(1);
  });

  it('skips archived pets and inactive owners', async () => {
    await vaccination('2026-06-18');
    await pets.update('c1', petId, { archivedAt: new Date() });
    expect((await runVaccinationReminders(deps())).candidates).toBe(0);
    await pets.update('c1', petId, { archivedAt: null });
    await users.update('c1', ownerUserId, { isActive: false });
    expect((await runVaccinationReminders(deps())).candidates).toBe(0);
  });
});
