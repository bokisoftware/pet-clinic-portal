import { ConflictError, RateLimitError, ValidationError } from '../../common/http/errors.js';
import { hashInviteToken, newInviteToken } from '../../common/auth/invite-token.js';
import { hashPassword } from '../../common/auth/password.js';
import { assertStrongPassword } from '../../common/auth/password-policy.js';
import { SlidingWindowCounter } from '../../common/limits/sliding-window.js';
import { HOUR_MS, type Clock } from '../../common/time.js';
import { canonicalTimeZone } from '../../common/timezone.js';
import { normalizeEmail } from '../../common/http/validation.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type { OwnersRepo } from '../clients/owners.repository.js';
import type { OpeningHours } from '../../db/schema/clinics.js';
import type { User } from '../../db/schema/users.js';
import type { AccountMail } from './account-mail.js';
import type { AuthResult, RegisterInput, SignupInput } from './auth.types.js';
import type { LoginService } from './login.service.js';
import type { RateLimitsRepo } from './rate-limits.repository.js';
import type { SessionsService } from './sessions.service.js';
import type { UsersRepo } from './users.repository.js';

export const MAX_SIGNUPS_PER_WINDOW = 10;
export const SIGNUP_WINDOW_MS = HOUR_MS;
const SLUG_MAX_LENGTH = 48;
const MAX_SLUG_ATTEMPTS = 50;
const WEEKDAY = { open: '09:00', close: '17:00' };
const DEFAULT_OPENING_HOURS: OpeningHours = {
  mon: WEEKDAY,
  tue: WEEKDAY,
  wed: WEEKDAY,
  thu: WEEKDAY,
  fri: WEEKDAY,
  sat: null,
  sun: null,
};

export function slugFromName(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, '');
  return slug || 'clinic';
}

export type RegistrationDeps = {
  users: UsersRepo;
  owners: OwnersRepo;
  clinics: ClinicsRepo;
  clock: Clock;
  rateLimits: RateLimitsRepo;
  sessions: SessionsService;
  login: LoginService;
  mail: AccountMail;
};

export class RegistrationService {
  private readonly signupsByIp: SlidingWindowCounter;

  constructor(private readonly deps: RegistrationDeps) {
    this.signupsByIp = new SlidingWindowCounter('signup-ip', SIGNUP_WINDOW_MS, deps.rateLimits, deps.clock);
  }

  async register(input: RegisterInput & { password: string }): Promise<AuthResult>;
  async register(input: RegisterInput): Promise<AuthResult | null>;
  async register(input: RegisterInput): Promise<AuthResult | null> {
    const clinic = await this.deps.clinics.findBySlug(input.clinicSlug);
    if (!clinic || !clinic.isActive || (await this.deps.sessions.isSandbox(clinic.id))) {
      throw new ValidationError('Unknown clinic', [
        { path: 'clinicSlug', message: 'No active clinic with this slug' },
      ]);
    }
    const email = normalizeEmail(input.email);
    const existing = await this.deps.users.findStaffOrOwnerByEmail(clinic.id, email);
    if (existing) {
      throw new ConflictError(
        existing.passwordHash === null
          ? 'The clinic already has you as a client; ask them for an invite link'
          : 'An account with this email already exists at this clinic',
        [{ path: 'email', message: 'Already registered at this clinic' }],
      );
    }
    const passwordHash = await newPasswordHash(input.password, [email, input.displayName]);
    const { user } = await this.deps.owners.createWithUser(
      {
        clinicId: clinic.id,
        email,
        passwordHash,
        role: 'owner',
        displayName: input.displayName.trim(),
        specialties: null,
        isActive: true,
        emailVerifiedAt: null,
      },
      { phone: input.phone.trim() },
    );
    if (input.password === undefined) {
      await this.deps.login.emailLoginLink(user);
      return null;
    }
    await this.sendVerification(user);
    return this.deps.sessions.issue(user, clinic.slug);
  }

  async signupClinic(input: SignupInput & { password: string }, ip?: string): Promise<AuthResult>;
  async signupClinic(input: SignupInput, ip?: string): Promise<AuthResult | null>;
  async signupClinic(input: SignupInput, ip = 'unknown'): Promise<AuthResult | null> {
    await this.throttleSignup(ip);
    const timezone = canonicalTimeZone(input.timezone);
    if (timezone === null)
      throw new ValidationError('Invalid sign-up', [{ path: 'timezone', message: 'Not an IANA time zone' }]);
    const email = normalizeEmail(input.email);
    if ((await this.deps.users.findVetByEmail(email)) || (await this.deps.users.findAdminByEmail(email)))
      throw new ConflictError('An account with this email already exists', [
        { path: 'email', message: 'Already in use' },
      ]);
    const name = input.clinicName.trim();
    if (await this.deps.clinics.findByName(name))
      throw new ConflictError('A clinic with this name already exists', [
        { path: 'clinicName', message: 'Already taken' },
      ]);
    const passwordHash = await newPasswordHash(input.password, [name, input.email, input.displayName]);
    const slug = await this.freeSlug(slugFromName(name));
    const { clinic, manager } = await this.deps.clinics.createWithManager(
      {
        slug,
        name,
        address: input.address.trim(),
        timezone,
        openingHours: DEFAULT_OPENING_HOURS,
        isActive: true,
      },
      {
        email,
        passwordHash,
        role: 'vet',
        displayName: input.displayName.trim(),
        specialties: ['general'],
        isManager: true,
        isActive: true,
      },
    );
    if (input.password === undefined) {
      await this.deps.login.emailLoginLink(manager);
      return null;
    }
    return this.deps.sessions.issue(manager, clinic.slug);
  }

  async sendVerification(user: User): Promise<void> {
    if (user.emailVerifiedAt) return;
    const token = newInviteToken();
    await this.deps.users.updateById(user.id, { verifyTokenHash: hashInviteToken(token) });
    await this.deps.mail.verification(user.email, token);
  }

  async resendVerification(userId: string): Promise<void> {
    await this.sendVerification(await this.deps.sessions.activeUser(userId));
  }

  async verifyEmail(token: string): Promise<void> {
    const user = await this.deps.users.findByVerifyTokenHash(hashInviteToken(token));
    if (!user)
      throw new ValidationError('This link is no longer valid', [{ path: 'token', message: 'Invalid' }]);
    await this.deps.users.updateById(user.id, {
      emailVerifiedAt: this.deps.clock.now(),
      verifyTokenHash: null,
    });
  }

  private async throttleSignup(ip: string): Promise<void> {
    if ((await this.signupsByIp.count(ip)) >= MAX_SIGNUPS_PER_WINDOW)
      throw new RateLimitError('Too many sign-ups from this address. Try again later.');
    await this.signupsByIp.add(ip);
  }

  private async freeSlug(base: string): Promise<string> {
    for (let attempt = 1; attempt <= MAX_SLUG_ATTEMPTS; attempt++) {
      const candidate = attempt === 1 ? base : `${base}-${attempt}`;
      if (!(await this.deps.clinics.findBySlug(candidate))) return candidate;
    }
    throw new ConflictError('Could not find a free portal address for this clinic name');
  }
}

async function newPasswordHash(password: string | undefined, related: string[]): Promise<string> {
  if (password === undefined) return hashPassword(newInviteToken());
  assertStrongPassword(password, 'password', related);
  return hashPassword(password);
}
