import bcrypt from 'bcryptjs'
import type { JwtUser, TokenService } from '../common/auth.js'
import { ConflictError, RateLimitError, UnauthorizedError, ValidationError } from '../common/errors.js'
import type { Clock } from '../common/time.js'
import type { ClinicsRepo } from '../domain/repositories/clinics.repository.js'
import type { OwnersRepo } from '../domain/repositories/owners.repository.js'
import type { UsersRepo } from '../domain/repositories/users.repository.js'
import type { User } from '../domain/schema/users.js'

export type RegisterInput = {
  clinicSlug: string
  email: string
  password: string
  displayName: string
  phone: string
}
export type LoginInput = { clinicSlug?: string; email: string; password: string }

export type MeView = {
  id: string
  email: string
  role: User['role']
  displayName: string
  clinicId: string | null
  clinicSlug: string | null
}

export type AuthResult = { accessToken: string; refreshToken: string; user: MeView }

const BCRYPT_ROUNDS = 10
const UNKNOWN_USER_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS)
export const MAX_FAILED_LOGINS = 10
export const FAILED_LOGIN_WINDOW_MS = 15 * 60 * 1000
const MAX_TRACKED_LOGINS = 10_000

export class AuthService {
  constructor(
    private readonly users: UsersRepo,
    private readonly owners: OwnersRepo,
    private readonly clinics: ClinicsRepo,
    private readonly tokens: TokenService,
    private readonly clock: Clock,
  ) {}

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
    const clinic = await this.clinics.findBySlug(input.clinicSlug)
    if (!clinic || !clinic.isActive) {
      throw new ValidationError('Unknown clinic', [
        { path: 'clinicSlug', message: 'No active clinic with this slug' },
      ])
    }
    const email = normalizeEmail(input.email)
    const existing = await this.users.findStaffOrOwnerByEmail(clinic.id, email)
    if (existing) {
      throw new ConflictError('An account with this email already exists at this clinic', [
        { path: 'email', message: 'Already registered at this clinic' },
      ])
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
    return this.issue(user, clinicSlug)
  }

  async refresh(refreshToken: string | undefined): Promise<AuthResult> {
    const userId = this.tokens.verifyRefresh(refreshToken)
    const user = await this.users.findById(userId)
    if (!user || !user.isActive) throw new UnauthorizedError('Account is not active')
    return this.issue(user, await this.slugFor(user))
  }

  async me(userId: string): Promise<MeView> {
    const user = await this.users.findById(userId)
    if (!user || !user.isActive) throw new UnauthorizedError('Account is not active')
    return toMeView(user, await this.slugFor(user))
  }

  private async slugFor(user: User): Promise<string | null> {
    if (user.clinicId === null) return null
    const clinic = await this.clinics.findById(user.clinicId)
    return clinic?.slug ?? null
  }

  private issue(user: User, clinicSlug: string | null): AuthResult {
    const claims: JwtUser =
      user.clinicId === null
        ? { sub: user.id, role: user.role }
        : { sub: user.id, role: user.role, clinicId: user.clinicId }
    return {
      accessToken: this.tokens.signAccess(claims),
      refreshToken: this.tokens.signRefresh(user.id),
      user: toMeView(user, clinicSlug),
    }
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

function toMeView(user: User, clinicSlug: string | null): MeView {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    displayName: user.displayName,
    clinicId: user.clinicId,
    clinicSlug,
  }
}
