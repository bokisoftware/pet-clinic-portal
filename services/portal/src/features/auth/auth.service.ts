import { DEMO_BLOCKED, forbidInDemo, type Actor } from '../../common/auth/actor.js';
import type { JwtUser, Role, TokenService } from '../../common/auth/auth.js';
import {
  ConflictError,
  DemoSessionEndedError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from '../../common/http/errors.js';
import { hashInviteToken, newInviteToken } from '../../common/auth/invite-token.js';
import { hashPassword, verifyPassword } from '../../common/auth/password.js';
import type { Mailer } from '../../common/mail/mailer.js';
import { assertStrongPassword } from '../../common/auth/password-policy.js';
import { SlidingWindowCounter } from '../../common/limits/sliding-window.js';
import { HOUR_MS, MINUTE_MS, type Clock } from '../../common/time.js';
import { canonicalTimeZone } from '../../common/timezone.js';
import { normalizeEmail } from '../../common/http/validation.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type { OwnersRepo } from '../clients/owners.repository.js';
import type { RateLimitsRepo } from './rate-limits.repository.js';
import type { UsersRepo } from './users.repository.js';
import type { OpeningHours } from '../../db/schema/clinics.js';
import type { User, UserPreferences } from '../../db/schema/users.js';
import type {
  RegisterBody,
  LoginBody,
  SignupBody,
  UpdateProfileBody,
  PreferencesSchema,
  ChangePasswordBody,
  ActivateBody,
  MeResponse,
  AuthResponse,
} from './auth.schema.js';
import type { Static } from '@sinclair/typebox';

export type RegisterInput = Static<typeof RegisterBody>;
export type LoginInput = Static<typeof LoginBody>;
export type SignupInput = Static<typeof SignupBody>;
export type PreferencesPatch = NonNullable<ProfilePatch['preferences']>;
export type ProfilePatch = Static<typeof UpdateProfileBody>;
export type PreferencesView = Static<typeof PreferencesSchema>;
export type PasswordChange = Static<typeof ChangePasswordBody>;
export type ActivationInput = Static<typeof ActivateBody>;

export interface DemoSessions {
  isLive(sessionId: string): Promise<boolean>;
  isOpen(sessionId: string): Promise<boolean>;
  isSandboxClinic(clinicId: string): Promise<boolean>;
}

export type AuthOptions = { demoSessions?: DemoSessions };

export type MeView = Static<typeof MeResponse>;

export type AuthResult = Static<typeof AuthResponse> & { refreshToken: string };

export const MAX_FAILED_LOGINS = 10;
export const FAILED_LOGIN_WINDOW_MS = 15 * MINUTE_MS;
export const MAX_SIGNUPS_PER_WINDOW = 10;
export const SIGNUP_WINDOW_MS = HOUR_MS;
export const RESET_WINDOW_MS = HOUR_MS;
export const RESET_LINK_MS = HOUR_MS;
export const LOGIN_LINK_MS = 15 * MINUTE_MS;
export const MAX_RESET_REQUESTS = 3;
const SLUG_MAX_LENGTH = 48;
const MAX_SLUG_ATTEMPTS = 50;
const WEEKDAY = { open: '09:00', close: '17:00' };
export const DEFAULT_OPENING_HOURS: OpeningHours = {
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

export function rolesOf(user: Pick<User, 'role' | 'isAdmin'>): Role[] {
  return user.role === 'vet' && user.isAdmin ? ['vet', 'admin'] : [user.role];
}

export type AuthDeps = {
  users: UsersRepo;
  owners: OwnersRepo;
  clinics: ClinicsRepo;
  tokens: TokenService;
  clock: Clock;
  rateLimits: RateLimitsRepo;
  options?: AuthOptions;
  mailer?: Mailer;
  publicBaseUrl?: string;
};

export class AuthService {
  private readonly options: AuthOptions;
  private readonly failedLogins: SlidingWindowCounter;
  private readonly signupsByIp: SlidingWindowCounter;
  private readonly resetRequests: SlidingWindowCounter;

  constructor(private readonly deps: AuthDeps) {
    this.options = deps.options ?? {};
    this.failedLogins = new SlidingWindowCounter(
      'failed-login',
      FAILED_LOGIN_WINDOW_MS,
      deps.rateLimits,
      deps.clock,
    );
    this.signupsByIp = new SlidingWindowCounter('signup-ip', SIGNUP_WINDOW_MS, deps.rateLimits, deps.clock);
    this.resetRequests = new SlidingWindowCounter(
      'password-reset',
      RESET_WINDOW_MS,
      deps.rateLimits,
      deps.clock,
    );
  }

  async register(input: RegisterInput & { password: string }): Promise<AuthResult>;
  async register(input: RegisterInput): Promise<AuthResult | null>;
  async register(input: RegisterInput): Promise<AuthResult | null> {
    const clinic = await this.deps.clinics.findBySlug(input.clinicSlug);
    if (!clinic || !clinic.isActive || (await this.isSandbox(clinic.id))) {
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
    const passwordHash = await this.newPasswordHash(input.password, [email, input.displayName]);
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
      await this.emailLoginLink(user);
      return null;
    }
    await this.sendVerification(user);
    return this.issue(user, clinic.slug);
  }

  async sendVerification(user: User): Promise<void> {
    if (user.emailVerifiedAt) return;
    const token = newInviteToken();
    await this.deps.users.updateById(user.id, { verifyTokenHash: hashInviteToken(token) });
    const link = `${this.deps.publicBaseUrl ?? ''}/verify?token=${encodeURIComponent(token)}`;
    await this.deps.mailer
      ?.send({
        to: user.email,
        subject: 'Confirm your email for Pet Portal',
        text: `Open this link to confirm your email address:\n\n${link}`,
      })
      .catch(() => undefined);
  }

  async resendVerification(userId: string): Promise<void> {
    await this.sendVerification(await this.activeUser(userId));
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
    const passwordHash = await this.newPasswordHash(input.password, [name, input.email, input.displayName]);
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
      await this.emailLoginLink(manager);
      return null;
    }
    return this.issue(manager, clinic.slug);
  }

  private async newPasswordHash(password: string | undefined, related: string[]): Promise<string> {
    if (password === undefined) return hashPassword(newInviteToken());
    assertStrongPassword(password, 'password', related);
    return hashPassword(password);
  }

  async forgotPassword(input: { email: string; clinicSlug?: string | undefined }): Promise<void> {
    const email = normalizeEmail(input.email);
    const key = `${input.clinicSlug ?? ''}:${email}`;
    if ((await this.resetRequests.count(key)) >= MAX_RESET_REQUESTS) return;
    await this.resetRequests.add(key);
    const user = await this.accountFor(email, input.clinicSlug);
    if (!user) return;
    const token = newInviteToken();
    await this.deps.users.updateById(user.id, {
      inviteTokenHash: hashInviteToken(token),
      inviteExpiresAt: new Date(this.deps.clock.now().getTime() + RESET_LINK_MS),
    });
    const link = `${this.deps.publicBaseUrl ?? ''}/reset?token=${encodeURIComponent(token)}`;
    await this.deps.mailer
      ?.send({
        to: user.email,
        subject: 'Set a new Pet Portal password',
        text: `Open this link within an hour to set a new password:\n\n${link}\n\nIf you did not ask for it, ignore this email.`,
      })
      .catch(() => undefined);
  }

  async sendLoginLink(input: { email: string; clinicSlug?: string | undefined }): Promise<void> {
    const email = normalizeEmail(input.email);
    const key = `link:${input.clinicSlug ?? ''}:${email}`;
    if ((await this.resetRequests.count(key)) >= MAX_RESET_REQUESTS) return;
    await this.resetRequests.add(key);
    const user = await this.accountFor(email, input.clinicSlug);
    if (user) await this.emailLoginLink(user);
  }

  private async emailLoginLink(user: User): Promise<void> {
    const token = newInviteToken();
    await this.deps.users.updateById(user.id, {
      loginTokenHash: hashInviteToken(token),
      loginExpiresAt: new Date(this.deps.clock.now().getTime() + LOGIN_LINK_MS),
    });
    const link = `${this.deps.publicBaseUrl ?? ''}/login-link?token=${encodeURIComponent(token)}`;
    await this.deps.mailer
      ?.send({
        to: user.email,
        subject: 'Your Pet Portal login link',
        text: `Open this link within 15 minutes to log in. It works once:\n\n${link}\n\nIf you did not ask for it, ignore this email.`,
      })
      .catch(() => undefined);
  }

  async loginWithLink(token: string): Promise<AuthResult> {
    const user = await this.deps.users.findByLoginTokenHash(hashInviteToken(token));
    const expiresAt = user?.loginExpiresAt?.getTime() ?? 0;
    if (!user || !user.isActive || expiresAt <= this.deps.clock.now().getTime())
      throw new ValidationError('This login link is no longer valid; ask for a new one', [
        { path: 'token', message: 'Invalid or expired' },
      ]);
    const updated = await this.deps.users.updateById(user.id, {
      loginTokenHash: null,
      loginExpiresAt: null,
      emailVerifiedAt: user.emailVerifiedAt ?? this.deps.clock.now(),
    });
    if (!updated) throw new NotFoundError('Account not found');
    return this.issue(updated, await this.slugFor(updated));
  }

  private async accountFor(email: string, clinicSlug: string | undefined): Promise<User | undefined> {
    const clinic = clinicSlug === undefined ? null : await this.deps.clinics.findBySlug(clinicSlug);
    const user = clinic
      ? await this.deps.users.findOwnerByEmail(clinic.id, email)
      : ((await this.deps.users.findAdminByEmail(email)) ?? (await this.deps.users.findVetByEmail(email)));
    if (!user || !user.isActive) return undefined;
    if (user.clinicId !== null && (await this.isSandbox(user.clinicId))) return undefined;
    return user;
  }

  async loginVerified(email: string, clinicSlug: string | undefined): Promise<AuthResult | null> {
    const user = await this.accountFor(normalizeEmail(email), clinicSlug);
    if (!user) return null;
    const known =
      user.emailVerifiedAt === null
        ? await this.deps.users.updateById(user.id, { emailVerifiedAt: this.deps.clock.now() })
        : user;
    return this.issue(known ?? user, await this.slugFor(user));
  }

  async activate(input: ActivationInput): Promise<AuthResult> {
    const user = await this.deps.users.findByInviteTokenHash(hashInviteToken(input.token));
    const expiresAt = user?.inviteExpiresAt?.getTime() ?? 0;
    if (
      !user ||
      !user.isActive ||
      expiresAt <= this.deps.clock.now().getTime() ||
      (user.clinicId !== null && (await this.isSandbox(user.clinicId)))
    )
      throw new ValidationError('This invite link is no longer valid; ask the clinic for a new one', [
        { path: 'token', message: 'Invalid or expired' },
      ]);
    assertStrongPassword(input.password, 'password', [user.email, user.displayName]);
    const updated = await this.deps.users.updateById(user.id, {
      passwordHash: await hashPassword(input.password),
      inviteTokenHash: null,
      inviteExpiresAt: null,
      tokenVersion: user.tokenVersion + 1,
    });
    if (!updated) throw new NotFoundError('Account not found');
    return this.issue(updated, await this.slugFor(updated));
  }

  async updateProfile(
    userId: string,
    patch: ProfilePatch,
    activeRole?: Role,
    demo?: string,
  ): Promise<MeView> {
    const user = await this.activeUser(userId);
    const ownerClinicId = user.role === 'owner' ? user.clinicId : null;
    if (patch.phone !== undefined && ownerClinicId === null)
      throw new ValidationError('Invalid profile', [
        { path: 'phone', message: 'Only pet owners have a phone' },
      ]);
    const changes: { displayName?: string; preferences?: UserPreferences } = {};
    if (patch.displayName !== undefined) changes.displayName = patch.displayName.trim();
    if (patch.preferences !== undefined)
      changes.preferences = mergePreferences(user.preferences, patch.preferences);
    const updated =
      Object.keys(changes).length === 0 ? user : await this.deps.users.updateById(user.id, changes);
    if (!updated) throw new NotFoundError('Account not found');
    if (patch.phone !== undefined && ownerClinicId !== null)
      await this.deps.owners.updatePhone(ownerClinicId, user.id, patch.phone.trim());
    return this.me(updated.id, activeRole, demo);
  }

  async changeEmail(
    userId: string,
    change: { email: string; currentPassword: string },
    activeRole?: Role,
    demo?: string,
  ): Promise<MeView> {
    if (demo !== undefined) throw new ForbiddenError(DEMO_BLOCKED);
    const user = await this.activeUser(userId);
    if (!(await verifyPassword(change.currentPassword, user.passwordHash)))
      throw new ValidationError('Invalid password', [{ path: 'currentPassword', message: 'Incorrect' }]);
    const email = normalizeEmail(change.email);
    const taken =
      (await this.deps.users.findAdminByEmail(email)) ??
      (await this.deps.users.findVetByEmail(email)) ??
      (user.clinicId ? await this.deps.users.findStaffOrOwnerByEmail(user.clinicId, email) : undefined);
    if (taken && taken.id !== user.id)
      throw new ConflictError('An account with this email already exists', [
        { path: 'email', message: 'Already in use' },
      ]);
    const updated = await this.deps.users.updateById(user.id, { email });
    if (!updated) throw new NotFoundError('Account not found');
    return this.me(updated.id, activeRole, demo);
  }

  async changePassword(
    userId: string,
    change: PasswordChange,
    activeRole?: Role,
    demo?: string,
  ): Promise<AuthResult> {
    if (demo !== undefined) throw new ForbiddenError(DEMO_BLOCKED);
    const user = await this.activeUser(userId);
    if (!(await verifyPassword(change.currentPassword, user.passwordHash)))
      throw new ValidationError('Invalid password', [{ path: 'currentPassword', message: 'Incorrect' }]);
    if (change.currentPassword === change.newPassword)
      throw new ValidationError('Invalid password', [
        { path: 'newPassword', message: 'Must differ from the current password' },
      ]);
    assertStrongPassword(change.newPassword, 'newPassword', [user.email, user.displayName]);
    const updated = await this.deps.users.updateById(user.id, {
      passwordHash: await hashPassword(change.newPassword),
      tokenVersion: user.tokenVersion + 1,
    });
    if (!updated) throw new NotFoundError('Account not found');
    return this.issue(updated, await this.slugFor(updated), activeRole);
  }

  private async activeUser(userId: string): Promise<User> {
    const user = await this.deps.users.findById(userId);
    if (!user || !user.isActive) throw new UnauthorizedError('Account is not active');
    return user;
  }

  private async freeSlug(base: string): Promise<string> {
    for (let attempt = 1; attempt <= MAX_SLUG_ATTEMPTS; attempt++) {
      const candidate = attempt === 1 ? base : `${base}-${attempt}`;
      if (!(await this.deps.clinics.findBySlug(candidate))) return candidate;
    }
    throw new ConflictError('Could not find a free portal address for this clinic name');
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    let user: User | undefined;
    let clinicSlug: string | null = null;
    if (input.clinicSlug !== undefined) {
      const clinic = await this.deps.clinics.findBySlug(input.clinicSlug);
      if (clinic) {
        user = await this.deps.users.findOwnerByEmail(clinic.id, email);
        clinicSlug = clinic.slug;
      }
    } else {
      user = (await this.deps.users.findAdminByEmail(email)) ?? (await this.deps.users.findVetByEmail(email));
      if (user) clinicSlug = await this.slugFor(user);
    }
    const throttleKey = `${input.clinicSlug ?? ''}:${email}`;
    if ((await this.failedLogins.count(throttleKey)) >= MAX_FAILED_LOGINS)
      throw new RateLimitError(
        `Too many failed attempts. Try again in ${FAILED_LOGIN_WINDOW_MS / MINUTE_MS} minutes.`,
      );
    await this.failedLogins.add(throttleKey);
    const ok = await verifyPassword(input.password, user?.passwordHash);
    if (!user || !user.isActive || !ok) throw new UnauthorizedError('Invalid credentials');
    await this.failedLogins.reset(throttleKey);
    if (input.as && !rolesOf(user).includes(input.as))
      throw new ForbiddenError(
        input.as === 'admin' ? 'This account has no admin access' : 'This account is not clinic staff',
      );
    return this.issue(user, clinicSlug, input.as);
  }

  async refresh(refreshToken: string | undefined): Promise<AuthResult> {
    const claims = this.deps.tokens.verifyRefresh(refreshToken);
    const user = await this.deps.users.findById(claims.sub);
    if (!user || !user.isActive) throw new UnauthorizedError('Account is not active');
    if (user.tokenVersion !== claims.version) throw new UnauthorizedError('This session has ended');
    if (claims.demo !== undefined && !(await this.options.demoSessions?.isOpen(claims.demo)))
      throw new DemoSessionEndedError();
    return this.issue(user, await this.slugFor(user), claims.role, claims.demo);
  }

  async issueDemo(userId: string, sessionId: string, asAdmin = false): Promise<AuthResult> {
    const user = await this.activeUser(userId);
    if (asAdmin && !canActAsDemoAdmin(user))
      throw new ForbiddenError('This demo account cannot open the admin console');
    return this.issue(user, await this.slugFor(user), asAdmin ? 'admin' : undefined, sessionId);
  }

  async switchRole(actor: Actor, role: Role): Promise<AuthResult> {
    forbidInDemo(actor);
    const user = await this.activeUser(actor.sub);
    if (!rolesOf(user).includes(role)) throw new ForbiddenError('This account does not have that role');
    return this.issue(user, await this.slugFor(user), role);
  }

  async me(userId: string, activeRole?: Role, demo?: string): Promise<MeView> {
    const user = await this.activeUser(userId);
    return toMeView(user, {
      role: activeRoleOf(user, activeRole, demo),
      clinicSlug: await this.slugFor(user),
      phone: await this.phoneFor(user),
      demo: demo !== undefined,
    });
  }

  private async phoneFor(user: User): Promise<string | null> {
    if (user.role !== 'owner' || user.clinicId === null) return null;
    const owner = await this.deps.owners.findByUserId(user.clinicId, user.id);
    return owner?.phone ?? null;
  }

  private async isSandbox(clinicId: string): Promise<boolean> {
    return (await this.options.demoSessions?.isSandboxClinic(clinicId)) === true;
  }

  private async slugFor(user: User): Promise<string | null> {
    if (user.clinicId === null) return null;
    const clinic = await this.deps.clinics.findById(user.clinicId);
    return clinic?.slug ?? null;
  }

  private async issue(
    user: User,
    clinicSlug: string | null,
    requested?: Role,
    demo?: string,
  ): Promise<AuthResult> {
    if (demo === undefined && user.clinicId !== null && (await this.isSandbox(user.clinicId)))
      throw new UnauthorizedError('This account only works inside the demo');
    const role = activeRoleOf(user, requested, demo);
    const base: JwtUser =
      user.clinicId === null || (role === 'admin' && demo === undefined)
        ? { sub: user.id, role, ver: user.tokenVersion }
        : { sub: user.id, role, clinicId: user.clinicId, ver: user.tokenVersion };
    const scoped: JwtUser = role === 'vet' && user.isManager ? { ...base, mgr: true } : base;
    const claims: JwtUser = demo === undefined ? scoped : { ...scoped, demo };
    return {
      accessToken: this.deps.tokens.signAccess(claims),
      refreshToken: this.deps.tokens.signRefresh(
        user.id,
        user.tokenVersion,
        role === user.role ? undefined : role,
        demo,
      ),
      user: toMeView(user, { role, clinicSlug, phone: await this.phoneFor(user), demo: demo !== undefined }),
    };
  }
}

function mergePreferences(current: UserPreferences, patch: PreferencesPatch): UserPreferences {
  const next: UserPreferences = { ...current };
  if (patch.timeZone !== undefined) {
    if (patch.timeZone === null) delete next.timeZone;
    else {
      const zone = canonicalTimeZone(patch.timeZone);
      if (zone === null)
        throw new ValidationError('Invalid profile', [
          { path: 'preferences.timeZone', message: 'Not an IANA time zone' },
        ]);
      next.timeZone = zone;
    }
  }
  if (patch.dateOrder !== undefined) {
    if (patch.dateOrder === null) delete next.dateOrder;
    else next.dateOrder = patch.dateOrder;
  }
  if (patch.hourCycle !== undefined) {
    if (patch.hourCycle === null) delete next.hourCycle;
    else next.hourCycle = patch.hourCycle;
  }
  return next;
}

function canActAsDemoAdmin(user: User): boolean {
  return user.role === 'vet' && user.isManager && user.clinicId !== null;
}

function activeRoleOf(user: User, requested: Role | undefined, demo?: string): Role {
  if (requested === 'admin' && demo !== undefined) return canActAsDemoAdmin(user) ? 'admin' : user.role;
  return requested && rolesOf(user).includes(requested) ? requested : user.role;
}

type MeContext = { role: Role; clinicSlug: string | null; phone: string | null; demo: boolean };

function toMeView(user: User, { role, clinicSlug, phone, demo }: MeContext): MeView {
  return {
    id: user.id,
    email: user.email,
    role,
    roles: demo ? [role] : rolesOf(user),
    displayName: user.displayName,
    clinicId: user.clinicId,
    clinicSlug,
    isManager: user.isManager,
    phone,
    preferences: {
      timeZone: user.preferences.timeZone ?? null,
      dateOrder: user.preferences.dateOrder ?? null,
      hourCycle: user.preferences.hourCycle ?? null,
    },
    demo,
    emailVerified: demo || user.emailVerifiedAt !== null,
  };
}
