import { forbidInDemo, type Actor } from '../../common/auth/actor.js';
import type { JwtUser, Role, TokenService } from '../../common/auth/auth.js';
import { DemoSessionEndedError, ForbiddenError, UnauthorizedError } from '../../common/http/errors.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type { OwnersRepo } from '../clients/owners.repository.js';
import type { User } from '../../db/schema/users.js';
import type { AuthResult, DemoSessions, MeView } from './auth.types.js';
import { activeRoleOf, canActAsDemoAdmin, rolesOf, toMeView } from './me-view.js';
import type { UsersRepo } from './users.repository.js';

export type SessionsDeps = {
  users: UsersRepo;
  owners: OwnersRepo;
  clinics: ClinicsRepo;
  tokens: TokenService;
  demoSessions?: DemoSessions | undefined;
};

export type SessionScope = { role?: Role | undefined; demo?: string | undefined };

export class SessionsService {
  constructor(private readonly deps: SessionsDeps) {}

  async refresh(refreshToken: string | undefined): Promise<AuthResult> {
    const claims = this.deps.tokens.verifyRefresh(refreshToken);
    const user = await this.deps.users.findById(claims.sub);
    if (!user || !user.isActive) throw new UnauthorizedError('Account is not active');
    if (user.tokenVersion !== claims.version) throw new UnauthorizedError('This session has ended');
    if (claims.demo !== undefined && !(await this.deps.demoSessions?.isOpen(claims.demo)))
      throw new DemoSessionEndedError();
    return this.issueFor(user, { role: claims.role, demo: claims.demo });
  }

  async issueDemo(userId: string, sessionId: string, asAdmin = false): Promise<AuthResult> {
    const user = await this.activeUser(userId);
    if (asAdmin && !canActAsDemoAdmin(user))
      throw new ForbiddenError('This demo account cannot open the admin console');
    return this.issueFor(user, { role: asAdmin ? 'admin' : undefined, demo: sessionId });
  }

  async switchRole(actor: Actor, role: Role): Promise<AuthResult> {
    forbidInDemo(actor);
    const user = await this.activeUser(actor.sub);
    if (!rolesOf(user).includes(role)) throw new ForbiddenError('This account does not have that role');
    return this.issueFor(user, { role });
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

  async activeUser(userId: string): Promise<User> {
    const user = await this.deps.users.findById(userId);
    if (!user || !user.isActive) throw new UnauthorizedError('Account is not active');
    return user;
  }

  async isSandbox(clinicId: string): Promise<boolean> {
    return (await this.deps.demoSessions?.isSandboxClinic(clinicId)) === true;
  }

  async slugFor(user: User): Promise<string | null> {
    if (user.clinicId === null) return null;
    const clinic = await this.deps.clinics.findById(user.clinicId);
    return clinic?.slug ?? null;
  }

  async issueFor(user: User, scope: SessionScope = {}): Promise<AuthResult> {
    return this.issue(user, await this.slugFor(user), scope);
  }

  async issue(
    user: User,
    clinicSlug: string | null,
    { role: requested, demo }: SessionScope = {},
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

  private async phoneFor(user: User): Promise<string | null> {
    if (user.role !== 'owner' || user.clinicId === null) return null;
    const owner = await this.deps.owners.findByUserId(user.clinicId, user.id);
    return owner?.phone ?? null;
  }
}
