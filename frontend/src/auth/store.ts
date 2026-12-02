import type { Me, Role } from '../api/generated';
import { setRegional } from '../utils/regional';
import { PUBLIC, adminPath, ownerPath, vetPath } from '../app/paths';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

export type AuthState = {
  status: AuthStatus;
  accessToken: string | null;
  user: Me | null;
};

let state: AuthState = { status: 'loading', accessToken: null, user: null };
let logoutGeneration = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function getAuthState(): AuthState {
  return state;
}

export function subscribeAuth(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAccessToken(): string | null {
  return state.accessToken;
}

export function setSession(accessToken: string, user: Me): void {
  setRegional(user.preferences);
  state = { status: 'authenticated', accessToken, user };
  emit();
}

export function updateSessionUser(user: Me): void {
  if (state.accessToken) setSession(state.accessToken, user);
}

export function clearSession(): void {
  setRegional(null);
  state = { status: 'anonymous', accessToken: null, user: null };
  emit();
}

export function endSession(): void {
  logoutGeneration += 1;
  clearSession();
}

export function sessionGeneration(): number {
  return logoutGeneration;
}

export function homeFor(user: Me): string {
  if (user.role === 'admin') return adminPath.clinics();
  if (user.role === 'vet') return vetPath.today();
  return ownerPath.home(user.clinicSlug ?? '');
}

export function loginFor(role: Role, clinicSlug: string | null): string {
  if (role === 'owner' && clinicSlug) return ownerPath.login(clinicSlug);
  return PUBLIC.home;
}
