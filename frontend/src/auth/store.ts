import type { Me, Role } from '../api/types'

// Access token and session user live in memory only (section 18.4); the refresh token is an httpOnly cookie.
// A tiny external store read through useSyncExternalStore; no global state library.

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export type AuthState = {
  status: AuthStatus
  accessToken: string | null
  user: Me | null
}

let state: AuthState = { status: 'loading', accessToken: null, user: null }
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

export function getAuthState(): AuthState {
  return state
}

export function subscribeAuth(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getAccessToken(): string | null {
  return state.accessToken
}

export function setSession(accessToken: string, user: Me): void {
  state = { status: 'authenticated', accessToken, user }
  emit()
}

export function clearSession(): void {
  state = { status: 'anonymous', accessToken: null, user: null }
  emit()
}

/** Home route for a session user (section 16.3 "Lands on"). */
export function homeFor(user: Me): string {
  if (user.role === 'admin') return '/admin/clinics'
  if (user.role === 'vet') return '/clinic/schedule'
  return `/portal/${user.clinicSlug}/pets`
}

/** Login route per audience (ADR 0009): owners at their clinic's portal, staff at `/`, admins at `/admin/login`. */
export function loginFor(role: Role, clinicSlug: string | null): string {
  if (role === 'admin') return '/admin/login'
  if (role === 'vet') return '/'
  return `/portal/${clinicSlug}`
}

/** Base path of a portal. */
export function portalBase(user: Me): string {
  if (user.role === 'admin') return '/admin'
  if (user.role === 'vet') return '/clinic'
  return `/portal/${user.clinicSlug}`
}
