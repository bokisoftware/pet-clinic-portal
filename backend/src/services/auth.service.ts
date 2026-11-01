import bcrypt from 'bcryptjs'
import type { JwtUser, Role, TokenService } from '../common/auth.js'
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from '../common/errors.js'
import type { OpeningHours } from '../domain/schema/clinics.js'
import { canonicalTimeZone } from '../common/timezone.js'
import type { Clock } from '../common/time.js'
import type { ClinicsRepo } from '../domain/repositories/clinics.repository.js'
import type { OwnersRepo } from '../domain/repositories/owners.repository.js'
import type { UsersRepo } from '../domain/repositories/users.repository.js'
import type { DateOrder, HourCycle, User, UserPreferences } from '../domain/schema/users.js'
import { hashInviteToken } from '../common/invite-token.js'

export type RegisterInput = {
  clinicSlug: string
  email: string
  password: string
  displayName: string
  phone: string
}
export type LoginInput = { clinicSlug?: string; email: string; password: string; as?: 'vet' | 'admin' }
export type SignupInput = {
  clinicName: string
  address: string
  timezone: string
  displayName: string
  email: string
  password: string
}
export type PreferencesPatch = {
  timeZone?: string | null
  dateOrder?: DateOrder | null
  hourCycle?: HourCycle | null
}
export type ProfilePatch = { displayName?: string; phone?: string; preferences?: PreferencesPatch }
export type PreferencesView = {
  timeZone: string | null
  dateOrder: DateOrder | null
  hourCycle: HourCycle | null
}
export type PasswordChange = { currentPassword: string; newPassword: string }
export type ActivationInput = { token: string; password: string }

export interface DemoSessions {
  isLive(sessionId: string): Promise<boolean>
}

export type AuthOptions = { demoMode: boolean; demoSessions?: DemoSessions }

export const DEMO_SIGNUP_OFF =
  'Sign-up is off in the public demo. Use "Try the demo" to get your own sandbox clinic.'
const DEMO_LOGIN_OFF =
  'Password login is off in the public demo. Use "Try the demo" to get your own sandbox clinic.'

export type MeView = {
  id: string
  email: string
  role: User['role']
  roles: Role[]
  displayName: string
  clinicId: string | null
  clinicSlug: string | null
  isManager: boolean
  phone: string | null
  preferences: PreferencesView
  demo: boolean
}

export type AuthResult = { accessToken: string; refreshToken: string; user: MeView }

const BCRYPT_ROUNDS = 10
const UNKNOWN_USER_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS)
export const MAX_FAILED_LOGINS = 10
export const FAILED_LOGIN_WINDOW_MS = 15 * 60 * 1000
const MAX_TRACKED_LOGINS = 10_000
export const MAX_SIGNUPS_PER_WINDOW = 10
export const SIGNUP_WINDOW_MS = 60 * 60 * 1000
const MAX_SLUG_ATTEMPTS = 50
const WEEKDAY = { open: '09:00', close: '17:00' }
export const DEFAULT_OPENING_HOURS: OpeningHours = {
  mon: WEEKDAY,
  tue: WEEKDAY,
  wed: WEEKDAY,
  thu: WEEKDAY,
  fri: WEEKDAY,
  sat: null,
  sun: null,
}

export function slugFromName(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '')
  return slug || 'clinic'
}

export function rolesOf(user: Pick<User, 'role' | 'isAdmin'>): Role[] {
  return user.role === 'vet' && user.isAdmin ? ['vet', 'admin'] : [user.role]
}

export class AuthService {
  constructor(
    private readonly users: UsersRepo,
    private readonly owners: OwnersRepo,
    private readonly clinics: ClinicsRepo,
    private readonly tokens: TokenService,
    private readonly clock: Clock,
    private readonly options: AuthOptions = { demoMode: false },
  ) {}

  private refuseInDemo(): void {
    if (this.options.demoMode) throw new ForbiddenError(DEMO_SIGNUP_OFF)
  }

  private readonly failedLogins = new Map<string, number[]>()

