import { beforeEach, describe, expect, it } from 'vitest';
import { FakeClinicsRepository } from '../../../test/fakes/clinics.repository.js';
import { FakeClock } from '../../../test/fakes/clock.js';
import { FakeRateLimitsRepository } from '../../../test/fakes/rate-limits.repository.js';
import { FakeOwnersRepository } from '../../../test/fakes/owners.repository.js';
import { FakePetsRepository } from '../../../test/fakes/pets.repository.js';
import { FakeUsersRepository } from '../../../test/fakes/users.repository.js';
import type { Actor } from '../../common/auth/actor.js';
import { TokenService } from '../../common/auth/auth.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../common/http/errors.js';
import { createAuthServices, type AuthServices } from '../auth/auth.services.js';
import { ClientsService, INVITE_TTL_MS } from './clients.service.js';

const jwt = { secret: 'unit-test-secret-unit-test-secret', accessTtl: '1h', refreshTtl: '7d' };
const hours = { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null };

describe('ClientsService', () => {
  let users: FakeUsersRepository;
  let owners: FakeOwnersRepository;
  let pets: FakePetsRepository;
  let clock: FakeClock;
  let service: ClientsService;
  let auth: AuthServices;
  let clinics: FakeClinicsRepository;
  let vetA: Actor;
  let vetB: Actor;
  let clinicA: string;

  beforeEach(async () => {
    users = new FakeUsersRepository();
    owners = new FakeOwnersRepository(users);
    pets = new FakePetsRepository(owners, users);
    clinics = new FakeClinicsRepository();
    clinics.users = users;
    clock = new FakeClock(new Date('2026-06-15T10:00:00.000Z'));
    service = new ClientsService(owners, users, clinics, clock);
    auth = createAuthServices({
      users,
      owners,
      clinics,
      tokens: new TokenService(jwt),
      clock,
      rateLimits: new FakeRateLimitsRepository(),
    });
    clinicA = (
      await clinics.create({
        slug: 'north',
        name: 'North',
        address: '',
        timezone: 'UTC',
        openingHours: hours,
      })
    ).id;
    const clinicB = (
      await clinics.create({
        slug: 'south',
        name: 'South',
        address: '',
        timezone: 'UTC',
        openingHours: hours,
      })
    ).id;
    const a = await users.create({
      clinicId: clinicA,
      email: 'va@x',
      passwordHash: 'h',
      role: 'vet',
      displayName: 'A',
    });
    const b = await users.create({
      clinicId: clinicB,
      email: 'vb@x',
      passwordHash: 'h',
      role: 'vet',
      displayName: 'B',
    });
    vetA = { sub: a.id, role: 'vet', clinicId: clinicA };
    vetB = { sub: b.id, role: 'vet', clinicId: clinicB };
  });

  const addLinda = () =>
    service.create(vetA, { displayName: ' Linda Parker ', email: ' Linda@Test.com ', phone: ' +1 555 ' });

  it('a vet adds a client without portal access; the list shows them with their pet count', async () => {
    const linda = await addLinda();
    expect(linda).toMatchObject({
      displayName: 'Linda Parker',
      email: 'linda@test.com',
      portalActive: false,
      petCount: 0,
    });
    expect(linda.owner.phone).toBe('+1 555');
    await pets.create({
      ownerId: linda.owner.id,
      clinicId: clinicA,
      name: 'Bo',
      species: 'dog',
      sex: 'male',
    });
    const list = await service.list(vetA, undefined);
    expect(list.map((c) => [c.displayName, c.petCount])).toEqual([['Linda Parker', 1]]);
    expect(await service.list(vetB, undefined)).toEqual([]);
    expect(await service.list({ sub: 'admin', role: 'admin' }, clinicA)).toHaveLength(1);
  });

  it('refuses a duplicate email at the clinic, and owners or admins adding clients', async () => {
    await addLinda();
    await expect(addLinda()).rejects.toBeInstanceOf(ConflictError);
    await expect(
      service.create(
        { sub: 'admin', role: 'admin' },
        { displayName: 'X', email: 'x@test.com', phone: '123' },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('the client cannot log in until they open the invite link; the link works once and expires', async () => {
    const linda = await addLinda();
    const login = () =>
      auth.login.login({ clinicSlug: 'north', email: 'linda@test.com', password: 'tall-otter-sails-42' });
    await expect(login()).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(
      auth.registration.register({
        clinicSlug: 'north',
        email: 'linda@test.com',
        password: 'tall-otter-sails-42',
        displayName: 'L',
        phone: '123',
      }),
    ).rejects.toThrow('ask them for an invite link');

    const invite = await service.invite(vetA, linda.owner.id);
    expect(invite.path).toMatch(/^\/portal\/north\/activate\?token=[\w-]{43}$/);
    expect(invite.expiresAt.getTime()).toBe(clock.now().getTime() + INVITE_TTL_MS);
    const token = new URL(invite.path, 'http://x').searchParams.get('token') ?? '';

    const activated = await auth.login.activate({ token, password: 'tall-otter-sails-42' });
    expect(activated.user).toMatchObject({ email: 'linda@test.com', clinicSlug: 'north', role: 'owner' });
    await expect(login()).resolves.toBeTruthy();
    await expect(auth.login.activate({ token, password: 'quiet-harbor-lamp-73' })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(service.invite(vetA, linda.owner.id)).rejects.toBeInstanceOf(ConflictError);
  });

  it('an invite expires after its lifetime, a newer one replaces it, and only the own clinic can invite', async () => {
    const linda = await addLinda();
    const first = await service.invite(vetA, linda.owner.id);
    const second = await service.invite(vetA, linda.owner.id);
    const tokenOf = (path: string) => new URL(path, 'http://x').searchParams.get('token') ?? '';
    await expect(
      auth.login.activate({ token: tokenOf(first.path), password: 'tall-otter-sails-42' }),
    ).rejects.toBeInstanceOf(ValidationError);
    clock.set(new Date(second.expiresAt.getTime() + 1));
    await expect(
      auth.login.activate({ token: tokenOf(second.path), password: 'tall-otter-sails-42' }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(service.invite(vetB, linda.owner.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('a demo vet cannot invite a client, and an invite into a demo clinic cannot be activated', async () => {
    const lena = await addLinda();
    await expect(service.invite({ ...vetA, demo: 'session' }, lena.owner.id)).rejects.toThrow(
      new ForbiddenError('Not available in the demo.'),
    );
    const invite = await service.invite(vetA, lena.owner.id);
    const token = new URL(invite.path, 'http://x').searchParams.get('token') ?? '';
    const sandboxAuth = createAuthServices({
      users,
      owners,
      clinics,
      tokens: new TokenService(jwt),
      clock,
      rateLimits: new FakeRateLimitsRepository(),
      demoSessions: {
        isLive: async () => true,
        isOpen: async () => true,
        isSandboxClinic: async (id: string) => id === clinicA,
      },
    });
    await expect(
      sandboxAuth.login.activate({ token, password: 'tall-otter-sails-42' }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect((await users.findById(lena.owner.userId))?.passwordHash).toBeNull();
  });
});
