import bcrypt from 'bcryptjs'
import type { JwtUser, TokenService } from '../common/auth.js'
import { ConflictError, UnauthorizedError, ValidationError } from '../common/errors.js'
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

export class AuthService {
  constructor(
    private readonly users: UsersRepo,
    private readonly owners: OwnersRepo,
    private readonly clinics: ClinicsRepo,
    private readonly tokens: TokenService,
    private readonly clock: Clock,
  ) {}

  /** Creates an owner account in the clinic named by slug; the same email may exist at another clinic. */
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

  /**
   * Owner portal: with clinicSlug, matches an owner of that clinic. Clinic/admin login: without it, matches
   * an admin, else a vet by email (vet emails are unique across clinics, ADR 0009).
   */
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
    if (!user || !user.isActive) throw new UnauthorizedError('Invalid credentials')
    const ok = await bcrypt.compare(input.password, user.passwordHash)
    if (!ok) throw new UnauthorizedError('Invalid credentials')
    return this.issue(user, clinicSlug)
  }

  /** Exchanges a valid refresh token for a new token pair; the user must still be active. */
  async refresh(refreshToken: string | undefined): Promise<AuthResult> {
    const userId = this.tokens.verifyRefresh(refreshToken)
    const user = await this.users.findById(userId)
    if (!user || !user.isActive) throw new UnauthorizedError('Account is not active')
    return this.issue(user, await this.slugFor(user))
  }

  /** Profile of the authenticated user; clinic slug resolved from the database. */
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
    void this.clock // token lifetimes come from TokenService; the clock is kept for future rules (lockouts)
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
