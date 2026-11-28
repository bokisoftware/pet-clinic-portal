import { describe, expect, it, vi } from 'vitest';
import { clearSession, getAuthState, homeFor, loginFor, setSession, subscribeAuth } from './store';

const owner = {
  id: 'u1',
  email: 'o@x',
  role: 'owner' as const,
  roles: ['owner' as const],
  displayName: 'O',
  clinicId: 'c1',
  clinicSlug: 'north-paws',
  isManager: false,
  phone: null,
  preferences: { timeZone: null, dateOrder: null, hourCycle: null },
  demo: false,
  emailVerified: true,
};

describe('auth store', () => {
  it('starts loading, becomes authenticated on setSession and anonymous on clearSession', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeAuth(listener);
    expect(getAuthState().status).toBe('loading');
    setSession('tok', owner);
    expect(getAuthState()).toEqual({ status: 'authenticated', accessToken: 'tok', user: owner });
    clearSession();
    expect(getAuthState()).toEqual({ status: 'anonymous', accessToken: null, user: null });
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  it('maps users to their home and portals to their login route', () => {
    expect(homeFor(owner)).toBe('/portal/north-paws/home');
    expect(homeFor({ ...owner, role: 'vet' })).toBe('/clinic/today');
    expect(homeFor({ ...owner, role: 'admin', clinicId: null, clinicSlug: null })).toBe('/admin/clinics');
    expect(loginFor('owner', 'north-paws')).toBe('/portal/north-paws');
    expect(loginFor('vet', 'north-paws')).toBe('/login');
    expect(loginFor('admin', null)).toBe('/admin/login');
  });
});
