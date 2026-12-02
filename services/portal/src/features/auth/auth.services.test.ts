import bcrypt from 'bcryptjs';
import { createSigner } from 'fast-jwt';
import { beforeEach, describe, expect, it } from 'vitest';
import { FakeClinicsRepository } from '../../../test/fakes/clinics.repository.js';
import { FakeClock } from '../../../test/fakes/clock.js';
import { FakeRateLimitsRepository } from '../../../test/fakes/rate-limits.repository.js';
import { FakeOwnersRepository } from '../../../test/fakes/owners.repository.js';
import { FakeUsersRepository } from '../../../test/fakes/users.repository.js';
import { TokenService } from '../../common/auth/auth.js';
import { NoMailer } from '../../common/mailer.js';
import {
  ConflictError,
  ForbiddenError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from '../../common/http/errors.js';
import { createAuthServices, type AuthServices } from './auth.services.js';
import { FAILED_LOGIN_WINDOW_MS, MAX_FAILED_LOGINS } from './login.service.js';
import { MAX_SIGNUPS_PER_WINDOW, slugFromName } from './registration.service.js';

const jwt = { secret: 'unit-test-secret-unit-test-secret', accessTtl: '1h', refreshTtl: '7d' };
const hours = { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null };

describe('auth services', () => {
  let users: FakeUsersRepository;
  let owners: FakeOwnersRepository;
  let clinics: FakeClinicsRepository;
  let tokens: TokenService;
  let service: AuthServices;
  let clinicA: string;
  let clinicB: string;

  beforeEach(async () => {
    users = new FakeUsersRepository();
    owners = new FakeOwnersRepository(users);
    clinics = new FakeClinicsRepository();
    clinics.users = users;
    tokens = new TokenService(jwt);
    service = createAuthServices({
      users,
      owners,
      clinics,
      tokens,
      clock: new FakeClock(),
      rateLimits: new FakeRateLimitsRepository(),
    });
    clinicA = (
      await clinics.create({ slug: 'a', name: 'A', address: '', timezone: 'UTC', openingHours: hours })
    ).id;
    clinicB = (
      await clinics.create({ slug: 'b', name: 'B', address: '', timezone: 'UTC', openingHours: hours })
    ).id;
    await clinics.create({
      slug: 'closed',
      name: 'C',
      address: '',
      timezone: 'UTC',
      openingHours: hours,
      isActive: false,
    });
    await users.create({
      clinicId: null,
      email: 'admin@x.com',
      passwordHash: await bcrypt.hash('tall-otter-sails-42', 4),
      role: 'admin',
      displayName: 'Admin',
    });
  });

  const register = (over: Partial<Parameters<AuthServices['registration']['register']>[0]> = {}) =>
    service.registration.register({
      clinicSlug: 'a',
      email: 'Mia@Example.com',
      password: 'tall-otter-sails-42',
      displayName: 'Mia',
      phone: '+1',
      ...over,
    });

  describe('register', () => {
    it('creates an owner account in the clinic named by slug, with the clinic in the token', async () => {
      const result = await register();
      expect(result.user.role).toBe('owner');
      expect(result.user.clinicId).toBe(clinicA);
      expect(result.user.clinicSlug).toBe('a');
      expect(result.user.email).toBe('mia@example.com');
      expect(tokens.verifyAccess(result.accessToken)).toEqual({
        sub: result.user.id,
        role: 'owner',
        clinicId: clinicA,
        ver: 0,
      });
      expect(owners.rows).toHaveLength(1);
      expect(owners.rows[0]?.clinicId).toBe(clinicA);
    });

    it('the same email at a second clinic creates a separate account', async () => {
      const first = await register({ clinicSlug: 'a' });
      const second = await register({ clinicSlug: 'b' });
      expect(second.user.id).not.toBe(first.user.id);
      expect(second.user.clinicId).toBe(clinicB);
    });

    it('the same email at the same clinic is rejected with ConflictError', async () => {
      await register();
      await expect(register()).rejects.toBeInstanceOf(ConflictError);
    });

    it('an unknown or inactive clinic is rejected with ValidationError', async () => {
      await expect(register({ clinicSlug: 'nope' })).rejects.toBeInstanceOf(ValidationError);
      await expect(register({ clinicSlug: 'closed' })).rejects.toBeInstanceOf(ValidationError);
    });

    it('stores a bcrypt hash, never the password', async () => {
      await register();
      const stored = users.rows.find((u) => u.email === 'mia@example.com');
      expect(stored?.passwordHash).not.toBe('tall-otter-sails-42');
      expect(await bcrypt.compare('tall-otter-sails-42', stored?.passwordHash ?? '')).toBe(true);
    });
  });

  describe('regional preferences', () => {
    it('stores a canonical time zone, a date order and a clock, and clears them again', async () => {
      const mia = await register();
      const me = await service.profile.updateProfile(mia.user.id, {
        preferences: { timeZone: 'europe/belgrade', dateOrder: 'dmy', hourCycle: 'h23' },
      });
      expect(me.preferences).toEqual({ timeZone: 'Europe/Belgrade', dateOrder: 'dmy', hourCycle: 'h23' });
      const partly = await service.profile.updateProfile(mia.user.id, { preferences: { timeZone: null } });
      expect(partly.preferences).toEqual({ timeZone: null, dateOrder: 'dmy', hourCycle: 'h23' });
      const cleared = await service.profile.updateProfile(mia.user.id, {
        preferences: { dateOrder: null, hourCycle: null },
      });
      expect(cleared.preferences).toEqual({ timeZone: null, dateOrder: null, hourCycle: null });
      await expect(
        service.profile.updateProfile(mia.user.id, { preferences: { timeZone: 'Mars/Olympus' } }),
      ).rejects.toBeInstanceOf(ValidationError);
    });
  });

  describe('vet who is also an administrator', () => {
    const addVet = async (isAdmin: boolean) =>
      users.create({
        clinicId: clinicA,
        email: 'dual@x.com',
        passwordHash: await bcrypt.hash('tall-otter-sails-42', 4),
        role: 'vet',
        displayName: 'Dr. Dual',
        isAdmin,
      });

    it('logs in as a vet by default and as an admin when asked, and switches both ways', async () => {
      await addVet(true);
      const asVet = await service.login.login({ email: 'dual@x.com', password: 'tall-otter-sails-42' });
      expect(asVet.user).toMatchObject({ role: 'vet', roles: ['vet', 'admin'], clinicSlug: 'a' });
      expect(tokens.verifyAccess(asVet.accessToken)).toMatchObject({ role: 'vet', clinicId: clinicA });

      const asAdmin = await service.login.login({
        email: 'dual@x.com',
        password: 'tall-otter-sails-42',
        as: 'admin',
      });
      expect(asAdmin.user.role).toBe('admin');
      expect(tokens.verifyAccess(asAdmin.accessToken)).toEqual({
        sub: asAdmin.user.id,
        role: 'admin',
        ver: 0,
      });
      const refreshed = await service.sessions.refresh(asAdmin.refreshToken);
      expect(refreshed.user.role).toBe('admin');

      const back = await service.sessions.switchRole({ sub: asAdmin.user.id, role: 'admin' }, 'vet');
      expect(tokens.verifyAccess(back.accessToken)).toMatchObject({ role: 'vet', clinicId: clinicA });
      expect((await service.sessions.refresh(back.refreshToken)).user.role).toBe('vet');
      expect((await service.sessions.me(back.user.id, 'admin')).role).toBe('admin');
    });

    it('refuses the admin role to a plain vet, at login and on a switch', async () => {
      const vet = await addVet(false);
      await expect(
        service.login.login({ email: 'dual@x.com', password: 'tall-otter-sails-42', as: 'admin' }),
      ).rejects.toBeInstanceOf(ForbiddenError);
      await expect(
        service.sessions.switchRole({ sub: vet.id, role: 'vet', clinicId: clinicA }, 'admin'),
      ).rejects.toBeInstanceOf(ForbiddenError);
      await expect(
        service.login.login({ email: 'admin@x.com', password: 'tall-otter-sails-42', as: 'vet' }),
      ).rejects.toBeInstanceOf(ForbiddenError);
      const vetSession = await service.login.login({
        email: 'dual@x.com',
        password: 'tall-otter-sails-42',
        as: 'vet',
      });
      expect(vetSession.user.roles).toEqual(['vet']);
    });
  });

  describe('login', () => {
    it('locks an email out after too many wrong passwords, even the right one', async () => {
      await register({ clinicSlug: 'a' });
      const attempt = (password: string) =>
        service.login.login({ clinicSlug: 'a', email: 'mia@example.com', password });
      for (let tries = 0; tries < MAX_FAILED_LOGINS; tries++)
        await expect(attempt('wrong')).rejects.toBeInstanceOf(UnauthorizedError);
      await expect(attempt('tall-otter-sails-42')).rejects.toBeInstanceOf(RateLimitError);
    });

    it('keeps the lockout in the shared store across instances and lifts it after the window', async () => {
      const clock = new FakeClock();
      const store = new FakeRateLimitsRepository();
      const first = createAuthServices({ users, owners, clinics, tokens, clock, rateLimits: store });
      await first.registration.register({
        clinicSlug: 'a',
        email: 'kai@example.com',
        password: 'tall-otter-sails-42',
        displayName: 'Kai',
        phone: '+1',
      });
      const attempt = (svc: AuthServices, password: string) =>
        svc.login.login({ clinicSlug: 'a', email: 'kai@example.com', password });
      for (let tries = 0; tries < MAX_FAILED_LOGINS; tries++)
        await expect(attempt(first, 'wrong')).rejects.toBeInstanceOf(UnauthorizedError);
      const restarted = createAuthServices({ users, owners, clinics, tokens, clock, rateLimits: store });
      await expect(attempt(restarted, 'tall-otter-sails-42')).rejects.toBeInstanceOf(RateLimitError);
      clock.advance(FAILED_LOGIN_WINDOW_MS + 1);
      expect((await attempt(restarted, 'tall-otter-sails-42')).user.email).toBe('kai@example.com');
      expect(store.hits).toHaveLength(0);
    });

    it('with clinicSlug matches an owner of that clinic only', async () => {
      await register({ clinicSlug: 'a' });
      const ok = await service.login.login({
        clinicSlug: 'a',
        email: 'mia@example.com',
        password: 'tall-otter-sails-42',
      });
      expect(ok.user.clinicSlug).toBe('a');
      await expect(
        service.login.login({ clinicSlug: 'b', email: 'mia@example.com', password: 'tall-otter-sails-42' }),
      ).rejects.toBeInstanceOf(UnauthorizedError);
    });

    it('rejects a wrong password with UnauthorizedError', async () => {
      await register();
      await expect(
        service.login.login({ clinicSlug: 'a', email: 'mia@example.com', password: 'wrong' }),
      ).rejects.toBeInstanceOf(UnauthorizedError);
    });

    it('without clinicSlug matches an admin only', async () => {
      const admin = await service.login.login({ email: 'admin@x.com', password: 'tall-otter-sails-42' });
      expect(admin.user.role).toBe('admin');
      expect(admin.user.clinicId).toBeNull();
      expect(tokens.verifyAccess(admin.accessToken)).toEqual({ sub: admin.user.id, role: 'admin', ver: 0 });
      await register();
      await expect(
        service.login.login({ email: 'mia@example.com', password: 'tall-otter-sails-42' }),
      ).rejects.toBeInstanceOf(UnauthorizedError);
    });

    it('an admin cannot log in through a clinic', async () => {
      await expect(
        service.login.login({ clinicSlug: 'a', email: 'admin@x.com', password: 'tall-otter-sails-42' }),
      ).rejects.toBeInstanceOf(UnauthorizedError);
    });

    it('an inactive account cannot log in', async () => {
      const r = await register();
      await users.update(clinicA, r.user.id, { isActive: false });
      await expect(
        service.login.login({ clinicSlug: 'a', email: 'mia@example.com', password: 'tall-otter-sails-42' }),
      ).rejects.toBeInstanceOf(UnauthorizedError);
    });
  });

  describe('demo admin', () => {
    const SESSION = '00000000-0000-4000-8000-0000000000d1';
    const demoAuth = () =>
      createAuthServices({
        users,
        owners,
        clinics,
        tokens,
        clock: new FakeClock(),
        rateLimits: new FakeRateLimitsRepository(),
        demoSessions: {
          isLive: async () => true,
          isOpen: async () => true,
          isSandboxClinic: async (id: string) => id === clinicA,
        },
      });
    const addSandboxVet = async (isManager: boolean) =>
      users.create({
        clinicId: clinicA,
        email: 'sandbox@x.com',
        passwordHash: await bcrypt.hash('tall-otter-sails-42', 4),
        role: 'vet',
        displayName: 'Dr. Sandbox',
        isManager,
      });

    it('signs the sandbox manager in as an admin scoped to the sandbox clinic, and refresh keeps it', async () => {
      const vet = await addSandboxVet(true);
      const auth = demoAuth();
      const asAdmin = await auth.sessions.issueDemo(vet.id, SESSION, true);
      expect(tokens.verifyAccess(asAdmin.accessToken)).toEqual({
        sub: vet.id,
        role: 'admin',
        clinicId: clinicA,
        ver: 0,
        demo: SESSION,
      });
      expect(tokens.verifyRefresh(asAdmin.refreshToken)).toMatchObject({ role: 'admin', demo: SESSION });
      expect(asAdmin.user).toMatchObject({
        role: 'admin',
        roles: ['admin'],
        clinicId: clinicA,
        clinicSlug: 'a',
        demo: true,
      });
      const refreshed = await auth.sessions.refresh(asAdmin.refreshToken);
      expect(tokens.verifyAccess(refreshed.accessToken)).toMatchObject({
        role: 'admin',
        clinicId: clinicA,
        demo: SESSION,
      });
      expect(await auth.sessions.me(vet.id, 'admin', SESSION)).toMatchObject({
        role: 'admin',
        roles: ['admin'],
      });
      const asVet = await auth.sessions.issueDemo(vet.id, SESSION);
      expect(asVet.user).toMatchObject({ role: 'vet', roles: ['vet'], demo: true });
    });

    it('refuses the demo admin role to a vet who does not manage the clinic', async () => {
      const vet = await addSandboxVet(false);
      await expect(demoAuth().sessions.issueDemo(vet.id, SESSION, true)).rejects.toBeInstanceOf(
        ForbiddenError,
      );
      expect((await demoAuth().sessions.me(vet.id, 'admin', SESSION)).role).toBe('vet');
      await expect(
        service.sessions.switchRole({ sub: vet.id, role: 'vet', clinicId: clinicA }, 'admin'),
      ).rejects.toBeInstanceOf(ForbiddenError);
    });

    it('refuses password sessions for people of a demo clinic and keeps demo sessions working', async () => {
      const vet = await addSandboxVet(true);
      const auth = demoAuth();
      await expect(
        auth.login.login({ email: 'sandbox@x.com', password: 'tall-otter-sails-42' }),
      ).rejects.toBeInstanceOf(UnauthorizedError);
      await expect(
        auth.login.login({ email: 'sandbox@x.com', password: 'tall-otter-sails-42', as: 'vet' }),
      ).rejects.toBeInstanceOf(UnauthorizedError);
      await expect(auth.sessions.refresh(tokens.signRefresh(vet.id, 0))).rejects.toBeInstanceOf(
        UnauthorizedError,
      );
      await expect(auth.sessions.refresh(tokens.signRefresh(vet.id, 0, 'admin'))).rejects.toBeInstanceOf(
        UnauthorizedError,
      );
      await expect(
        auth.registration.register({
          clinicSlug: 'a',
          email: 'new@x.com',
          password: 'tall-otter-sails-42',
          displayName: 'New',
          phone: '+1',
        }),
      ).rejects.toBeInstanceOf(ValidationError);
      expect(await users.findOwnerByEmail(clinicA, 'new@x.com')).toBeUndefined();
      const demo = await auth.sessions.issueDemo(vet.id, SESSION);
      expect((await auth.sessions.refresh(demo.refreshToken)).user.demo).toBe(true);
      await expect(
        auth.registration.register({
          clinicSlug: 'b',
          email: 'b@x.com',
          password: 'tall-otter-sails-42',
          displayName: 'B',
          phone: '+1',
        }),
      ).resolves.toBeTruthy();
    });

    it('refuses a role switch from a demo token in the service', async () => {
      const vet = await addSandboxVet(true);
      await expect(
        service.sessions.switchRole({ sub: vet.id, role: 'vet', clinicId: clinicA, demo: SESSION }, 'admin'),
      ).rejects.toThrow(new ForbiddenError('Not available in the demo.'));
    });

    it('refuses a password change from a demo token in the service', async () => {
      const vet = await addSandboxVet(true);
      await expect(
        service.profile.changePassword(
          vet.id,
          { currentPassword: 'tall-otter-sails-42', newPassword: 'quiet-harbor-lamp-73' },
          'vet',
          SESSION,
        ),
      ).rejects.toThrow(new ForbiddenError('Not available in the demo.'));
    });

    it('treats a refresh token with an empty demo claim as invalid', async () => {
      const vet = await addSandboxVet(true);
      const forged = createSigner({ key: `${jwt.secret}:refresh`, expiresIn: 60_000 })({
        sub: vet.id,
        ver: 0,
        demo: '',
      });
      expect(() => tokens.verifyRefresh(forged)).toThrow(UnauthorizedError);
    });

    it('keeps a real admin session platform-wide without a clinic in the token', async () => {
      const real = await service.login.login({ email: 'admin@x.com', password: 'tall-otter-sails-42' });
      expect(tokens.verifyAccess(real.accessToken)).toEqual({ sub: real.user.id, role: 'admin', ver: 0 });
    });
  });

  describe('refresh', () => {
    it('issues a new pair for a valid refresh token', async () => {
      const r = await register();
      const next = await service.sessions.refresh(r.refreshToken);
      expect(next.user.id).toBe(r.user.id);
      expect(tokens.verifyAccess(next.accessToken).sub).toBe(r.user.id);
    });

    it('rejects an access token used as a refresh token', async () => {
      const r = await register();
      await expect(service.sessions.refresh(r.accessToken)).rejects.toBeInstanceOf(UnauthorizedError);
      await expect(service.sessions.refresh(undefined)).rejects.toBeInstanceOf(UnauthorizedError);
    });

    it('rejects a refresh for a deactivated account', async () => {
      const r = await register();
      await users.update(clinicA, r.user.id, { isActive: false });
      await expect(service.sessions.refresh(r.refreshToken)).rejects.toBeInstanceOf(UnauthorizedError);
    });
  });

  describe('me', () => {
    it('returns the profile with the clinic slug resolved from the database', async () => {
      const r = await register();
      expect(await service.sessions.me(r.user.id)).toEqual(r.user);
    });
  });

  describe('clinic sign-up', () => {
    const signup = (over: Partial<Parameters<AuthServices['registration']['signupClinic']>[0]> = {}) =>
      service.registration.signupClinic({
        clinicName: 'Happy Tails Clinic',
        address: '1 Main St',
        timezone: 'Europe/Belgrade',
        displayName: 'Dr Jovana',
        email: 'Jovana@Test.com',
        password: 'tall-otter-sails-42',
        ...over,
      });

    it('creates the clinic with default hours and its first vet as manager, logged in', async () => {
      const result = await signup();
      expect(result.user).toMatchObject({
        role: 'vet',
        email: 'jovana@test.com',
        clinicSlug: 'happy-tails-clinic',
        isManager: true,
      });
      const clinic = await clinics.findBySlug('happy-tails-clinic');
      expect(clinic?.openingHours.mon).toEqual({ open: '09:00', close: '17:00' });
      expect(clinic?.openingHours.sun).toBeNull();
      expect(tokens.verifyRefresh(result.refreshToken)).toEqual({ sub: result.user.id, version: 0 });
    });

    it('finds a free portal address, rejects a taken name, a used vet email and an unknown time zone', async () => {
      await clinics.create({
        slug: 'happy-tails',
        name: 'Other',
        address: '',
        timezone: 'UTC',
        openingHours: hours,
      });
      const second = await signup({ clinicName: 'Happy Tails', email: 'x@test.com' });
      expect(second.user.clinicSlug).toBe('happy-tails-2');
      await expect(signup({ clinicName: 'happy tails', email: 'y@test.com' })).rejects.toBeInstanceOf(
        ConflictError,
      );
      await expect(signup({ clinicName: 'New One', email: 'X@test.com' })).rejects.toBeInstanceOf(
        ConflictError,
      );
      await expect(signup({ clinicName: 'Admin Clinic', email: 'admin@x.com' })).rejects.toBeInstanceOf(
        ConflictError,
      );
      await expect(signup({ clinicName: 'Tz', timezone: 'Mars/Base' })).rejects.toBeInstanceOf(
        ValidationError,
      );
    });

    it('stores the canonical time zone and throttles sign-ups per address', async () => {
      const first = await signup({
        timezone: 'europe/belgrade',
        clinicName: 'Zone Clinic',
        email: 'z@test.com',
      });
      expect((await clinics.findBySlug(first.user.clinicSlug ?? ''))?.timezone).toBe('Europe/Belgrade');
      await expect(
        signup({ clinicName: 'Offset', email: 'o@test.com', timezone: '+01:00' }),
      ).rejects.toBeInstanceOf(ValidationError);
      for (let i = 0; i < MAX_SIGNUPS_PER_WINDOW; i++)
        await service.registration
          .signupClinic(
            {
              clinicName: `Flood ${i}`,
              address: 'x',
              timezone: 'UTC',
              displayName: 'F',
              email: `f${i}@test.com`,
              password: 'tall-otter-sails-42',
            },
            '203.0.113.9',
          )
          .catch(() => undefined);
      await expect(
        service.registration.signupClinic(
          {
            clinicName: 'One more',
            address: 'x',
            timezone: 'UTC',
            displayName: 'F',
            email: 'more@test.com',
            password: 'tall-otter-sails-42',
          },
          '203.0.113.9',
        ),
      ).rejects.toBeInstanceOf(RateLimitError);
    });

    it('turns any name into a portal address', () => {
      expect(slugFromName('  Šapa & Rep — Beograd!  ')).toBe('sapa-rep-beograd');
      expect(slugFromName('!!!')).toBe('clinic');
      expect(slugFromName('a'.repeat(80)).length).toBeLessThanOrEqual(48);
    });
  });

  describe('account', () => {
    it('updates the name and an owner phone; a vet has no phone', async () => {
      const owner = await register();
      const me = await service.profile.updateProfile(owner.user.id, {
        displayName: ' Mia W ',
        phone: ' +44 1 ',
      });
      expect(me).toMatchObject({ displayName: 'Mia W', phone: '+44 1' });
      const vet = await service.registration.signupClinic({
        clinicName: 'Vet Place',
        address: 'x',
        timezone: 'UTC',
        displayName: 'V',
        email: 'v@test.com',
        password: 'tall-otter-sails-42',
      });
      await expect(
        service.profile.updateProfile(vet.user.id, { displayName: 'Renamed', phone: '+1 2' }),
      ).rejects.toBeInstanceOf(ValidationError);
      expect((await service.sessions.me(vet.user.id)).displayName).toBe('V');
      await expect(service.profile.updateProfile('missing', { displayName: 'x' })).rejects.toBeInstanceOf(
        UnauthorizedError,
      );
    });

    it('changes the password only with the current one, and never to the same', async () => {
      const owner = await register();
      await expect(
        service.profile.changePassword(owner.user.id, {
          currentPassword: 'wrong-one',
          newPassword: 'quiet-harbor-lamp-73',
        }),
      ).rejects.toBeInstanceOf(ValidationError);
      await expect(
        service.profile.changePassword(owner.user.id, {
          currentPassword: 'tall-otter-sails-42',
          newPassword: 'tall-otter-sails-42',
        }),
      ).rejects.toBeInstanceOf(ValidationError);
      await service.profile.changePassword(owner.user.id, {
        currentPassword: 'tall-otter-sails-42',
        newPassword: 'quiet-harbor-lamp-73',
      });
      await expect(
        service.login.login({ clinicSlug: 'a', email: 'mia@example.com', password: 'tall-otter-sails-42' }),
      ).rejects.toBeInstanceOf(UnauthorizedError);
      const again = await service.login.login({
        clinicSlug: 'a',
        email: 'mia@example.com',
        password: 'quiet-harbor-lamp-73',
      });
      expect(again.user.id).toBe(owner.user.id);
    });
  });

  describe('forgotten password', () => {
    it('emails a one-hour link that sets a new password, and says nothing for an unknown address', async () => {
      const mailer = new NoMailer();
      const withMail = createAuthServices({
        users,
        owners,
        clinics,
        tokens,
        clock: new FakeClock(),
        rateLimits: new FakeRateLimitsRepository(),
        mailer,
        publicBaseUrl: 'http://app.test',
      });
      await withMail.login.forgotPassword({ email: 'nobody@test.com' });
      expect(mailer.sent).toEqual([]);
      const account = await users.create({
        clinicId: clinicA,
        email: 'reset.me@test.com',
        passwordHash: 'x',
        displayName: 'Dr Reset',
        role: 'vet',
        isActive: true,
      });
      await withMail.login.forgotPassword({ email: account.email });
      expect(mailer.sent).toHaveLength(1);
      const link = /http:\/\/app\.test\/reset\?token=(\S+)/.exec(mailer.sent[0]?.text ?? '');
      expect(link).not.toBeNull();
      const result = await withMail.login.activate({
        token: decodeURIComponent(link?.[1] ?? ''),
        password: 'tall-otter-sails-42',
      });
      expect(result.user.id).toBe(account.id);
    });
  });

  describe('email address', () => {
    it('a new pet owner confirms the address with the emailed link', async () => {
      const mailer = new NoMailer();
      const withMail = createAuthServices({
        users,
        owners,
        clinics,
        tokens,
        clock: new FakeClock(),
        rateLimits: new FakeRateLimitsRepository(),
        mailer,
        publicBaseUrl: 'http://app.test',
      });
      const registered = await withMail.registration.register({
        clinicSlug: 'a',
        email: 'new.owner@example.com',
        password: 'tall-otter-sails-42',
        displayName: 'New Owner',
        phone: '+44 20 7946 0000',
      });
      expect(registered.user.emailVerified).toBe(false);
      const link = /http:\/\/app\.test\/verify\?token=(\S+)/.exec(mailer.sent[0]?.text ?? '');
      expect(link).not.toBeNull();
      await expect(withMail.registration.verifyEmail('not-the-token')).rejects.toBeInstanceOf(
        ValidationError,
      );
      await withMail.registration.verifyEmail(decodeURIComponent(link?.[1] ?? ''));
      expect((await withMail.sessions.me(registered.user.id)).emailVerified).toBe(true);
    });

    it('changes with the current password and refuses an address that is taken', async () => {
      const first = await service.registration.register({
        clinicSlug: 'a',
        email: 'first@example.com',
        password: 'tall-otter-sails-42',
        displayName: 'First',
        phone: '+44 20 7946 0001',
      });
      await service.registration.register({
        clinicSlug: 'a',
        email: 'second@example.com',
        password: 'tall-otter-sails-42',
        displayName: 'Second',
        phone: '+44 20 7946 0002',
      });
      await expect(
        service.profile.changeEmail(first.user.id, {
          email: 'moved@example.com',
          currentPassword: 'wrong-password-1',
        }),
      ).rejects.toBeInstanceOf(ValidationError);
      await expect(
        service.profile.changeEmail(first.user.id, {
          email: 'second@example.com',
          currentPassword: 'tall-otter-sails-42',
        }),
      ).rejects.toBeInstanceOf(ConflictError);
      const moved = await service.profile.changeEmail(first.user.id, {
        email: 'Moved@Example.com',
        currentPassword: 'tall-otter-sails-42',
      });
      expect(moved.email).toBe('moved@example.com');
    });
  });

  describe('login link', () => {
    it('emails a link that logs in once, and says nothing for an unknown address', async () => {
      const mailer = new NoMailer();
      const clock = new FakeClock();
      const withMail = createAuthServices({
        users,
        owners,
        clinics,
        tokens,
        clock,
        rateLimits: new FakeRateLimitsRepository(),
        mailer,
        publicBaseUrl: 'http://app.test',
      });
      await withMail.login.sendLoginLink({ email: 'nobody@test.com' });
      expect(mailer.sent).toEqual([]);
      const account = await users.create({
        clinicId: clinicA,
        email: 'link.me@test.com',
        passwordHash: 'x',
        displayName: 'Dr Link',
        role: 'vet',
        isActive: true,
      });
      await withMail.login.sendLoginLink({ email: 'Link.Me@test.com' });
      const token = decodeURIComponent(
        /http:\/\/app\.test\/login-link\?token=(\S+)/.exec(mailer.sent[0]?.text ?? '')?.[1] ?? '',
      );
      expect((await withMail.login.loginWithLink(token)).user.id).toBe(account.id);
      await expect(withMail.login.loginWithLink(token)).rejects.toBeInstanceOf(ValidationError);
    });

    it('a sign-up without a password logs nobody in and emails a link that does', async () => {
      const mailer = new NoMailer();
      const withMail = createAuthServices({
        users,
        owners,
        clinics,
        tokens,
        clock: new FakeClock(),
        rateLimits: new FakeRateLimitsRepository(),
        mailer,
        publicBaseUrl: 'http://app.test',
      });
      const created = await withMail.registration.signupClinic({
        clinicName: 'Linkvale',
        address: '1 Quay',
        timezone: 'Europe/Belgrade',
        displayName: 'Dr Nopass',
        email: 'nopass@test.com',
      });
      expect(created).toBeNull();
      const token = decodeURIComponent(/token=(\S+)/.exec(mailer.sent[0]?.text ?? '')?.[1] ?? '');
      const session = await withMail.login.loginWithLink(token);
      expect(session.user.email).toBe('nopass@test.com');
      expect(session.user.emailVerified).toBe(true);
      await expect(withMail.login.login({ email: 'nopass@test.com', password: '' })).rejects.toBeInstanceOf(
        UnauthorizedError,
      );
    });

    it('stops working after 15 minutes', async () => {
      const mailer = new NoMailer();
      const clock = new FakeClock();
      const withMail = createAuthServices({
        users,
        owners,
        clinics,
        tokens,
        clock,
        rateLimits: new FakeRateLimitsRepository(),
        mailer,
        publicBaseUrl: 'http://app.test',
      });
      await users.create({
        clinicId: clinicA,
        email: 'slow@test.com',
        passwordHash: 'x',
        displayName: 'Dr Slow',
        role: 'vet',
        isActive: true,
      });
      await withMail.login.sendLoginLink({ email: 'slow@test.com' });
      const token = decodeURIComponent(/token=(\S+)/.exec(mailer.sent[0]?.text ?? '')?.[1] ?? '');
      clock.advance(15 * 60 * 1000 + 1);
      await expect(withMail.login.loginWithLink(token)).rejects.toBeInstanceOf(ValidationError);
    });
  });
});
