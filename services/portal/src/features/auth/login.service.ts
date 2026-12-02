import type { Role } from '../../common/auth/auth.js';
import {
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from '../../common/http/errors.js';
import { hashInviteToken, newInviteToken } from '../../common/auth/invite-token.js';
import { hashPassword, verifyPassword } from '../../common/auth/password.js';
import { assertStrongPassword } from '../../common/auth/password-policy.js';
import { SlidingWindowCounter } from '../../common/limits/sliding-window.js';
import { HOUR_MS, MINUTE_MS, type Clock } from '../../common/time.js';
import { normalizeEmail } from '../../common/http/validation.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type { User } from '../../db/schema/users.js';
import type { AccountMail } from './account-mail.js';
import type { AccountLookup, ActivationInput, AuthResult, LoginInput } from './auth.types.js';
import { rolesOf } from './me-view.js';
import type { RateLimitsRepo } from './rate-limits.repository.js';
import type { SessionsService } from './sessions.service.js';
import type { UsersRepo } from './users.repository.js';

export const MAX_FAILED_LOGINS = 10;
export const FAILED_LOGIN_WINDOW_MS = 15 * MINUTE_MS;
const RESET_WINDOW_MS = HOUR_MS;
const RESET_LINK_MS = HOUR_MS;
const LOGIN_LINK_MS = 15 * MINUTE_MS;
const MAX_RESET_REQUESTS = 3;

export type LoginDeps = {
  users: UsersRepo;
  clinics: ClinicsRepo;
  clock: Clock;
  rateLimits: RateLimitsRepo;
  sessions: SessionsService;
  mail: AccountMail;
};

type Found = { user: User | undefined; clinicSlug: string | null };

export class LoginService {
  private readonly failedLogins: SlidingWindowCounter;
  private readonly linkRequests: SlidingWindowCounter;

  constructor(private readonly deps: LoginDeps) {
    this.failedLogins = new SlidingWindowCounter(
      'failed-login',
      FAILED_LOGIN_WINDOW_MS,
      deps.rateLimits,
      deps.clock,
    );
    this.linkRequests = new SlidingWindowCounter(
      'password-reset',
      RESET_WINDOW_MS,
      deps.rateLimits,
      deps.clock,
    );
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    const { user, clinicSlug } = await this.find(email, input.clinicSlug);
    const throttleKey = `${input.clinicSlug ?? ''}:${email}`;
    if ((await this.failedLogins.count(throttleKey)) >= MAX_FAILED_LOGINS)
      throw new RateLimitError(
        `Too many failed attempts. Try again in ${FAILED_LOGIN_WINDOW_MS / MINUTE_MS} minutes.`,
      );
    await this.failedLogins.add(throttleKey);
    const ok = await verifyPassword(input.password, user?.passwordHash);
    if (!user || !user.isActive || !ok) throw new UnauthorizedError('Invalid credentials');
    await this.failedLogins.reset(throttleKey);
    this.assertHasRole(user, input.as);
    return this.deps.sessions.issue(user, clinicSlug, { role: input.as });
  }

  async forgotPassword(input: AccountLookup): Promise<void> {
    const user = await this.throttledAccount(input, '');
    if (!user) return;
    const token = newInviteToken();
    await this.deps.users.updateById(user.id, {
      inviteTokenHash: hashInviteToken(token),
      inviteExpiresAt: new Date(this.deps.clock.now().getTime() + RESET_LINK_MS),
    });
    await this.deps.mail.passwordReset(user.email, token);
  }

  async sendLoginLink(input: AccountLookup): Promise<void> {
    const user = await this.throttledAccount(input, 'link:');
    if (user) await this.emailLoginLink(user);
  }

  async emailLoginLink(user: User): Promise<void> {
    const token = newInviteToken();
    await this.deps.users.updateById(user.id, {
      loginTokenHash: hashInviteToken(token),
      loginExpiresAt: new Date(this.deps.clock.now().getTime() + LOGIN_LINK_MS),
    });
    await this.deps.mail.loginLink(user.email, token);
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
    return this.deps.sessions.issueFor(updated);
  }

  async loginVerified(email: string, clinicSlug: string | undefined): Promise<AuthResult | null> {
    const user = await this.accountFor(normalizeEmail(email), clinicSlug);
    if (!user) return null;
    const known =
      user.emailVerifiedAt === null
        ? await this.deps.users.updateById(user.id, { emailVerifiedAt: this.deps.clock.now() })
        : user;
    return this.deps.sessions.issueFor(known ?? user);
  }

  async activate(input: ActivationInput): Promise<AuthResult> {
    const user = await this.deps.users.findByInviteTokenHash(hashInviteToken(input.token));
    const expiresAt = user?.inviteExpiresAt?.getTime() ?? 0;
    if (
      !user ||
      !user.isActive ||
      expiresAt <= this.deps.clock.now().getTime() ||
      (user.clinicId !== null && (await this.deps.sessions.isSandbox(user.clinicId)))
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
    return this.deps.sessions.issueFor(updated);
  }

  private assertHasRole(user: User, wanted: Role | undefined): void {
    if (wanted && !rolesOf(user).includes(wanted))
      throw new ForbiddenError(
        wanted === 'admin' ? 'This account has no admin access' : 'This account is not clinic staff',
      );
  }

  private async find(email: string, clinicSlug: string | undefined): Promise<Found> {
    if (clinicSlug !== undefined) {
      const clinic = await this.deps.clinics.findBySlug(clinicSlug);
      if (!clinic) return { user: undefined, clinicSlug: null };
      return { user: await this.deps.users.findOwnerByEmail(clinic.id, email), clinicSlug: clinic.slug };
    }
    const user =
      (await this.deps.users.findAdminByEmail(email)) ?? (await this.deps.users.findVetByEmail(email));
    return { user, clinicSlug: user ? await this.deps.sessions.slugFor(user) : null };
  }

  private async throttledAccount(input: AccountLookup, keyPrefix: string): Promise<User | undefined> {
    const email = normalizeEmail(input.email);
    const key = `${keyPrefix}${input.clinicSlug ?? ''}:${email}`;
    if ((await this.linkRequests.count(key)) >= MAX_RESET_REQUESTS) return undefined;
    await this.linkRequests.add(key);
    return this.accountFor(email, input.clinicSlug);
  }

  private async accountFor(email: string, clinicSlug: string | undefined): Promise<User | undefined> {
    const clinic = clinicSlug === undefined ? null : await this.deps.clinics.findBySlug(clinicSlug);
    const user = clinic
      ? await this.deps.users.findOwnerByEmail(clinic.id, email)
      : ((await this.deps.users.findAdminByEmail(email)) ?? (await this.deps.users.findVetByEmail(email)));
    if (!user || !user.isActive) return undefined;
    if (user.clinicId !== null && (await this.deps.sessions.isSandbox(user.clinicId))) return undefined;
    return user;
  }
}
