import { describe, expect, it, vi } from 'vitest'
import { clearSession, getAuthState, homeFor, loginFor, setSession, subscribeAuth } from './store'

const owner = {
  id: 'u1',
  email: 'o@x',
  role: 'owner' as const,
  displayName: 'O',
  clinicId: 'c1',
  clinicSlug: 'north-paws',
}

describe('auth store', () => {
  it('starts loading, becomes authenticated on setSession and anonymous on clearSession', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeAuth(listener)
    expect(getAuthState().status).toBe('loading')
    setSession('tok', owner)
    expect(getAuthState()).toEqual({ status: 'authenticated', accessToken: 'tok', user: owner })
    clearSession()
    expect(getAuthState()).toEqual({ status: 'anonymous', accessToken: null, user: null })
    expect(listener).toHaveBeenCalledTimes(2)
    unsubscribe()
  })

  it('maps users to their home and portals to their login route', () => {
    expect(homeFor(owner)).toBe('/c/north-paws/owner/pets')
    expect(homeFor({ ...owner, role: 'vet' })).toBe('/c/north-paws/vet/schedule')
    expect(homeFor({ ...owner, role: 'admin', clinicId: null, clinicSlug: null })).toBe('/admin/clinics')
    expect(loginFor('north-paws')).toBe('/c/north-paws/login')
    expect(loginFor(null)).toBe('/admin/login')
  })
})
