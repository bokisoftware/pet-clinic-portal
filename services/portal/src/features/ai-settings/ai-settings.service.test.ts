import { beforeEach, describe, expect, it } from 'vitest';
import { FakeClinicsRepository } from '../../../test/fakes/clinics.repository.js';
import { FakeUsersRepository } from '../../../test/fakes/users.repository.js';
import type { Actor } from '../../common/auth/actor.js';
import { ForbiddenError } from '../../common/http/errors.js';
import { AiSettingsService } from './ai-settings.service.js';

describe('AiSettingsService', () => {
  let users: FakeUsersRepository;
  let clinics: FakeClinicsRepository;
  let service: AiSettingsService;
  let manager: Actor;
  let vet: Actor;
  let owner: Actor;
  let clinicId: string;

  beforeEach(async () => {
    users = new FakeUsersRepository();
    clinics = new FakeClinicsRepository();
    service = new AiSettingsService({ users, clinics });
    clinicId = (
      await clinics.create({
        slug: 'a',
        name: 'A',
        address: '',
        timezone: 'Europe/Berlin',
        openingHours: { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null },
      })
    ).id;
    const person = (email: string, role: 'vet' | 'owner', isManager = false) =>
      users.create({ clinicId, email, passwordHash: 'h', role, displayName: email, isManager });
    manager = { sub: (await person('m@x', 'vet', true)).id, role: 'vet', clinicId };
    vet = { sub: (await person('v@x', 'vet')).id, role: 'vet', clinicId };
    owner = { sub: (await person('o@x', 'owner')).id, role: 'owner', clinicId };
  });

  it('shows every feature of the portal as on by default', async () => {
    const view = await service.view(vet);
    expect(view).toMatchObject({ scope: 'clinic', canChange: false });
    expect(view.features.every((feature) => feature.on)).toBe(true);
    expect((await service.view(owner)).features.map((feature) => feature.key)).toEqual([
      'assistant',
      'record_explanations',
      'visit_prep',
      'quick_replies',
    ]);
  });

  it('lets a manager switch a feature off for every vet of the clinic and nobody else', async () => {
    await service.save(manager, ['visit_notes', 'assistant']);
    expect(await service.isOn(vet, 'visit_notes')).toBe(false);
    expect(await service.isOn(vet, 'reply_drafts')).toBe(true);
    expect(await service.isOn(owner, 'assistant')).toBe(true);
    expect(await service.clinicAllows(clinicId, 'visit_notes')).toBe(false);
    await expect(service.assertOn(vet, 'visit_notes')).rejects.toBeInstanceOf(ForbiddenError);
    await expect(service.save(vet, [])).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("keeps a pet owner's choice on their own account and can switch it back on", async () => {
    const saved = await service.save(owner, ['assistant']);
    expect(saved).toMatchObject({ scope: 'personal', canChange: true });
    expect(await service.isOn(owner, 'assistant')).toBe(false);
    await service.save(owner, []);
    expect(await service.isOn(owner, 'assistant')).toBe(true);
  });
});
