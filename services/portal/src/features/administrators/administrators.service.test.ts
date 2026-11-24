import { beforeEach, describe, expect, it } from 'vitest';
import { FakeUsersRepository } from '../../../test/fakes/users.repository.js';
import type { Actor } from '../../common/auth/actor.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../common/http/errors.js';
import { AdministratorsService } from './administrators.service.js';

describe('AdministratorsService', () => {
  let users: FakeUsersRepository;
  let service: AdministratorsService;
  let admin: Actor;
  let vetId: string;

  beforeEach(async () => {
    users = new FakeUsersRepository();
    service = new AdministratorsService(users);
    const root = await users.create({
      clinicId: null,
      email: 'root@test.com',
      passwordHash: 'h',
      role: 'admin',
      displayName: 'Root',
    });
    admin = { sub: root.id, role: 'admin' };
    vetId = (
      await users.create({
        clinicId: 'c1',
        email: 'ann@test.com',
        passwordHash: 'h',
        role: 'vet',
        displayName: 'Ann',
      })
    ).id;
  });

  it('grants a vet admin access by email, lists them, and revokes it again', async () => {
    const granted = await service.grant(admin, ' ANN@test.com ');
    expect(granted).toMatchObject({ id: vetId, isAdmin: true, tokenVersion: 1 });
    expect((await service.list(admin)).map((u) => u.displayName)).toEqual(['Ann', 'Root']);
    await expect(service.grant(admin, 'ann@test.com')).rejects.toBeInstanceOf(ConflictError);
    await service.revoke(admin, vetId);
    expect((await service.list(admin)).map((u) => u.displayName)).toEqual(['Root']);
  });

  it('refuses unknown emails, non-admin callers, and removing the last administrator', async () => {
    await expect(service.grant(admin, 'nobody@test.com')).rejects.toBeInstanceOf(ValidationError);
    await expect(service.list({ sub: vetId, role: 'vet', clinicId: 'c1' })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(service.revoke(admin, admin.sub)).rejects.toBeInstanceOf(ConflictError);
    await service.grant(admin, 'ann@test.com');
    await expect(service.revoke(admin, admin.sub)).rejects.toBeInstanceOf(NotFoundError);
    users.rows = users.rows.map((u) => (u.id === admin.sub ? { ...u, isActive: false } : u));
    await expect(service.revoke(admin, vetId)).rejects.toBeInstanceOf(ConflictError);
  });

  it('shows a demo admin only itself and blocks every change to the list', async () => {
    const demoAdmin: Actor = { sub: vetId, role: 'admin', clinicId: 'c1', demo: 'session' };
    expect((await service.list(demoAdmin)).map((u) => u.id)).toEqual([vetId]);
    await expect(service.grant(demoAdmin, 'ana@test.com')).rejects.toThrow(
      new ForbiddenError('Not available in the demo.'),
    );
    await expect(service.revoke(demoAdmin, admin.sub)).rejects.toBeInstanceOf(ForbiddenError);
    expect((await service.list(admin)).map((u) => u.displayName)).toEqual(['Root']);
  });
});
