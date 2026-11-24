import { beforeEach, describe, expect, it } from 'vitest';
import { FakeClinicsRepository } from '../../../test/fakes/clinics.repository.js';
import { FakeClock } from '../../../test/fakes/clock.js';
import { FakeUsersRepository } from '../../../test/fakes/users.repository.js';
import { RecordingProvider } from '../../../test/fakes/recording-provider.js';
import { ForbiddenError, NotFoundError } from '../../common/http/errors.js';
import type {
  AudienceQuery,
  AudienceRecipient,
  CampaignAudienceRepo,
} from './campaign-audience.repository.js';
import { CampaignsService, monthsBefore, ownerPortalPaths } from './campaigns.service.js';

class RecordingAudience implements CampaignAudienceRepo {
  queries: AudienceQuery[] = [];
  result: AudienceRecipient[] = [];
  async findRecipients(query: AudienceQuery): Promise<AudienceRecipient[]> {
    this.queries.push(query);
    return this.result;
  }
}

const NOW = new Date('2026-11-02T12:00:00.000Z');
const HOURS = { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null };

describe('CampaignsService', () => {
  let users: FakeUsersRepository;
  let clinics: FakeClinicsRepository;
  let audience: RecordingAudience;
  let service: CampaignsService;
  let clinicId: string;
  let otherClinicId: string;

  beforeEach(async () => {
    users = new FakeUsersRepository();
    clinics = new FakeClinicsRepository();
    audience = new RecordingAudience();
    service = new CampaignsService({
      clinics,
      users,
      audience,
      provider: new RecordingProvider(),
      clock: new FakeClock(NOW),
    });
    clinicId = (
      await clinics.create({
        slug: 'north',
        name: 'North Paws',
        address: '',
        timezone: 'UTC',
        openingHours: HOURS,
      })
    ).id;
    otherClinicId = (
      await clinics.create({
        slug: 'south',
        name: 'South Tails',
        address: '',
        timezone: 'UTC',
        openingHours: HOURS,
      })
    ).id;
  });

  const vet = async (isManager: boolean, clinic = clinicId) =>
    users.create({
      clinicId: clinic,
      email: `${String(isManager)}@v`,
      passwordHash: 'h',
      role: 'vet',
      displayName: 'Vet',
      isManager,
    });

  it('resolves an audience with the clinic name, the due window and the visit cut-off', async () => {
    audience.result = [{ userId: 'u', ownerId: 'o', email: 'e', displayName: 'Sam' }];
    const result = await service.resolveAudience(clinicId, { vaccinationDue: true, noVisitForMonths: 12 });
    expect(result).toEqual({ clinicName: 'North Paws', recipients: audience.result });
    expect(audience.queries[0]).toMatchObject({
      clinicId,
      now: NOW,
      vaccinationDueBy: '2026-12-02',
      lastVisitAfter: new Date('2025-11-02T12:00:00.000Z'),
    });
    await service.resolveAudience(clinicId, {});
    expect(audience.queries[1]?.lastVisitAfter).toBeNull();
    await expect(service.resolveAudience('00000000-0000-4000-8000-000000000000', {})).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('returns a contact with the clinic name and flags, or not found', async () => {
    const manager = await vet(true);
    expect(await service.contact(manager.id)).toEqual({
      userId: manager.id,
      email: 'true@v',
      displayName: 'Vet',
      role: 'vet',
      clinicId,
      clinicName: 'North Paws',
      isManager: true,
      isActive: true,
    });
    const admin = await users.create({
      clinicId: null,
      email: 'a@a',
      passwordHash: 'h',
      role: 'admin',
      displayName: 'Admin',
    });
    expect(await service.contact(admin.id)).toMatchObject({
      clinicId: null,
      clinicName: null,
      isManager: false,
    });
    await expect(service.contact('00000000-0000-4000-8000-000000000000')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('drafts for admins and the clinic manager only', async () => {
    const manager = await vet(true);
    const plain = await vet(false);
    const draft = await service.draft(
      { sub: manager.id, role: 'vet', clinicId },
      clinicId,
      '  vaccination due ',
    );
    expect(draft.ctaPath).toBe('/portal/north/appointments/new');
    expect((await service.draft({ sub: 'admin', role: 'admin' }, otherClinicId, 'news')).ctaPath).toBe(
      '/portal/south/pets',
    );
    await expect(
      service.draft({ sub: plain.id, role: 'vet', clinicId }, clinicId, 'x'),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      service.draft({ sub: manager.id, role: 'vet', clinicId }, otherClinicId, 'x'),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(service.draft({ sub: 'o', role: 'owner', clinicId }, clinicId, 'x')).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await users.updateById(manager.id, { isActive: false });
    await expect(
      service.draft({ sub: manager.id, role: 'vet', clinicId }, clinicId, 'x'),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      service.draft({ sub: 'admin', role: 'admin' }, '00000000-0000-4000-8000-000000000000', 'x'),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('lets a demo admin draft for its own clinic only', async () => {
    const demoAdmin = { sub: 'demo', role: 'admin' as const, clinicId, demo: 'session' };
    expect((await service.draft(demoAdmin, clinicId, 'news')).ctaPath).toMatch(/^\/portal\/north\//);
    await expect(service.draft(demoAdmin, otherClinicId, 'news')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('lists the owner-portal paths with booking first and counts months back', () => {
    expect(ownerPortalPaths('demo-01').map((p) => p.path)).toEqual([
      '/portal/demo-01/appointments/new',
      '/portal/demo-01/pets',
      '/portal/demo-01/appointments',
      '/portal/demo-01/invoices',
      '/portal/demo-01/messages',
      '/portal/demo-01/assistant',
    ]);
    expect(monthsBefore(new Date('2026-03-31T00:00:00.000Z'), 1).toISOString()).toBe(
      '2026-02-28T00:00:00.000Z',
    );
  });
});