  private recentFailures(key: string): number[] {
    const since = this.clock.now().getTime() - FAILED_LOGIN_WINDOW_MS
    if (this.failedLogins.size > MAX_TRACKED_LOGINS)
      for (const [tracked, times] of this.failedLogins)
        if (times.every((at) => at <= since)) this.failedLogins.delete(tracked)
    const recent = (this.failedLogins.get(key) ?? []).filter((at) => at > since)
    if (recent.length === 0) this.failedLogins.delete(key)
    else this.failedLogins.set(key, recent)
    return recent
  }

  async register(input: RegisterInput): Promise<AuthResult> {
    this.refuseInDemo()
    const clinic = await this.clinics.findBySlug(input.clinicSlug)
    if (!clinic || !clinic.isActive) {
      throw new ValidationError('Unknown clinic', [
        { path: 'clinicSlug', message: 'No active clinic with this slug' },
      ])
    }
    const email = normalizeEmail(input.email)
    const existing = await this.users.findStaffOrOwnerByEmail(clinic.id, email)
    if (existing) {
      throw new ConflictError(
        existing.passwordHash === null
          ? 'The clinic already has you as a client; ask them for an invite link'
          : 'An account with this email already exists at this clinic',
        [{ path: 'email', message: 'Already registered at this clinic' }],
      )
    }
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS)
    const { user } = await this.owners.createWithUser(
      {
        clinicId: clinic.id,
        email,
        passwordHash,
        role: 'owner',
        displayName: input.displayName.trim(),
        specialties: null,
        isActive: true,
      },
      { phone: input.phone.trim() },
    )
    return this.issue(user, clinic.slug)
  }

  private readonly signupsByIp = new Map<string, number[]>()

  private throttleSignup(ip: string): void {
    const since = this.clock.now().getTime() - SIGNUP_WINDOW_MS
    if (this.signupsByIp.size > MAX_TRACKED_LOGINS)
      for (const [tracked, times] of this.signupsByIp)
        if (times.every((at) => at <= since)) this.signupsByIp.delete(tracked)
    const recent = (this.signupsByIp.get(ip) ?? []).filter((at) => at > since)
    if (recent.length >= MAX_SIGNUPS_PER_WINDOW)
      throw new RateLimitError('Too many sign-ups from this address. Try again later.')
    this.signupsByIp.set(ip, [...recent, this.clock.now().getTime()])
  }

  async signupClinic(input: SignupInput, ip = 'unknown'): Promise<AuthResult> {
    this.refuseInDemo()
    this.throttleSignup(ip)
    const timezone = canonicalTimeZone(input.timezone)
    if (timezone === null)
      throw new ValidationError('Invalid sign-up', [{ path: 'timezone', message: 'Not an IANA time zone' }])
    const email = normalizeEmail(input.email)
    if ((await this.users.findVetByEmail(email)) || (await this.users.findAdminByEmail(email)))
      throw new ConflictError('An account with this email already exists', [
        { path: 'email', message: 'Already in use' },
      ])
    const name = input.clinicName.trim()
    if (await this.clinics.findByName(name))
      throw new ConflictError('A clinic with this name already exists', [
        { path: 'clinicName', message: 'Already taken' },
      ])
    const slug = await this.freeSlug(slugFromName(name))
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS)
    const { clinic, manager } = await this.clinics.createWithManager(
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
    )
    return this.issue(manager, clinic.slug)
  }

  async activate(input: ActivationInput): Promise<AuthResult> {
    this.refuseInDemo()
    const user = await this.users.findByInviteTokenHash(hashInviteToken(input.token))
    const expiresAt = user?.inviteExpiresAt?.getTime() ?? 0
    if (!user || !user.isActive || expiresAt <= this.clock.now().getTime())
      throw new ValidationError('This invite link is no longer valid; ask the clinic for a new one', [
        { path: 'token', message: 'Invalid or expired' },
      ])
    const updated = await this.users.updateById(user.id, {
      passwordHash: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
      inviteTokenHash: null,
      inviteExpiresAt: null,
      tokenVersion: user.tokenVersion + 1,
    })
    if (!updated) throw new NotFoundError('Account not found')
    return this.issue(updated, await this.slugFor(updated))
  }

  async updateProfile(
    userId: string,
    patch: ProfilePatch,
    activeRole?: Role,
    demo?: string,
  ): Promise<MeView> {
    const user = await this.activeUser(userId)
    const changes: { displayName?: string; preferences?: UserPreferences } = {}
    if (patch.displayName !== undefined) changes.displayName = patch.displayName.trim()
    if (patch.preferences !== undefined)
      changes.preferences = mergePreferences(user.preferences, patch.preferences)
    const updated = Object.keys(changes).length === 0 ? user : await this.users.updateById(user.id, changes)
    if (!updated) throw new NotFoundError('Account not found')
    if (patch.phone !== undefined) {
      if (user.role !== 'owner' || user.clinicId === null)
        throw new ValidationError('Invalid profile', [
          { path: 'phone', message: 'Only pet owners have a phone' },
        ])
      await this.owners.updatePhone(user.clinicId, user.id, patch.phone.trim())
    }
    return this.me(updated.id, activeRole, demo)
  }

  async changePassword(userId: string, change: PasswordChange, activeRole?: Role): Promise<AuthResult> {
    const user = await this.activeUser(userId)
    if (!(await bcrypt.compare(change.currentPassword, user.passwordHash ?? UNKNOWN_USER_HASH)))
      throw new ValidationError('Invalid password', [{ path: 'currentPassword', message: 'Incorrect' }])
    if (change.currentPassword === change.newPassword)
      throw new ValidationError('Invalid password', [
        { path: 'newPassword', message: 'Must differ from the current password' },
      ])
    const updated = await this.users.updateById(user.id, {
      passwordHash: await bcrypt.hash(change.newPassword, BCRYPT_ROUNDS),
      tokenVersion: user.tokenVersion + 1,
    })
    if (!updated) throw new NotFoundError('Account not found')
    return this.issue(updated, await this.slugFor(updated), activeRole)
  }

  private async activeUser(userId: string): Promise<User> {
    const user = await this.users.findById(userId)
    if (!user || !user.isActive) throw new UnauthorizedError('Account is not active')
    return user
  }

  private async freeSlug(base: string): Promise<string> {
    for (let attempt = 1; attempt <= MAX_SLUG_ATTEMPTS; attempt++) {
      const candidate = attempt === 1 ? base : `${base}-${attempt}`
      if (!(await this.clinics.findBySlug(candidate))) return candidate
    }
    throw new ConflictError('Could not find a free portal address for this clinic name')
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const email = normalizeEmail(input.email)
    let user: User | undefined
    let clinicSlug: string | null = null
    if (input.clinicSlug !== undefined) {
      const clinic = await this.clinics.findBySlug(input.clinicSlug)
      if (clinic) {
        user = await this.users.findOwnerByEmail(clinic.id, email)
        clinicSlug = clinic.slug
      }
    } else {
      user = (await this.users.findAdminByEmail(email)) ?? (await this.users.findVetByEmail(email))
      if (user) clinicSlug = await this.slugFor(user)
    }
    const throttleKey = `${input.clinicSlug ?? ''}:${email}`
    const attempts = this.recentFailures(throttleKey)
    if (attempts.length >= MAX_FAILED_LOGINS)
      throw new RateLimitError('Too many failed attempts. Try again in 15 minutes.')
    const attemptAt = this.clock.now().getTime()
    this.failedLogins.set(throttleKey, [...attempts, attemptAt])
    const ok = await bcrypt.compare(input.password, user?.passwordHash ?? UNKNOWN_USER_HASH)
    if (!user || !user.isActive || !ok) throw new UnauthorizedError('Invalid credentials')
    this.failedLogins.delete(throttleKey)
    if (input.as && !rolesOf(user).includes(input.as))
      throw new ForbiddenError(
        input.as === 'admin' ? 'This account has no admin access' : 'This account is not clinic staff',
      )
    if (this.options.demoMode && activeRoleOf(user, input.as) !== 'admin')
      throw new ForbiddenError(DEMO_LOGIN_OFF)
    return this.issue(user, clinicSlug, input.as)
  }

  async refresh(refreshToken: string | undefined): Promise<AuthResult> {
    const claims = this.tokens.verifyRefresh(refreshToken)
    const user = await this.users.findById(claims.sub)
    if (!user || !user.isActive) throw new UnauthorizedError('Account is not active')
    if (user.tokenVersion !== claims.version) throw new UnauthorizedError('This session has ended')
    if (claims.demo !== undefined && !(await this.options.demoSessions?.isLive(claims.demo)))
      throw new UnauthorizedError('Your demo session has ended. Start a new one.')
    return this.issue(user, await this.slugFor(user), claims.role, claims.demo)
  }

  async issueDemo(userId: string, sessionId: string): Promise<AuthResult> {
    const user = await this.activeUser(userId)
    return this.issue(user, await this.slugFor(user), undefined, sessionId)
  }

  async switchRole(userId: string, role: Role): Promise<AuthResult> {
    const user = await this.activeUser(userId)
    if (!rolesOf(user).includes(role)) throw new ForbiddenError('This account does not have that role')
    return this.issue(user, await this.slugFor(user), role)
  }

  async me(userId: string, activeRole?: Role, demo?: string): Promise<MeView> {
    const user = await this.activeUser(userId)
    return toMeView(
      user,
      activeRoleOf(user, activeRole),
      await this.slugFor(user),
      await this.phoneFor(user),
      demo !== undefined,
    )
  }

  private async phoneFor(user: User): Promise<string | null> {
    if (user.role !== 'owner' || user.clinicId === null) return null
    const owner = await this.owners.findByUserId(user.clinicId, user.id)
    return owner?.phone ?? null
  }

  private async slugFor(user: User): Promise<string | null> {
    if (user.clinicId === null) return null
    const clinic = await this.clinics.findById(user.clinicId)
    return clinic?.slug ?? null
  }

  private async issue(
    user: User,
    clinicSlug: string | null,
    requested?: Role,
    demo?: string,
  ): Promise<AuthResult> {
    const role = activeRoleOf(user, requested)
    const base: JwtUser =
      user.clinicId === null || role === 'admin'
        ? { sub: user.id, role, ver: user.tokenVersion }
        : { sub: user.id, role, clinicId: user.clinicId, ver: user.tokenVersion }
    const claims: JwtUser = demo === undefined ? base : { ...base, demo }
    return {
      accessToken: this.tokens.signAccess(claims),
      refreshToken: this.tokens.signRefresh(
        user.id,
        user.tokenVersion,
        role === user.role ? undefined : role,
        demo,
      ),
      user: toMeView(user, role, clinicSlug, await this.phoneFor(user), demo !== undefined),
    }
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

function mergePreferences(current: UserPreferences, patch: PreferencesPatch): UserPreferences {
  const next: UserPreferences = { ...current }
  if (patch.timeZone !== undefined) {
    if (patch.timeZone === null) delete next.timeZone
    else {
      const zone = canonicalTimeZone(patch.timeZone)
      if (zone === null)
        throw new ValidationError('Invalid profile', [
          { path: 'preferences.timeZone', message: 'Not an IANA time zone' },
        ])
      next.timeZone = zone
    }
  }
  if (patch.dateOrder !== undefined) {
    if (patch.dateOrder === null) delete next.dateOrder
    else next.dateOrder = patch.dateOrder
  }
  if (patch.hourCycle !== undefined) {
    if (patch.hourCycle === null) delete next.hourCycle
    else next.hourCycle = patch.hourCycle
  }
  return next
}

function activeRoleOf(user: User, requested: Role | undefined): Role {
  return requested && rolesOf(user).includes(requested) ? requested : user.role
}

function toMeView(
  user: User,
  role: Role,
  clinicSlug: string | null,
  phone: string | null,
  demo = false,
): MeView {
  return {
    id: user.id,
    email: user.email,
    role,
    roles: rolesOf(user),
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
  }
}
