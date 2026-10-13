import { readFileSync } from 'node:fs'

// Typed accessors over the seed manifest mounted read-only at $SEED_MANIFEST (section 16.1).
// Nothing in e2e hard-codes an id, an email or a password; everything comes from here.

export type Role = 'owner' | 'vet' | 'admin'

export type ManifestClinic = { id: string; slug: string; name: string; timezone: string }
export type ManifestUser = {
  id: string
  email: string
  role: Role
  clinic: string | null
  displayName: string
  expectedUnread: number
}
export type ManifestPet = { id: string; name: string; owner: string; clinic: string }

export type Manifest = {
  password: string
  clinics: Record<string, ManifestClinic>
  users: Record<string, ManifestUser>
  owners: Record<string, { id: string; user: string }>
  pets: Record<string, ManifestPet>
  records: Record<string, string>
  appointments: Record<string, string>
  knowledgeArticles: Record<string, string>
  notifications: Record<string, string>
}

let cached: Manifest | undefined

function isManifest(value: unknown): value is Manifest {
  return (
    typeof value === 'object' &&
    value !== null &&
    'users' in value &&
    'clinics' in value &&
    'password' in value
  )
}

export function manifest(): Manifest {
  if (!cached) {
    const path = process.env['SEED_MANIFEST'] ?? '../backend/src/domain/seed/manifest.json'
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'))
    if (!isManifest(parsed)) throw new Error(`seed manifest at ${path} has an unexpected shape`)
    cached = parsed
  }
  return cached
}

function lookup<T>(table: Record<string, T>, key: string, name: string): T {
  const value = table[key]
  if (value === undefined) throw new Error(`manifest: ${name}.${key} is missing`)
  return value
}

export function clinic(key: string): ManifestClinic {
  return lookup(manifest().clinics, key, 'clinics')
}

export function user(key: string): ManifestUser {
  return lookup(manifest().users, key, 'users')
}

export function pet(key: string): ManifestPet {
  return lookup(manifest().pets, key, 'pets')
}

export function userKeys(): string[] {
  return Object.keys(manifest().users)
}

export type Credentials = {
  key: string
  email: string
  password: string
  role: Role
  clinicSlug: string | null
}

export function credentials(key: string): Credentials {
  const u = user(key)
  return {
    key,
    email: u.email,
    password: manifest().password,
    role: u.role,
    clinicSlug: u.clinic === null ? null : clinic(u.clinic).slug,
  }
}

/** Login URL for a seeded account (section 16.3, ADR 0009): staff at `/`, owners at their portal. */
export function loginUrl(key: string): string {
  const c = credentials(key)
  if (c.role === 'admin') return '/admin/login'
  if (c.role === 'vet') return '/'
  return `/portal/${c.clinicSlug}`
}

/** Where the account lands after login (section 16.3). */
export function homeUrl(key: string): string {
  const c = credentials(key)
  if (c.role === 'admin') return '/admin/clinics'
  if (c.role === 'vet') return '/clinic/schedule'
  return `/portal/${c.clinicSlug}/pets`
}

/** Base path of a seeded account's portal. */
export function portalUrl(key: string): string {
  const c = credentials(key)
  if (c.role === 'admin') return '/admin'
  if (c.role === 'vet') return '/clinic'
  return `/portal/${c.clinicSlug}`
}
